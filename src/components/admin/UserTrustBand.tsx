"use client";

import React, { useMemo, useState } from "react";
import type { AdminUserRow } from "@/lib/types";

type TrustAction = "" | "plus10" | "minus10" | "reset100" | "clearCooldown";

interface UserTrustBandProps {
  users: AdminUserRow[];
  nowMs: number;
  onMutated: (message: string) => Promise<void>;
  onError: (message: string) => void;
}

export function UserTrustBand({
  users,
  nowMs,
  onMutated,
  onError,
}: UserTrustBandProps) {
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [trustFilter, setTrustFilter] = useState<string>("all");
  const [selectedActions, setSelectedActions] = useState<
    Record<string, TrustAction>
  >({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (trustFilter === "flagged" && u.trustScore >= 80) return false;
      if (
        trustFilter === "warning" &&
        (u.trustScore < 80 || u.trustScore >= 90)
      ) {
        return false;
      }
      if (trustFilter === "healthy" && u.trustScore < 90) return false;
      return true;
    });
  }, [users, roleFilter, trustFilter]);

  const handleApplyTrustAction = async (user: AdminUserRow) => {
    const action = selectedActions[user.id] ?? "";
    if (!action) {
      onError("Select a trust adjustment action first.");
      return;
    }

    const reasonText =
      reasons[user.id]?.trim() ||
      (action === "plus10"
        ? "Admin goodwill +10 adjustment"
        : action === "minus10"
        ? "Admin policy -10 adjustment"
        : action === "reset100"
        ? "Admin trust score reset to 100"
        : "Admin cleared cooldown");

    const payload: {
      userId: string;
      trustScore?: number;
      clearCooldown?: boolean;
      reason: string;
    } = {
      userId: user.id,
      reason: reasonText,
    };

    if (action === "plus10") {
      payload.trustScore = Math.min(100, user.trustScore + 10);
    } else if (action === "minus10") {
      payload.trustScore = Math.max(0, user.trustScore - 10);
    } else if (action === "reset100") {
      payload.trustScore = 100;
      payload.clearCooldown = true;
    } else if (action === "clearCooldown") {
      payload.clearCooldown = true;
    }

    setBusyUserId(user.id);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data?.error ?? `Failed to update ${user.name}.`);
        return;
      }

      setSelectedActions((prev) => ({ ...prev, [user.id]: "" }));
      setReasons((prev) => ({ ...prev, [user.id]: "" }));
      await onMutated(
        `Updated ${user.name} (Trust ${data.user?.trustScore ?? user.trustScore}) and logged to AuditLog.`
      );
    } catch {
      onError("Network error while updating user trust.");
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <section
      aria-label="User and trust governance"
      className="w-full min-w-0 overflow-x-hidden bg-ds-canvas-night-elevated text-ds-on-dark border-b border-ds-hairline-dark"
    >
      <div className="max-w-[1200px] min-w-0 mx-auto px-5 sm:px-8 py-14">
        {/* Section Header & Dropdown Filter Bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-ds-hairline-dark">
          <div>
            <h2 className="font-display font-light display-thin text-3xl sm:text-4xl text-ds-on-dark">
              User &amp; Trust Governance
            </h2>
            <p className="mt-1.5 text-sm text-ds-shade-40">
              Showing {filteredUsers.length} of {users.length} accounts. Every
              adjustment writes an entry to the Audit Log.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="sr-only" htmlFor="admin-user-role-filter">
              Filter by role
            </label>
            <select
              id="admin-user-role-filter"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="select-dark"
            >
              <option value="all">All roles</option>
              <option value="STUDENT">STUDENT</option>
              <option value="VENDOR">VENDOR</option>
              <option value="ADMIN">ADMIN</option>
            </select>

            <label className="sr-only" htmlFor="admin-user-trust-filter">
              Filter by trust level
            </label>
            <select
              id="admin-user-trust-filter"
              value={trustFilter}
              onChange={(e) => setTrustFilter(e.target.value)}
              className="select-dark"
            >
              <option value="all">All trust levels</option>
              <option value="flagged">Flagged (&lt;80)</option>
              <option value="warning">Warning (80–89)</option>
              <option value="healthy">Healthy (90+)</option>
            </select>
          </div>
        </div>

        {/* Full-Width Architectural User Table */}
        <div className="w-full max-w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-ds-hairline-dark text-xs font-medium text-ds-shade-40">
                <th className="py-3.5 pr-4">Account</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4 text-right">Bookings</th>
                <th className="py-3.5 px-4 text-right">Trust</th>
                <th className="py-3.5 pl-4">Trust adjustment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ds-hairline-dark text-sm">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 text-center text-sm text-ds-shade-40"
                  >
                    No accounts match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const isBusy = busyUserId === user.id;
                  const trustColor =
                    user.trustScore >= 90
                      ? "text-ds-aloe-10"
                      : user.trustScore >= 80
                      ? "text-ds-on-dark"
                      : "text-danger";

                  const hasCooldown = Boolean(
                    user.cooldownUntil &&
                      new Date(user.cooldownUntil).getTime() > nowMs
                  );

                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-ds-surface-elevated-dark/50 transition-colors"
                    >
                      <td className="py-4 pr-4 align-top">
                        <p className="font-medium text-ds-on-dark">
                          {user.name}
                        </p>
                        <p className="text-xs text-ds-shade-40 mt-0.5">
                          {user.email}
                        </p>
                        <p className="text-xs text-ds-link-cool-1 mt-0.5">
                          {user.vendorName ? user.vendorName : user.campus}
                        </p>
                      </td>
                      <td className="py-4 px-4 align-top whitespace-nowrap">
                        <span className="text-xs font-medium text-ds-on-dark">
                          {user.role}
                        </span>
                      </td>
                      <td className="py-4 px-4 align-top text-right tabular-nums text-ds-shade-40">
                        {user.bookingsCount}
                      </td>
                      <td className="py-4 px-4 align-top text-right whitespace-nowrap">
                        <span
                          className={`font-display font-light display-thin text-2xl tabular-nums ${trustColor}`}
                        >
                          {user.trustScore}
                        </span>
                        {hasCooldown && (
                          <p className="text-[11px] font-medium text-danger mt-0.5">
                            Cooldown active
                          </p>
                        )}
                      </td>
                      <td className="py-4 pl-4 align-top">
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                          <label
                            className="sr-only"
                            htmlFor={`trust-action-${user.id}`}
                          >
                            Trust adjustment for {user.name}
                          </label>
                          <select
                            id={`trust-action-${user.id}`}
                            value={selectedActions[user.id] ?? ""}
                            onChange={(e) =>
                              setSelectedActions((prev) => ({
                                ...prev,
                                [user.id]: e.target.value as TrustAction,
                              }))
                            }
                            disabled={isBusy}
                            className="select-dark text-xs py-2"
                          >
                            <option value="">Adjust trust...</option>
                            <option value="plus10">+10 points</option>
                            <option value="minus10">-10 points</option>
                            <option value="reset100">Reset to 100</option>
                            <option value="clearCooldown">
                              Clear cooldown
                            </option>
                          </select>

                          <label
                            className="sr-only"
                            htmlFor={`trust-reason-${user.id}`}
                          >
                            Audit reason for {user.name}
                          </label>
                          <input
                            id={`trust-reason-${user.id}`}
                            type="text"
                            value={reasons[user.id] ?? ""}
                            onChange={(e) =>
                              setReasons((prev) => ({
                                ...prev,
                                [user.id]: e.target.value,
                              }))
                            }
                            disabled={isBusy}
                            placeholder="Reason for audit log"
                            className="input-dark text-xs py-2 min-w-[160px] flex-1"
                          />

                          <button
                            type="button"
                            disabled={
                              isBusy || !(selectedActions[user.id] ?? "")
                            }
                            onClick={() => handleApplyTrustAction(user)}
                            className="px-3.5 py-2 bg-ds-aloe-10 text-ds-primary text-xs font-medium rounded-[2px] hover:bg-ds-pistachio-10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            {isBusy ? "Saving..." : "Apply"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
