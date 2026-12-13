"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

const CAMPUSES = [
  "Sunway University",
  "Monash Malaysia",
  "Taylor's University",
  "The One Academy",
];

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"STUDENT" | "VENDOR">("STUDENT");
  const [campus, setCampus] = useState(CAMPUSES[0]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          campus: role === "STUDENT" ? campus : undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not create account.");
        setSubmitting(false);
        return;
      }

      const assignedRole = data?.user?.role ?? data?.role ?? role;
      window.dispatchEvent(new Event("spineat-auth-change"));

      if (assignedRole === "VENDOR") {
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
          src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80"
          alt="Lively cafe and restaurant interior in Bandar Sunway"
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
            One account. Every meal slot in Bandar Sunway.
          </h1>
          <p className="mt-5 text-sm sm:text-base text-white/80 leading-relaxed max-w-md">
            Students start at 100 Trust Score with full 20% first-spin access.
            Vendors fill quiet seats without discounting peak hours.
          </p>
        </div>

        <div className="relative z-10 pt-6 border-t border-white/20 flex items-center justify-between text-xs text-white/75">
          <span>Verified campus access</span>
          <span className="text-[#30d158] font-medium tabular-nums">
            Trust 100
          </span>
        </div>
      </section>

      {/* Right: Full-bleed Pure White / Pure Black Textured Form Band */}
      <section className="bg-page bg-texture-dots text-fg px-6 py-10 sm:px-14 sm:py-16 flex flex-col justify-center">
        <div className="w-full max-w-sm mx-auto">
          <h2 className="font-display font-semibold text-3xl sm:text-4xl tracking-tight text-fg">
            Create account
          </h2>
          <p className="mt-2 text-sm text-fg-muted">
            Choose your role to get started.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="reg-role"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Account type
              </label>
              <select
                id="reg-role"
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as "STUDENT" | "VENDOR")
                }
                className="select-apple w-full"
              >
                <option value="STUDENT">Student</option>
                <option value="VENDOR">Vendor</option>
              </select>
            </div>

            {role === "STUDENT" && (
              <div>
                <label
                  htmlFor="reg-campus"
                  className="block text-xs font-medium text-fg mb-1.5"
                >
                  Campus
                </label>
                <select
                  id="reg-campus"
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  className="select-apple w-full"
                >
                  {CAMPUSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="reg-name"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Full name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  role === "STUDENT" ? "Wei Lin Tan" : "Kopi & Kaya Geo"
                }
                className="input-apple w-full"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  role === "STUDENT"
                    ? "you@imail.sunway.edu.my"
                    : "owner@yourshop.my"
                }
                className="input-apple w-full"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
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
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="mt-7 text-xs text-fg-muted">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-accent hover:underline underline-offset-4"
            >
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
