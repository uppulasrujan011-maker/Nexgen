"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import type { MotionValue } from "framer-motion";
import * as THREE from "three";

interface CricketBall3DProps {
  scrollProgress: MotionValue<number>;
  fallbackImageSrc: string;
  fallbackImageAlt: string;
}

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

function detectCapableDevice(): boolean {
  if (typeof window === "undefined") return false;

  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }

  const nav = navigator as Navigator & {
    connection?: NetworkInformationLike;
    deviceMemory?: number;
  };

  if (nav.connection?.saveData) return false;
  if (
    nav.connection?.effectiveType &&
    ["slow-2g", "2g"].includes(nav.connection.effectiveType)
  ) {
    return false;
  }

  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) {
    return false;
  }

  if (
    typeof nav.hardwareConcurrency === "number" &&
    nav.hardwareConcurrency <= 2
  ) {
    return false;
  }

  // Test WebGL support lightly before building the scene
  try {
    const testCanvas = document.createElement("canvas");
    const gl =
      testCanvas.getContext("webgl2") || testCanvas.getContext("webgl");
    if (!gl) return false;
  } catch {
    return false;
  }

  return true;
}

const emptySubscribe = () => () => {};

/**
 * Generates a subtle procedural leather-grain texture and normal-like bump feel
 * on a Canvas so no external texture download is required.
 */
function createLeatherTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Deep match-ball crimson leather base
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, "#8f181b");
    grad.addColorStop(0.5, "#741214");
    grad.addColorStop(1, "#5c0d0f");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle leather pores
    for (let i = 0; i < 1800; i++) {
      const x = (i * 73) % 256;
      const y = (i * 139) % 256;
      ctx.fillStyle = i % 2 === 0 ? "rgba(0,0,0,0.16)" : "rgba(255,190,190,0.06)";
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function CricketBall3D({
  scrollProgress,
  fallbackImageSrc,
  fallbackImageAlt,
}: CricketBall3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [renderFailed, setRenderFailed] = useState(false);

  const canUse3D = useSyncExternalStore(
    emptySubscribe,
    detectCapableDevice,
    () => false
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!canUse3D || renderFailed || !container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let animationFrameId = 0;
    let isVisible = true;
    let leatherTexture: THREE.CanvasTexture | null = null;

    try {
      const width = container.clientWidth || 320;
      const height = container.clientHeight || 320;

      const scene = new THREE.Scene();

      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
      camera.position.set(0, 0, 4.4);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      // Lighting: Clean white key light + Volt Lime stadium rim accent
      const ambient = new THREE.AmbientLight(0xf5f5f5, 0.55);
      scene.add(ambient);

      const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
      keyLight.position.set(3.5, 4, 4.5);
      scene.add(keyLight);

      const rimLight = new THREE.PointLight(0xd4ff3a, 3.2, 12);
      rimLight.position.set(-3.2, -1.8, -1.6);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight(0xa3a3a3, 0.65);
      fillLight.position.set(-3, 2, 2);
      scene.add(fillLight);

      // Ball Group
      const ballGroup = new THREE.Group();
      scene.add(ballGroup);

      leatherTexture = createLeatherTexture();
      const sphereGeo = new THREE.SphereGeometry(1.18, 36, 36);
      const sphereMat = new THREE.MeshStandardMaterial({
        map: leatherTexture,
        roughness: 0.34,
        metalness: 0.08,
      });
      const ballMesh = new THREE.Mesh(sphereGeo, sphereMat);
      ballGroup.add(ballMesh);

      // Primary raised chalk seam around equator
      const seamMat = new THREE.MeshStandardMaterial({
        color: 0xf5f5f5,
        roughness: 0.6,
        metalness: 0.05,
      });

      const primarySeamGeo = new THREE.TorusGeometry(1.182, 0.022, 8, 64);
      const primarySeam = new THREE.Mesh(primarySeamGeo, seamMat);
      ballGroup.add(primarySeam);

      // Twin stitched outer seam ridges
      const stitchOffsets = [-0.048, 0.048];
      stitchOffsets.forEach((offset) => {
        const radius = Math.sqrt(Math.max(0.1, 1.182 * 1.182 - offset * offset));
        const ridgeGeo = new THREE.TorusGeometry(radius, 0.011, 6, 64);
        const ridge = new THREE.Mesh(ridgeGeo, seamMat);
        ridge.position.z = offset;
        ballGroup.add(ridge);
      });

      // Individual stitch dashes around the seam
      const stitchGeo = new THREE.CapsuleGeometry(0.011, 0.036, 2, 6);
      const stitchCount = 34;
      for (let i = 0; i < stitchCount; i++) {
        const angle = (i / stitchCount) * Math.PI * 2;
        const x = Math.cos(angle) * 1.186;
        const y = Math.sin(angle) * 1.186;

        [-0.026, 0.026].forEach((zOff) => {
          const stitch = new THREE.Mesh(stitchGeo, seamMat);
          stitch.position.set(x, y, zOff);
          stitch.rotation.z = angle;
          stitch.rotation.x = Math.PI / 2;
          ballGroup.add(stitch);
        });
      }

      // Initial seam angle tilted for iconic silhouette
      ballGroup.rotation.set(0.35, -0.45, 0.28);

      const handleResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || 320;
        const h = container.clientHeight || 320;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };

      window.addEventListener("resize", handleResize);

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries[0]?.isIntersecting ?? true;
        },
        { threshold: 0.05 }
      );
      observer.observe(container);

      let idleAngle = 0;
      const renderLoop = () => {
        animationFrameId = requestAnimationFrame(renderLoop);
        if (!isVisible || !renderer) return;

        const scrollVal = scrollProgress.get() || 0;
        idleAngle += 0.0055;

        // Combine gentle idle spin + Framer Motion scroll-driven rotation
        ballGroup.rotation.y = -0.45 + idleAngle + scrollVal * Math.PI * 2.2;
        ballGroup.rotation.x = 0.35 + scrollVal * Math.PI * 0.9;
        ballGroup.position.y = -scrollVal * 0.25;

        renderer.render(scene, camera);
      };
      renderLoop();

      return () => {
        cancelAnimationFrame(animationFrameId);
        observer.disconnect();
        window.removeEventListener("resize", handleResize);
        sphereGeo.dispose();
        sphereMat.dispose();
        primarySeamGeo.dispose();
        seamMat.dispose();
        stitchGeo.dispose();
        leatherTexture?.dispose();
        renderer?.dispose();
        container.innerHTML = "";
      };
    } catch {
      cancelAnimationFrame(animationFrameId);
      requestAnimationFrame(() => setRenderFailed(true));
    }
  }, [canUse3D, renderFailed, scrollProgress]);

  if (!canUse3D || renderFailed) {
    return (
      <div className="relative aspect-square w-full max-w-[340px] sm:max-w-[400px] mx-auto overflow-hidden rounded-full border border-white/15 bg-[#262626]">
        <Image
          src={fallbackImageSrc}
          alt={fallbackImageAlt}
          fill
          sizes="(max-width: 768px) 280px, 400px"
          className="object-cover"
          priority
        />
        <div className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-tr from-[#0D0D0D]/70 via-transparent to-[#D4FF3A]/15" />
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center">
      <div
        ref={mountRef}
        aria-label="Interactive 3D cricket ball"
        className="h-[260px] w-[260px] sm:h-[340px] sm:w-[340px] lg:h-[400px] lg:w-[400px]"
      />
    </div>
  );
}
