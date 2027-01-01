"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { AdminShell } from "@/components/admin/shell";
import { NetMark } from "@/components/ui/network-mark";
import { Icon } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getMe, getAdminDashboard } from "@/api";
import { ghsp } from "@/lib/data";

const NETWORK_LABELS: Record<string, string> = {
  mtn: "MTN",
  telecel: "Telecel",
  airteltigo: "AirtelTigo",
  mashup: "Mashup",
};

const PERIOD_OPTIONS = ["today", "7d", "30d"] as const;
type Period = (typeof PERIOD_OPTIONS)[number];

function formatHour(h: number) {
  if (h === 0) return "12am";
  if (h < 12) return `${h}am`;
  if (h === 12) return "12pm";
  return `${h - 12}pm`;
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function formatDateShort(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function formatDay() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export default function AdminDashboardPage() {
  const [period, setPeriod] = useState<Period>("7d");

  const { data: meData } = useQuery({ queryKey: getMe.key, queryFn: getMe.fn });
  const { data: dashboard, isLoading } = useQuery({
    queryKey: getAdminDashboard.key(period),
    queryFn: () => getAdminDashboard.fn(period),
  });

  const displayName = meData?.user?.businessName ?? meData?.user?.email ?? "Admin";
  const pendingCount = dashboard?.pendingOrdersCount ?? 0;

  const chartPoints = dashboard?.revenueChart ?? [];
  const chartTotal = chartPoints.reduce((sum: number, p: { amountGhs: number }) => sum + p.amountGhs, 0);

  return (
    <AdminShell>
      <div className="p>

          <Card className="p-4 md:p-6 gap-0 rounded-2xl border-[var(--ink-200)]">
            <div className="flex justify-between items-center">
              <div className="font-bold text-base">Pending queue</div>
              <Link href="/admin/orders" className="text-[13px] text-[var(--brand-500)] font-semibold no-underline">
                View all
              </Link>
            </div>
            <div className="flex flex-col gap-2.5 mt-3.5">
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-[62px] rounded-xl bg-[var(--ink-100)] animate-pulse" />
                ))
              ) : (dashboard?.pendingQueue ?? []).length === 0 ? (
                <div className="py-6 text-center text-sm text-[var(--ink-500)]">No pending orders</div>
              ) : (
                (dashboard?.pendingQueue ?? []).map((o) => (
                  <div key={o._id} className="flex items-center gap-3 p-3 border border-[var(--ink-200)] rounded-xl">
                    <NetMark network={o.networkSnapshot.toUpperCase()} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-bold">{o.bundleNameSnapshot}</div>
                      <div className="bh-mono text-xs text-[var(--ink-500)]">
                        {o.customerPhone} · {o.reference}
                      </div>
                    </div>
                    <div className="bh-mono text-[13px] font-semibold">{ghsp(o.amountGhs)}</div>
                  </div>
                ))
              )}
            </div>
            <Button asChild className="w-full rounded-full mt-3.5 gap-1.5 ">
              <Link href="/admin/orders">
                Process queue <Icon name="arrow-right" size={14} />
              </Link>
            </Button>
          </Card>
        </div>

        <Card className="p-4 md:p-6 gap-0 rounded-2xl border-[var(--ink-200)] mt-4">
          <div className="font-bold text-base mb-4">Today by network</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
            {isLoading
              ? Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-[80px] rounded-xl bg-[var(--ink-100)] animate-pulse" />
                ))
              : (["mtn", "telecel", "airteltigo"] as const).map((net) => {
                  const data = dashboard?.todayByNetwork?.find((n) => n.network === net);
                  return (
                    <div key={net} className="p-4 border border-[var(--ink-200)] rounded-xl">
                      <div className="flex items-center gap-2.5">
                        <NetMark network={net.toUpperCase()} size="sm" />
                        <div className="font-bold text-sm">{NETWORK_LABELS[net]}</div>
                      </div>
                      <div className="bh-display text-[22px] mt-2">
                        {data ? ghsp(data.revenue) : "GHS 0.00"}
                      </div>
                      <div className="text-xs text-[var(--ink-500)]">
                        {data?.orderCount ?? 0} order{(data?.orderCount ?? 0) !== 1 ? "s" : ""}
                      </div>
                    </div>
                  );
                })}
          </div>
        </Card>
      </div>
    </AdminShell>
  );
}
