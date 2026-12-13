"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

const DEMO_ACCOUNTS: Record<
  string,
  { email: string; password: string; label: string }
> = {
  student: {
    email: "student@imail.sunway.edu.my",
    password: "Sunway123!",
    label: "Student demo loaded",
  },
  vendor: {
    email: "vendor@sunwaygeo.my",
    password: "Vendor123!",
    label: "Vendor demo loaded",
  },
  admin: {
    email: "admin@makanwheel.my",
    password: "Admin123!",
    label: "Admin demo loaded",
  },
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [demoRole, setDemoRole] = useState("");
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleDemoChange = (value: string) => {
    setDemoRole(value);
    const creds = DEMO_ACCOUNTS[value];
    if (creds) {
      setEmail(creds.email);
      setPassword(creds.password);
      setDemoNotice(creds.label);
      setError(null);
    } else {
      setDemoNotice(null);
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
    <div className="min-h-[calc(100vh-3.25rem)] w-full grid lg:grid-cols-2">
      {/* Left: Full-bleed Editorial Dining Atmosphere Band */}
      <section className="relative overflow-hidden bg-[#1d1d1f] text-white px-6 py-10 sm:px-14 sm:py-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-hairline">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80"
          alt="Warm bistro dining atmosphere in Bandar Sunway"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/55 to-black/80"
          aria-hidden="true"
        />

        <div className="relative z-10">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-white/90 hover:text-white hover:underline underline-offset-4"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>

        <div className="relative z-10 my-12 lg:my-0 max-w-lg">
          <div className="w-10 h-0.5 bg-[#2997ff] mb-6" aria-hidden="true" />
          <h1 className="font-display font-semibold text-4xl sm:text-5xl leading-[1.08] tracking-tight text-white">
            No idea what to eat. Spin once. Lock 20% off.
          </h1>
          <p className="mt-5 text-sm sm:text-base text-white/80 leading-relaxed max-w-md">
            Built for Bandar Sunway students between lectures. Trade endless
            scrolling for a decaying discount wheel, instant table lock, and
            one-scan check-in.
          </p>
        </div>

        <div className="relative z-10 pt-6 border-t border-white/20 flex items-center justify-between text-xs text-white/75">
          <span>Sunway Geo / PJS 11 / SS15 / USJ</span>
          <span className="text-[#2997ff] font-medium tabular-nums">
            20% / 10% / 5%
          </span>
        </div>
      </section>

      {/* Right: Full-bleed Pure White / Pure Black Textured Form Band */}
      <section className="bg-page bg-texture-dots text-fg px-6 py-10 sm:px-14 sm:py-16 flex flex-col justify-center">
        <div className="w-full max-w-sm mx-auto">
          <h2 className="font-display font-semibold text-3xl sm:text-4xl tracking-tight text-fg">
            Sign in
          </h2>
          <p className="mt-2 text-sm text-fg-muted">
            Use your campus, vendor, or admin account.
          </p>

          {/* Discreet Demo Credentials Dropdown */}
          <div className="mt-7 pb-6 border-b border-hairline">
            <label
              htmlFor="demo-credentials"
              className="block text-xs font-medium text-fg mb-2"
            >
              Fill demo credentials
            </label>
            <select
              id="demo-credentials"
              value={demoRole}
              onChange={(e) => handleDemoChange(e.target.value)}
              className="select-apple w-full"
            >
              <option value="">Select a demo account</option>
              <option value="student">
                Student (student@imail.sunway.edu.my)
              </option>
              <option value="vendor">Vendor (vendor@sunwaygeo.my)</option>
              <option value="admin">Admin (admin@makanwheel.my)</option>
            </select>
            {demoNotice && (
              <p className="mt-2.5 px-3 py-2 border border-hairline bg-band text-fg text-xs font-medium">
                {demoNotice} — click Sign in to continue.
              </p>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-fg mb-1.5"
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
                className="input-apple w-full"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-fg mb-1.5"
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
                className="input-apple w-full"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 border border-danger text-danger text-xs font-medium"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 bg-accent text-white font-medium text-sm tracking-tight rounded-[4px] hover:bg-accent-hover transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-7 text-xs text-fg-muted">
            New to SpinEat Sunway?{" "}
            <Link
              href="/register"
              className="font-medium text-accent hover:underline underline-offset-4"
            >
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
