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
import { BUSINESS_CONTACT, TURFS } from "@/lib/config/site-data";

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
      dateTime: "Sample Slot • 6:00 PM – 7:00 PM",
      turf: "Big Turf (Turf 1)",
      customer: "Sample Player 1",
      phone: BUSINESS_CONTACT.phoneDisplay,
      status: "Confirmed",
      amount: 1000,
    },
    {
      id: "BK-102",
      dateTime: "Sample Slot • 7:00 PM – 9:00 PM",
      turf: "Small Turf (Turf 2)",
      customer: "Sample Player 2",
      phone: BUSINESS_CONTACT.phoneDisplay,
      status: "Pending",
      amount: 1800,
    },
    {
      id: "BK-103",
      dateTime: "Sample Slot • 10:00 AM – 12:00 PM",
      turf: "Big Turf (Turf 1)",
      customer: "Sample Player 3",
      phone: BUSINESS_CONTACT.phoneDisplay,
      status: "Confirmed",
      amount: 800,
    },
    {
      id: "BK-104",
      dateTime: "Sample Slot • 8:00 PM – 9:00 PM",
      turf: "Small Turf (Turf 2)",
      customer: "Sample Player 4",
      phone: BUSINESS_CONTACT.phoneDisplay,
      status: "Cancelled",
      amount: 900,
    },
    {
      id: "BK-105",
      dateTime: "Sample Slot • 9:00 PM – 10:00 PM",
      turf: "Big Turf (Turf 1)",
      customer: "Sample Player 5",
      phone: BUSINESS_CONTACT.phoneDisplay,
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
    <div className="flex min-h-screen bg-[#0D0D0D] text-[#F5F5F5] font-sans antialiased">
      {/* Dark Sidebar */}
      <aside className="w-64 shrink-0 border-r border-white/12 bg-[#0D0D0D] p-6 flex flex-col justify-between hidden md:flex">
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
                  className={`flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
                    isActive
                      ? "bg-[#D4FF3A] text-[#111111] font-bold"
                      : "text-[#A3A3A3] hover:bg-[#262626] hover:text-[#F5F5F5]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-6 border-t border-white/12">
          <Link
            href="/"
            className="flex items-center gap-3 text-xs font-semibold text-[#A3A3A3] hover:text-[#D4FF3A] transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Return to Website</span>
          </Link>
        </div>
      </aside>

      {/* Main Admin Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 border-b border-white/12 bg-[#0D0D0D]/95 backdrop-blur-md px-6 sm:px-8 flex items-center justify-between">
          <div>
            <h1 className="font-display text-xl font-bold uppercase tracking-wider text-[#F5F5F5]">
              Dashboard
            </h1>
            <p className="text-xs text-[#A3A3A3]">Welcome back, Venue Admin</p>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs text-[#A3A3A3] bg-[#262626] px-3 py-1.5 rounded-md border border-white/12">
              IST Schedule Preview
            </span>
            <Link
              href="/booking"
              target="_blank"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4FF3A] hover:underline"
            >
              <span>Live Site</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="p-6 sm:p-8 space-y-8 overflow-y-auto">
          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-white/12 bg-[#262626] p-5">
              <div className="flex items-center justify-between text-xs text-[#A3A3A3]">
                <span>Sample Day Bookings</span>
                <Clock className="h-4 w-4 text-[#D4FF3A]" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#F5F5F5]">
                5
              </p>
              <span className="text-[11px] text-[#D4FF3A] mt-1 block">
                Preview count
              </span>
            </div>

            <div className="rounded-xl border border-white/12 bg-[#262626] p-5">
              <div className="flex items-center justify-between text-xs text-[#A3A3A3]">
                <span>Estimated Revenue</span>
                <TrendingUp className="h-4 w-4 text-[#D4FF3A]" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#D4FF3A]">
                ₹ 5,700
              </p>
              <span className="text-[11px] text-[#A3A3A3] mt-1 block">
                Preview ledger total
              </span>
            </div>

            <div className="rounded-xl border border-white/12 bg-[#262626] p-5">
              <div className="flex items-center justify-between text-xs text-[#A3A3A3]">
                <span>Active Turfs</span>
                <CalendarCheck className="h-4 w-4 text-[#D4FF3A]" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#F5F5F5]">
                {TURFS.length}
              </p>
              <span className="text-[11px] text-[#A3A3A3] mt-1 block">
                Independent schedules
              </span>
            </div>

            <div className="rounded-xl border border-white/12 bg-[#262626] p-5">
              <div className="flex items-center justify-between text-xs text-[#A3A3A3]">
                <span>Desk Contact</span>
                <CheckCircle2 className="h-4 w-4 text-[#D4FF3A]" />
              </div>
              <p className="mt-2 font-display text-xl font-extrabold text-[#F5F5F5]">
                {BUSINESS_CONTACT.phoneDisplay}
              </p>
              <span className="text-[11px] text-[#A3A3A3] mt-1 block">
                WhatsApp &amp; Voice
              </span>
            </div>
          </div>

          {/* Quick Actions & Recent Bookings Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Recent Bookings Table */}
            <div className="lg:col-span-9 rounded-xl border border-white/12 bg-[#262626] p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/12 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold uppercase text-[#F5F5F5]">
                    Recent Bookings (Preview)
                  </h2>
                  <p className="text-xs text-[#A3A3A3]">
                    Manage upcoming slot confirmations and match statuses
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#A3A3A3]" />
                  <input
                    type="text"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    placeholder="Search bookings..."
                    className="w-full rounded-lg border border-white/12 bg-[#0D0D0D] py-2 pl-9 pr-3 text-xs text-[#F5F5F5] placeholder:text-[#A3A3A3] focus:border-[#D4FF3A] focus:outline-none"
                  />
                </div>
              </div>

              {/* Table */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0D0D0D] text-[#A3A3A3] uppercase font-bold tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Date &amp; Time</th>
                      <th className="py-3 px-4">Turf</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredBookings.map((b) => (
                      <tr key={b.id} className="hover:bg-[#0D0D0D]/40 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-[#F5F5F5]">
                          {b.dateTime}
                        </td>
                        <td className="py-3.5 px-4 text-[#A3A3A3]">{b.turf}</td>
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-[#F5F5F5] block">{b.customer}</span>
                          <span className="text-[10px] text-[#A3A3A3]">{b.phone}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              b.status === "Confirmed"
                                ? "bg-[#D4FF3A]/20 text-[#D4FF3A] border border-[#D4FF3A]/40"
                                : b.status === "Pending"
                                ? "bg-amber-400/20 text-amber-300 border border-amber-400/30"
                                : "bg-red-500/20 text-red-300 border border-red-500/30"
                            }`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-display text-sm font-bold text-[#D4FF3A]">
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
                            className="rounded bg-[#0D0D0D] px-2.5 py-1 text-[11px] font-semibold text-[#F5F5F5] hover:bg-[#D4FF3A] hover:text-[#111111] transition-colors border border-white/12"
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

            {/* Quick Actions Column */}
            <div className="lg:col-span-3 rounded-xl border border-white/12 bg-[#262626] p-6 space-y-4">
              <h2 className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
                Quick Actions
              </h2>

              <div className="space-y-2.5 text-xs font-semibold">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg bg-[#0D0D0D] p-3 text-[#F5F5F5] hover:bg-[#D4FF3A] hover:text-[#111111] transition-colors border border-white/12"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Unavailable Slot</span>
                </button>

                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg bg-[#0D0D0D] p-3 text-[#F5F5F5] hover:bg-[#D4FF3A] hover:text-[#111111] transition-colors border border-white/12"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Update Hourly Prices</span>
                </button>

                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg bg-[#0D0D0D] p-3 text-[#F5F5F5] hover:bg-[#D4FF3A] hover:text-[#111111] transition-colors border border-white/12"
                >
                  <Trophy className="h-4 w-4" />
                  <span>Manage Turfs &amp; Photos</span>
                </button>

                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg bg-[#0D0D0D] p-3 text-[#F5F5F5] hover:bg-[#D4FF3A] hover:text-[#111111] transition-colors border border-white/12"
                >
                  <TrendingUp className="h-4 w-4" />
                  <span>View Monthly Reports</span>
                </button>
              </div>

              <div className="mt-6 pt-6 border-t border-white/12">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#A3A3A3] block mb-2">
                  Active Venues
                </span>
                <div className="space-y-2">
                  {TURFS.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-lg bg-[#0D0D0D] p-3 border border-white/10 text-xs"
                    >
                      <span className="font-semibold text-[#F5F5F5]">
                        {t.displayLabel}
                      </span>
                      <span className="text-[10px] text-[#D4FF3A] font-bold">ONLINE</span>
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
