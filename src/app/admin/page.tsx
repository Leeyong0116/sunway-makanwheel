"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type {
  AdminOverviewResponse,
  AdminUserRow,
  AuditLogDTO,
  VendorDTO,
} from "@/lib/types";
import { AdminOverviewBand } from "@/components/admin/AdminOverviewBand";
import { VendorGovernanceBand } from "@/components/admin/VendorGovernanceBand";
import { UserTrustBand } from "@/components/admin/UserTrustBand";
import { AuditLogBand } from "@/components/admin/AuditLogBand";

export default function AdminConsolePage() {
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [vendors, setVendors] = useState<VendorDTO[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDTO[]>([]);
  const [auditLimit, setAuditLimit] = useState<number>(50);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState<number>(0);
  const [accessDenied, setAccessDenied] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchAdminData = useCallback(async (limit: number) => {
    const [overviewRes, vendorsRes, usersRes, logsRes] = await Promise.all([
      fetch("/api/admin/overview", {
        cache: "no-store",
        credentials: "same-origin",
      }),
      fetch("/api/admin/vendors", {
        cache: "no-store",
        credentials: "same-origin",
      }),
      fetch("/api/admin/users", {
        cache: "no-store",
        credentials: "same-origin",
      }),
      fetch(`/api/admin/audit-logs?limit=${limit}`, {
        cache: "no-store",
        credentials: "same-origin",
      }),
    ]);

    if (
      overviewRes.status === 401 ||
      overviewRes.status === 403 ||
      vendorsRes.status === 401 ||
      vendorsRes.status === 403
    ) {
      return {
        deniedStatus:
          overviewRes.status === 401 || vendorsRes.status === 401 ? 401 : 403,
      };
    }

    if (!overviewRes.ok || !vendorsRes.ok || !usersRes.ok || !logsRes.ok) {
      return { error: "Failed to load one or more admin datasets." };
    }

    const [overviewData, vendorsData, usersData, logsData] = await Promise.all([
      overviewRes.json() as Promise<AdminOverviewResponse>,
      vendorsRes.json() as Promise<{ vendors: VendorDTO[] }>,
      usersRes.json() as Promise<{ users: AdminUserRow[] }>,
      logsRes.json() as Promise<{ logs: AuditLogDTO[] }>,
    ]);

    return {
      overview: overviewData,
      vendors: vendorsData.vendors ?? [],
      users: usersData.users ?? [],
      logs: logsData.logs ?? [],
      fetchedAt: Date.now(),
    };
  }, []);

  const refreshAll = useCallback(
    async (limit: number) => {
      setRefreshing(true);
      try {
        const result = await fetchAdminData(limit);
        if ("deniedStatus" in result && result.deniedStatus) {
          setAccessDenied(result.deniedStatus);
          return;
        }
        if ("error" in result && result.error) {
          setFeedback({ type: "error", text: result.error });
          return;
        }
        if ("overview" in result && result.overview) {
          setAccessDenied(null);
          setOverview(result.overview);
          setVendors(result.vendors);
          setUsers(result.users);
          setAuditLogs(result.logs);
          setNowMs(result.fetchedAt);
        }
      } catch {
        setFeedback({
          type: "error",
          text: "Network error while contacting admin APIs.",
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchAdminData]
  );

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const result = await fetchAdminData(50);
        if (!active) return;
        if ("deniedStatus" in result && result.deniedStatus) {
          setAccessDenied(result.deniedStatus);
          return;
        }
        if ("error" in result && result.error) {
          setFeedback({ type: "error", text: result.error });
          return;
        }
        if ("overview" in result && result.overview) {
          setAccessDenied(null);
          setOverview(result.overview);
          setVendors(result.vendors);
          setUsers(result.users);
          setAuditLogs(result.logs);
          setNowMs(result.fetchedAt);
        }
      } catch {
        if (!active) return;
        setFeedback({
          type: "error",
          text: "Network error while contacting admin APIs.",
        });
      } finally {
        if (active) setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [fetchAdminData]);

  const handleMutated = useCallback(
    async (message: string) => {
      setFeedback({ type: "success", text: message });
      await refreshAll(auditLimit);
    },
    [auditLimit, refreshAll]
  );

  const handleLimitChange = useCallback(
    (nextLimit: number) => {
      setAuditLimit(nextLimit);
      void refreshAll(nextLimit);
    },
    [refreshAll]
  );

  const handleError = useCallback((message: string) => {
    setFeedback({ type: "error", text: message });
  }, []);

  if (accessDenied) {
    return (
      <section className="w-full min-h-[calc(100vh-3.5rem)] bg-ds-canvas-night text-ds-on-dark flex items-center">
        <div className="max-w-[1200px] w-full mx-auto px-5 sm:px-8 py-20">
          <p className="font-display font-light display-thin text-6xl sm:text-7xl text-danger tabular-nums">
            403
          </p>
          <h1 className="mt-4 font-display font-light display-thin text-3xl sm:text-5xl text-ds-on-dark">
            Access Denied
          </h1>
          <p className="mt-3 text-sm text-ds-shade-40 max-w-md">
            This console is restricted to SpinEat Sunway platform
            administrators. Sign in with an Admin account or return to the
            student Spin stage.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/"
              className="px-5 py-2.5 bg-ds-aloe-10 text-ds-primary text-sm font-medium rounded-[2px] hover:bg-ds-pistachio-10 transition-colors"
            >
              Back to Spin
            </Link>
            <Link
              href="/login"
              className="px-5 py-2.5 border border-ds-hairline-dark text-ds-on-dark text-sm font-medium rounded-[2px] hover:border-ds-on-dark transition-colors"
            >
              Sign in as Admin
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (loading && !overview) {
    return (
      <section className="w-full min-h-[calc(100vh-3.5rem)] bg-ds-canvas-night text-ds-on-dark flex items-center">
        <div className="max-w-[1200px] w-full mx-auto px-5 sm:px-8 py-20">
          <p className="font-display font-light display-thin text-2xl text-ds-on-dark">
            Loading Admin Console
          </p>
          <p className="mt-2 text-sm text-ds-shade-40">
            Fetching live platform metrics, vendors, accounts, and audit logs.
          </p>
        </div>
      </section>
    );
  }

  return (
    <div className="w-full min-w-0 overflow-x-hidden">
      {/* Inline Status Hairline Bar */}
      {feedback && (
        <div
          role="status"
          className={`w-full border-b ${
            feedback.type === "error"
              ? "bg-danger text-ds-on-dark border-danger"
              : "bg-ds-aloe-10 text-ds-primary border-ds-aloe-10"
          }`}
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-2.5 flex items-center justify-between gap-4 text-xs font-medium">
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Band 1: #0E0E0E Platform Overview & System Health */}
      {overview && (
        <AdminOverviewBand
          overview={overview}
          refreshing={refreshing}
          onRefresh={() => void refreshAll(auditLimit)}
        />
      )}

      {/* Band 2: #FFFFFF Vendor Governance */}
      <VendorGovernanceBand
        vendors={vendors}
        onMutated={handleMutated}
        onError={handleError}
      />

      {/* Band 3: #161616 User & Trust Governance */}
      <UserTrustBand
        users={users}
        nowMs={nowMs}
        onMutated={handleMutated}
        onError={handleError}
      />

      {/* Band 4: #0E0E0E Audit Log Feed */}
      <AuditLogBand
        logs={auditLogs}
        limit={auditLimit}
        onLimitChange={handleLimitChange}
      />
    </div>
  );
}
