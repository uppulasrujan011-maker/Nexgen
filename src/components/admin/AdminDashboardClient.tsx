"use client";

import { useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  CalendarCheck,
  Trophy,
  DollarSign,
  Wrench,
  Settings,
  LogOut,
  TrendingUp,
  Plus,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  ArrowUpRight,
} from "lucide-react";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import { TURFS } from "@/lib/config/site-data";

interface BookingEntry {
  id: string;
  dateTime: string;
  turf: string;
  customer: string;
  phone: string;
  status: "Confirmed" | "Pending" | "Completed" | "Cancelled";
  amount: number;
}

export function AdminDashboardClient() {
  const [activeTab, setActiveTab] = useState<string>("Dashboard");
  const [filterQuery, setFilterQuery] = useState<string>("");

  const [bookings, setBookings] = useState<BookingEntry[]>([
    {
      id: "BK-101",
      dateTime: "Nov 15, 6:00 PM – 7:00 PM",
      turf: "Small Turf (01)",
      customer: "John Doe",
      phone: "+91 98765 43210",
      status: "Confirmed",
      amount: 600,
    },
    {
      id: "BK-102",
      dateTime: "Nov 15, 7:00 PM – 9:00 PM",
      turf: "Big Turf (02)",
      customer: "Rahul Sharma",
      phone: "+91 98451 22341",
      status: "Pending",
      amount: 2000,
    },
    {
      id: "BK-103",
      dateTime: "Nov 15, 5:00 PM – 6:00 PM",
      turf: "Big Turf (02)",
      customer: "Amit Kumar",
      phone: "+91 99123 88123",
      status: "Confirmed",
      amount: 1000,
    },
    {
      id: "BK-104",
      dateTime: "Nov 16, 8:00 PM – 9:00 PM",
      turf: "Small Turf (01)",
      customer: "Sneha Reddy",
      phone: "+91 97000 12345",
      status: "Cancelled",
      amount: 600,
    },
    {
      id: "BK-105",
      dateTime: "Nov 16, 9:00 PM – 10:00 PM",
      turf: "Big Turf (02)",
      customer: "Karthik V",
      phone: "+91 98888 77777",
      status: "Confirmed",
      amount: 1200,
    },
  ]);

  const navItems = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Bookings", icon: CalendarCheck },
    { name: "Turf Management", icon: Trophy },
    { name: "Pricing", icon: DollarSign },
    { name: "Maintenance", icon: Wrench },
    { name: "Settings", icon: Settings },
  ];

  const filteredBookings = bookings.filter(
    (b) =>
      b.customer.toLowerCase().includes(filterQuery.toLowerCase()) ||
      b.turf.toLowerCase().includes(filterQuery.toLowerCase()) ||
      b.id.toLowerCase().includes(filterQuery.toLowerCase())
  );

  return (
    <div className="flex min-h-screen bg-[#071321] text-[#F3F5F2] font-sans antialiased">
      {/* Dark Sidebar (Matching Reference) */}
      <aside className="w-64 shrink-0 border-r border-white/10 bg-[#071321] p-6 flex flex-col justify-between hidden md:flex">
        <div>
          <NexgenLogo size="sm" href="/" />

          <nav className="mt-8 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.name;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setActiveTab(item.name)}
                  className={`flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-xs font-semibold uppercase tracking-wider transition-all ${
                    isActive
                      ? "bg-[#B7F52A] text-[#071321] font-bold shadow-[0_0_15px_rgba(183,245,42,0.3)]"
                      : "text-[#A7B1BC] hover:bg-[#102235] hover:text-[#F3F5F2]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-6 border-t border-white/10">
          <Link
            href="/"
            className="flex items-center gap-3 text-xs font-semibold text-[#A7B1BC] hover:text-[#B7F52A] transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Return to Website</span>
          </Link>
        </div>
      </aside>

      {/* Main Admin Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 border-b border-white/10 bg-[#071321]/90 backdrop-blur-md px-6 sm:px-8 flex items-center justify-between">
          <div>
            <h1 className="font-display text-xl font-bold uppercase tracking-wider text-[#F3F5F2]">
              Dashboard
            </h1>
            <p className="text-xs text-[#A7B1BC]">Welcome back, Venue Admin</p>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs text-[#A7B1BC] bg-[#102235] px-3 py-1.5 rounded-md border border-white/10">
              Nov 15, 2026 (IST)
            </span>
            <Link
              href="/booking"
              target="_blank"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B7F52A] hover:underline"
            >
              <span>Live Site</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="p-6 sm:p-8 space-y-8 overflow-y-auto">
          {/* Quick Metrics Cards (Matching Reference) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-white/10 bg-[#0D1B2A] p-5">
              <div className="flex items-center justify-between text-xs text-[#A7B1BC]">
                <span>Today&apos;s Bookings</span>
                <Clock className="h-4 w-4 text-[#B7F52A]" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#F3F5F2]">
                5
              </p>
              <span className="text-[11px] text-[#B7F52A] mt-1 block">
                +2 from yesterday
              </span>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0D1B2A] p-5">
              <div className="flex items-center justify-between text-xs text-[#A7B1BC]">
                <span>Total Revenue</span>
                <TrendingUp className="h-4 w-4 text-[#B7F52A]" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#B7F52A]">
                ₹ 3,000
              </p>
              <span className="text-[11px] text-[#A7B1BC] mt-1 block">
                Current day estimate
              </span>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0D1B2A] p-5">
              <div className="flex items-center justify-between text-xs text-[#A7B1BC]">
                <span>Upcoming Bookings</span>
                <CalendarCheck className="h-4 w-4 text-[#B7F52A]" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#F3F5F2]">
                7
              </p>
              <span className="text-[11px] text-[#A7B1BC] mt-1 block">
                Next 48 hours
              </span>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0D1B2A] p-5">
              <div className="flex items-center justify-between text-xs text-[#A7B1BC]">
                <span>Total Bookings</span>
                <CheckCircle2 className="h-4 w-4 text-[#B7F52A]" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#F3F5F2]">
                124
              </p>
              <span className="text-[11px] text-[#A7B1BC] mt-1 block">
                Monthly count
              </span>
            </div>
          </div>

          {/* Quick Actions & Recent Bookings Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Recent Bookings Table */}
            <div className="lg:col-span-9 rounded-xl border border-white/10 bg-[#0D1B2A] p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold uppercase text-[#F3F5F2]">
                    Recent Bookings
                  </h2>
                  <p className="text-xs text-[#A7B1BC]">
                    Manage upcoming slot confirmations and match statuses
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#A7B1BC]" />
                  <input
                    type="text"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    placeholder="Search bookings..."
                    className="w-full rounded-lg border border-white/10 bg-[#102235] py-2 pl-9 pr-3 text-xs text-[#F3F5F2] placeholder:text-[#A7B1BC] focus:border-[#B7F52A] focus:outline-none"
                  />
                </div>
              </div>

              {/* Table */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#102235] text-[#A7B1BC] uppercase font-bold tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Date &amp; Time</th>
                      <th className="py-3 px-4">Turf</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredBookings.map((b) => (
                      <tr key={b.id} className="hover:bg-[#102235]/50 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-[#F3F5F2]">
                          {b.dateTime}
                        </td>
                        <td className="py-3.5 px-4 text-[#A7B1BC]">{b.turf}</td>
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-[#F3F5F2] block">{b.customer}</span>
                          <span className="text-[10px] text-[#A7B1BC]">{b.phone}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              b.status === "Confirmed"
                                ? "bg-[#B7F52A]/20 text-[#B7F52A] border border-[#B7F52A]/30"
                                : b.status === "Pending"
                                ? "bg-amber-400/20 text-amber-300 border border-amber-400/30"
                                : "bg-red-500/20 text-red-300 border border-red-500/30"
                            }`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-display text-sm font-bold text-[#B7F52A]">
                          ₹{b.amount}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setBookings((prev) =>
                                prev.map((item) =>
                                  item.id === b.id
                                    ? {
                                        ...item,
                                        status:
                                          item.status === "Confirmed"
                                            ? "Pending"
                                            : "Confirmed",
                                      }
                                    : item
                                )
                              );
                            }}
                            className="rounded bg-[#102235] px-2.5 py-1 text-[11px] font-semibold text-[#F3F5F2] hover:bg-[#B7F52A] hover:text-[#071321] transition-colors border border-white/10"
                          >
                            Toggle Status
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quick Actions Column (Matching Reference) */}
            <div className="lg:col-span-3 rounded-xl border border-white/10 bg-[#0D1B2A] p-6 space-y-4">
              <h2 className="font-display text-lg font-bold uppercase text-[#F3F5F2]">
                Quick Actions
              </h2>

              <div className="space-y-2.5 text-xs font-semibold">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg bg-[#102235] p-3 text-[#F3F5F2] hover:bg-[#B7F52A] hover:text-[#071321] transition-colors border border-white/10"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Unavailable Slot</span>
                </button>

                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg bg-[#102235] p-3 text-[#F3F5F2] hover:bg-[#B7F52A] hover:text-[#071321] transition-colors border border-white/10"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Update Hourly Prices</span>
                </button>

                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg bg-[#102235] p-3 text-[#F3F5F2] hover:bg-[#B7F52A] hover:text-[#071321] transition-colors border border-white/10"
                >
                  <Trophy className="h-4 w-4" />
                  <span>Manage Turfs &amp; Photos</span>
                </button>

                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg bg-[#102235] p-3 text-[#F3F5F2] hover:bg-[#B7F52A] hover:text-[#071321] transition-colors border border-white/10"
                >
                  <TrendingUp className="h-4 w-4" />
                  <span>View Monthly Reports</span>
                </button>
              </div>

              <div className="mt-6 pt-6 border-t border-white/10">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC] block mb-2">
                  Active Venues
                </span>
                <div className="space-y-2">
                  {TURFS.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-lg bg-[#071321] p-3 border border-white/5 text-xs"
                    >
                      <span className="font-semibold text-[#F3F5F2]">{t.name.split("—")[0]}</span>
                      <span className="text-[10px] text-[#B7F52A] font-bold">ONLINE</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
