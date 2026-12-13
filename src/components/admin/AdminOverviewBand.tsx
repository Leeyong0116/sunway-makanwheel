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
      className="w-full min-w-0 overflow-x-hidden bg-void text-paper border-b border-white/10"
    >
      <div className="max-w-[1200px] min-w-0 mx-auto px-5 sm:px-8 pt-10 pb-8">
        {/* Top Title + System Health Inline Strip */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-white/10">
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-paper">
              Admin Console
            </h1>
            <p className="mt-2 text-sm text-muted max-w-xl">
              Platform governance, vendor onboarding, student trust controls,
              and live audit trail for SpinEat Sunway.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6 min-w-0">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 shrink-0 ${
                    dbHealthy ? "bg-lime" : "bg-muted"
                  }`}
                  aria-hidden="true"
                />
                <span className="text-muted">Database</span>
                <span className="font-semibold text-paper">{dbMode}</span>
              </div>

              <div className="flex items-center gap-2 border-l border-white/10 pl-5">
                <span
                  className={`w-2 h-2 shrink-0 ${
                    redisHealthy ? "bg-lime" : "bg-muted"
                  }`}
                  aria-hidden="true"
                />
                <span className="text-muted">Redis</span>
                <span className="font-semibold text-paper">
                  {redis.mode === "upstash" ? "upstash" : "memory"}
                </span>
                {typeof redis.latencyMs === "number" && (
                  <span className="text-muted tabular-nums">
                    {redis.latencyMs}ms
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2 border border-white/20 text-xs font-semibold text-paper rounded-[2px] hover:border-lime hover:text-lime transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>{refreshing ? "Refreshing" : "Refresh data"}</span>
            </button>
          </div>
        </div>

        {/* Oversized KPI Strip Separated by 1px Hairlines */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 border-b border-white/10">
          <div className="py-6 pr-5 border-b md:border-b-0 border-r border-white/10">
            <p className="text-xs font-medium text-muted">Students</p>
            <p className="mt-2 font-display font-extrabold text-3xl sm:text-4xl tabular-nums text-paper">
              {kpis.totalStudents}
            </p>
          </div>

          <div className="py-6 px-5 border-b md:border-b-0 md:border-r border-white/10">
            <p className="text-xs font-medium text-muted">Active Vendors</p>
            <p className="mt-2 font-display font-extrabold text-3xl sm:text-4xl tabular-nums text-lime">
              {kpis.activeVendors}
            </p>
            {kpis.pendingVendors > 0 && (
              <p className="mt-1 text-xs text-muted tabular-nums">
                {kpis.pendingVendors} pending
              </p>
            )}
          </div>

          <div className="py-6 pr-5 md:px-5 border-b lg:border-b-0 border-r border-white/10">
            <p className="text-xs font-medium text-muted">Bookings Today</p>
            <p className="mt-2 font-display font-extrabold text-3xl sm:text-4xl tabular-nums text-paper">
              {kpis.bookingsToday}
            </p>
          </div>

          <div className="py-6 px-5 border-b lg:border-b-0 lg:border-r border-white/10">
            <p className="text-xs font-medium text-muted">Show-up %</p>
            <p className="mt-2 font-display font-extrabold text-3xl sm:text-4xl tabular-nums text-paper">
              {kpis.platformShowUpRatePct}%
            </p>
          </div>

          <div className="py-6 pr-5 lg:px-5 border-r border-white/10">
            <p className="text-xs font-medium text-muted">Flagged (&lt;80)</p>
            <p
              className={`mt-2 font-display font-extrabold text-3xl sm:text-4xl tabular-nums ${
                kpis.flaggedUsersCount > 0 ? "text-danger" : "text-paper"
              }`}
            >
              {kpis.flaggedUsersCount}
            </p>
          </div>

          <div className="py-6 pl-5">
            <p className="text-xs font-medium text-muted">Student Savings</p>
            <p className="mt-2 font-display font-extrabold text-3xl sm:text-4xl tabular-nums text-paper">
              RM {kpis.totalSavedRm}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
