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
      className="w-full min-w-0 overflow-x-hidden bg-ds-canvas-night text-ds-on-dark border-b border-ds-hairline-dark"
    >
      <div className="max-w-[1200px] min-w-0 mx-auto px-5 sm:px-8 pt-12 pb-10">
        {/* Top Title + System Health Inline Strip */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-ds-hairline-dark">
          <div className="min-w-0">
            <h1 className="font-display font-light display-thin text-4xl sm:text-5xl text-ds-on-dark">
              Admin Console
            </h1>
            <p className="mt-2.5 text-sm text-ds-shade-40 max-w-xl">
              Platform governance, vendor onboarding, student trust controls,
              and live audit trail for SpinEat Sunway.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6 min-w-0">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 shrink-0 ${
                    dbHealthy ? "bg-ds-aloe-10" : "bg-ds-shade-50"
                  }`}
                  aria-hidden="true"
                />
                <span className="text-ds-shade-40">Database</span>
                <span className="font-medium text-ds-on-dark">{dbMode}</span>
              </div>

              <div className="flex items-center gap-2 border-l border-ds-hairline-dark pl-5">
                <span
                  className={`w-2 h-2 shrink-0 ${
                    redisHealthy ? "bg-ds-aloe-10" : "bg-ds-shade-50"
                  }`}
                  aria-hidden="true"
                />
                <span className="text-ds-shade-40">Redis</span>
                <span className="font-medium text-ds-on-dark">
                  {redis.mode === "upstash" ? "upstash" : "memory"}
                </span>
                {typeof redis.latencyMs === "number" && (
                  <span className="text-ds-link-mint tabular-nums">
                    {redis.latencyMs}ms
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2 border border-ds-hairline-dark text-xs font-medium text-ds-on-dark rounded-[2px] hover:border-ds-aloe-10 hover:text-ds-aloe-10 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>{refreshing ? "Refreshing" : "Refresh data"}</span>
            </button>
          </div>
        </div>

        {/* Oversized Thin-Weight KPI Strip Separated by 1px Hairlines */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 border-b border-ds-hairline-dark">
          <div className="py-7 pr-5 border-b md:border-b-0 border-r border-ds-hairline-dark">
            <p className="text-xs font-normal text-ds-shade-40">Students</p>
            <p className="mt-2.5 font-display font-light display-thin text-4xl sm:text-5xl tabular-nums text-ds-on-dark">
              {kpis.totalStudents}
            </p>
          </div>

          <div className="py-7 px-5 border-b md:border-b-0 md:border-r border-ds-hairline-dark">
            <p className="text-xs font-normal text-ds-shade-40">
              Active Vendors
            </p>
            <p className="mt-2.5 font-display font-light display-thin text-4xl sm:text-5xl tabular-nums text-ds-aloe-10">
              {kpis.activeVendors}
            </p>
            {kpis.pendingVendors > 0 && (
              <p className="mt-1.5 text-xs text-ds-link-mint tabular-nums">
                {kpis.pendingVendors} pending
              </p>
            )}
          </div>

          <div className="py-7 pr-5 md:px-5 border-b lg:border-b-0 border-r border-ds-hairline-dark">
            <p className="text-xs font-normal text-ds-shade-40">
              Bookings Today
            </p>
            <p className="mt-2.5 font-display font-light display-thin text-4xl sm:text-5xl tabular-nums text-ds-on-dark">
              {kpis.bookingsToday}
            </p>
          </div>

          <div className="py-7 px-5 border-b lg:border-b-0 lg:border-r border-ds-hairline-dark">
            <p className="text-xs font-normal text-ds-shade-40">Show-up %</p>
            <p className="mt-2.5 font-display font-light display-thin text-4xl sm:text-5xl tabular-nums text-ds-on-dark">
              {kpis.platformShowUpRatePct}%
            </p>
          </div>

          <div className="py-7 pr-5 lg:px-5 border-r border-ds-hairline-dark">
            <p className="text-xs font-normal text-ds-shade-40">
              Flagged (&lt;80)
            </p>
            <p
              className={`mt-2.5 font-display font-light display-thin text-4xl sm:text-5xl tabular-nums ${
                kpis.flaggedUsersCount > 0 ? "text-danger" : "text-ds-on-dark"
              }`}
            >
              {kpis.flaggedUsersCount}
            </p>
          </div>

          <div className="py-7 pl-5">
            <p className="text-xs font-normal text-ds-shade-40">
              Student Savings
            </p>
            <p className="mt-2.5 font-display font-light display-thin text-3xl sm:text-4xl tabular-nums text-ds-on-dark">
              RM {kpis.totalSavedRm}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
