"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Disc3 } from "lucide-react";

const DEMO_ACCOUNTS: Record<string, { email: string; password: string }> = {
  student: {
    email: "student@imail.sunway.edu.my",
    password: "Sunway123!",
  },
  vendor: {
    email: "vendor@sunwaygeo.my",
    password: "Vendor123!",
  },
  admin: {
    email: "admin@makanwheel.my",
    password: "Admin123!",
  },
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [demoRole, setDemoRole] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleDemoChange = (value: string) => {
    setDemoRole(value);
    const creds = DEMO_ACCOUNTS[value];
    if (creds) {
      setEmail(creds.email);
      setPassword(creds.password);
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Invalid email or password.");
        setSubmitting(false);
        return;
      }

      const role = data?.user?.role ?? data?.role ?? "STUDENT";
      window.dispatchEvent(new Event("spineat-auth-change"));

      if (role === "ADMIN") {
        router.push("/admin");
      } else if (role === "VENDOR") {
        router.push("/vendor");
      } else {
        router.push("/");
      }
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-2">
      {/* Left: Midnight Bistro Editorial Band */}
      <section className="bg-void text-paper px-6 py-10 sm:px-12 sm:py-14 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10">
        <div className="flex items-center gap-2.5">
          <span
            className="w-7 h-7 bg-lime text-void flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Disc3 className="w-4 h-4" />
          </span>
          <span className="font-display font-extrabold text-lg tracking-tight text-paper">
            SpinEat Sunway
          </span>
        </div>

        <div className="my-12 lg:my-0 max-w-md">
          <div className="w-12 h-1 bg-lime mb-6" aria-hidden="true" />
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl leading-[1.06] tracking-tight text-paper">
            No idea what to eat. Spin once. Lock 20% off.
          </h1>
          <p className="mt-5 text-sm sm:text-base text-muted leading-relaxed">
            Built for Bandar Sunway students between lectures. Trade endless
            scrolling for a decaying discount wheel, instant table lock, and
            one-scan check-in.
          </p>
        </div>

        <div className="pt-6 border-t border-white/10 flex items-center justify-between text-xs text-muted">
          <span>Sunway Geo / PJS 11 / SS15 / USJ</span>
          <span className="text-lime font-display font-bold">20% / 10% / 5%</span>
        </div>
      </section>

      {/* Right: Stark Paper Form Band */}
      <section className="bg-paper text-void px-6 py-10 sm:px-12 sm:py-14 flex flex-col justify-center">
        <div className="w-full max-w-sm mx-auto">
          <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-void">
            Sign in
          </h2>
          <p className="mt-1.5 text-sm text-[#5A5E66]">
            Use your campus, vendor, or admin account.
          </p>

          {/* Discreet Demo Credentials Dropdown */}
          <div className="mt-6 pb-6 border-b border-black/12">
            <label
              htmlFor="demo-credentials"
              className="block text-xs font-semibold text-void mb-2"
            >
              Fill demo credentials
            </label>
            <select
              id="demo-credentials"
              value={demoRole}
              onChange={(e) => handleDemoChange(e.target.value)}
              className="select-light w-full"
            >
              <option value="">Select a demo account</option>
              <option value="student">
                Student (student@imail.sunway.edu.my)
              </option>
              <option value="vendor">Vendor (vendor@sunwaygeo.my)</option>
              <option value="admin">Admin (admin@makanwheel.my)</option>
            </select>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-void mb-1.5"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@imail.sunway.edu.my"
                className="input-light w-full"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-void mb-1.5"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="input-light w-full"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 border border-danger bg-danger/5 text-danger text-xs font-medium"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 bg-void text-paper font-display font-bold text-sm tracking-tight rounded-[2px] hover:bg-[#222222] transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-xs text-[#5A5E66]">
            New to SpinEat Sunway?{" "}
            <Link
              href="/register"
              className="font-semibold text-void underline underline-offset-4 hover:text-black"
            >
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
