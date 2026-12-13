"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import type { AdminOverviewResponse } from "@/lib/types";

interface AdminOverviewBandProps {
  overview: AdminOverviewResponse;
  refreshing: boolean;
  onRefresh: () => void;
}

export function AdminOverviewBand({
  overview,
  refreshing,
  onRefresh,
}: AdminOverviewBandProps) {
  const { kpis, dbMode, redis } = overview;

  const dbHealthy = dbMode === "postgres";
  const redisHealthy = redis.mode === "upstash" && redis.connected;

  return (
    <section
      aria-label="Platform overview and system health"
      className="w-full min-w-0 overflow-x-hidden bg-page bg-texture-dots text-fg border-b border-hairline"
    >
      <div className="max-w-[1200px] min-w-0 mx-auto px-5 sm:px-8 pt-12 pb-10">
        {/* Top Title + System Health Inline Strip */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-hairline">
          <div className="min-w-0">
            <h1 className="font-display font-semibold text-3xl sm:text-5xl tracking-tight text-fg">
              Admin Console
            </h1>
            <p className="mt-2.5 text-sm text-fg-muted max-w-xl">
              Platform governance, vendor onboarding, student trust controls,
              and live audit trail for SpinEat Sunway.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6 min-w-0">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    dbHealthy ? "bg-ok" : "bg-fg-muted"
                  }`}
                  aria-hidden="true"
                />
                <span className="text-fg-muted">Database</span>
                <span
                  className={`font-medium ${
                    dbHealthy ? "text-ok" : "text-fg"
                  }`}
                >
                  {dbMode}
                </span>
              </div>

              <div className="flex items-center gap-2 border-l border-hairline pl-5">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    redisHealthy ? "bg-ok" : "bg-fg-muted"
                  }`}
                  aria-hidden="true"
                />
                <span className="text-fg-muted">Redis</span>
                <span
                  className={`font-medium ${
                    redisHealthy ? "text-ok" : "text-fg"
                  }`}
                >
                  {redis.mode === "upstash" ? "upstash" : "memory"}
                </span>
                {typeof redis.latencyMs === "number" && (
                  <span className="text-fg-muted tabular-nums">
                    {redis.latencyMs}ms
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2 border border-hairline bg-page text-xs font-medium text-fg rounded-[4px] hover:border-accent hover:text-accent transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>{refreshing ? "Refreshing" : "Refresh data"}</span>
            </button>
          </div>
        </div>

        {/* Executive KPI Strip Separated by 1px Hairlines */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 border-b border-hairline">
          <div className="py-7 pr-5 border-b md:border-b-0 border-r border-hairline">
            <p className="text-xs font-medium text-fg-muted">Students</p>
            <p className="mt-2 font-display font-semibold text-3xl sm:text-4xl tabular-nums text-fg">
              {kpis.totalStudents}
            </p>
          </div>

          <div className="py-7 px-5 border-b md:border-b-0 md:border-r border-hairline">
            <p className="text-xs font-medium text-fg-muted">Active Vendors</p>
            <p className="mt-2 font-display font-semibold text-3xl sm:text-4xl tabular-nums text-accent">
              {kpis.activeVendors}
            </p>
            {kpis.pendingVendors > 0 && (
              <p className="mt-1 text-xs text-fg-muted tabular-nums">
                {kpis.pendingVendors} pending
              </p>
            )}
          </div>

          <div className="py-7 pr-5 md:px-5 border-b lg:border-b-0 border-r border-hairline">
            <p className="text-xs font-medium text-fg-muted">Bookings Today</p>
            <p className="mt-2 font-display font-semibold text-3xl sm:text-4xl tabular-nums text-fg">
              {kpis.bookingsToday}
            </p>
          </div>

          <div className="py-7 px-5 border-b lg:border-b-0 lg:border-r border-hairline">
            <p className="text-xs font-medium text-fg-muted">Show-up %</p>
            <p className="mt-2 font-display font-semibold text-3xl sm:text-4xl tabular-nums text-ok">
              {kpis.platformShowUpRatePct}%
            </p>
          </div>

          <div className="py-7 pr-5 lg:px-5 border-r border-hairline">
            <p className="text-xs font-medium text-fg-muted">
              Flagged (&lt;80)
            </p>
            <p
              className={`mt-2 font-display font-semibold text-3xl sm:text-4xl tabular-nums ${
                kpis.flaggedUsersCount > 0 ? "text-danger" : "text-fg"
              }`}
            >
              {kpis.flaggedUsersCount}
            </p>
          </div>

          <div className="py-7 pl-5">
            <p className="text-xs font-medium text-fg-muted">Student Savings</p>
            <p className="mt-2 font-display font-semibold text-3xl sm:text-4xl tabular-nums text-fg">
              RM {kpis.totalSavedRm}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
