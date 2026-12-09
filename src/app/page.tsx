import { Suspense } from "react";
import { connection } from "next/server";
import { HomepageClient } from "@/components/home/HomepageClient";
import {
  DEFAULT_PUBLIC_WEBSITE_CONFIG,
  getPublicWebsiteConfig,
} from "@/lib/supabase/site-config";

async function HomeConfigLoader() {
  await connection();
  const config = await getPublicWebsiteConfig();
  return <HomepageClient initialConfig={config} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={<HomepageClient initialConfig={DEFAULT_PUBLIC_WEBSITE_CONFIG} />}
    >
      <HomeConfigLoader />
    </Suspense>
  );
}
