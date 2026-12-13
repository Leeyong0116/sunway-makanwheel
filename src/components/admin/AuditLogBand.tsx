"use client";

import React from "react";
import type { AuditLogDTO } from "@/lib/types";

interface AuditLogBandProps {
  logs: AuditLogDTO[];
  limit: number;
  onLimitChange: (nextLimit: number) => void;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-MY", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function formatMetaDetails(meta: Record<string, unknown>): string {
  const entries = Object.entries(meta).filter(
    ([, val]) => val !== undefined && val !== null && val !== ""
  );
  if (entries.length === 0) return "—";
  return entries
    .map(([key, val]) => {
      const rendered =
        typeof val === "object" ? JSON.stringify(val) : String(val);
      return `${key}: ${rendered}`;
    })
    .join(", ");
}

export function AuditLogBand({
  logs,
  limit,
  onLimitChange,
}: AuditLogBandProps) {
  return (
    <section
      aria-label="Audit log feed"
      className="w-full min-w-0 overflow-x-hidden bg-void text-paper"
    >
      <div className="max-w-[1200px] min-w-0 mx-auto px-5 sm:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-paper">
              Audit Log
            </h2>
            <p className="mt-1 text-sm text-muted">
              Chronological record of admin and system governance events.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label className="sr-only" htmlFor="admin-audit-limit">
              Audit log limit
            </label>
            <select
              id="admin-audit-limit"
              value={String(limit)}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="select-dark"
            >
              <option value="25">Latest 25 events</option>
              <option value="50">Latest 50 events</option>
              <option value="100">Latest 100 events</option>
            </select>
          </div>
        </div>

        <div className="w-full max-w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs font-semibold text-muted">
                <th className="py-3.5 pr-4">Timestamp</th>
                <th className="py-3.5 px-4">Actor</th>
                <th className="py-3.5 px-4">Action</th>
                <th className="py-3.5 px-4">Target</th>
                <th className="py-3.5 pl-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-sm">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 text-center text-sm text-muted"
                  >
                    No audit log entries recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-band/80 transition-colors"
                  >
                    <td className="py-3.5 pr-4 align-top whitespace-nowrap text-xs text-muted tabular-nums">
                      {formatTimestamp(entry.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <p className="text-xs font-semibold text-paper">
                        {entry.actorName}
                      </p>
                      <p className="text-[11px] text-muted">{entry.actorRole}</p>
                    </td>
                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <span className="text-xs font-semibold text-lime">
                        {entry.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 align-top whitespace-nowrap text-xs text-paper">
                      {entry.targetType} #{entry.targetId.slice(0, 12)}
                    </td>
                    <td className="py-3.5 pl-4 align-top text-xs text-muted max-w-md break-words">
                      {formatMetaDetails(entry.meta)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
