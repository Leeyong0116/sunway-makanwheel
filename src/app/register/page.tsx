"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Disc3 } from "lucide-react";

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
    <div className="min-h-screen w-full grid lg:grid-cols-2">
      {/* Left: Pure Black Cinematic Night Band */}
      <section className="bg-ds-canvas-night text-ds-on-dark px-6 py-10 sm:px-14 sm:py-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-ds-hairline-dark">
        <div className="flex items-center gap-2.5">
          <span
            className="w-7 h-7 bg-ds-aloe-10 text-ds-primary flex items-center justify-center shrink-0 rounded-[2px]"
            aria-hidden="true"
          >
            <Disc3 className="w-4 h-4" />
          </span>
          <span className="font-display font-medium text-base tracking-tight text-ds-on-dark">
            SpinEat Sunway
          </span>
        </div>

        <div className="my-14 lg:my-0 max-w-lg">
          <div className="w-10 h-px bg-ds-aloe-10 mb-7" aria-hidden="true" />
          <h1 className="font-display font-light display-thin text-4xl sm:text-5xl lg:text-[54px] leading-[1.06] text-ds-on-dark">
            One account. Every meal slot in Bandar Sunway.
          </h1>
          <p className="mt-6 text-sm sm:text-base font-light text-ds-shade-40 leading-relaxed max-w-md">
            Students start at 100 Trust Score with full 20% first-spin access.
            Vendors fill quiet seats without discounting peak hours.
          </p>
        </div>

        <div className="pt-6 border-t border-ds-hairline-dark flex items-center justify-between text-xs text-ds-link-cool-1">
          <span>Verified campus access</span>
          <span className="text-ds-aloe-10 font-medium tabular-nums">
            Trust 100
          </span>
        </div>
      </section>

      {/* Right: Warm Cream Editorial Auth Band */}
      <section className="bg-ds-canvas-cream text-ds-ink px-6 py-10 sm:px-14 sm:py-16 flex flex-col justify-center">
        <div className="w-full max-w-sm mx-auto">
          <h2 className="font-display font-light display-thin text-3xl sm:text-4xl text-ds-ink">
            Create account
          </h2>
          <p className="mt-2 text-sm text-ds-shade-60">
            Choose your role to get started.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="reg-role"
                className="block text-xs font-medium text-ds-shade-70 mb-1.5"
              >
                Account type
              </label>
              <select
                id="reg-role"
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as "STUDENT" | "VENDOR")
                }
                className="select-light w-full"
              >
                <option value="STUDENT">Student</option>
                <option value="VENDOR">Vendor</option>
              </select>
            </div>

            {role === "STUDENT" && (
              <div>
                <label
                  htmlFor="reg-campus"
                  className="block text-xs font-medium text-ds-shade-70 mb-1.5"
                >
                  Campus
                </label>
                <select
                  id="reg-campus"
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  className="select-light w-full"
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
                className="block text-xs font-medium text-ds-shade-70 mb-1.5"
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
                className="input-light w-full"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-xs font-medium text-ds-shade-70 mb-1.5"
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
                className="input-light w-full"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-medium text-ds-shade-70 mb-1.5"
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
                className="input-light w-full"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 border border-danger bg-ds-canvas-light text-danger text-xs font-medium"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 bg-ds-primary text-ds-on-primary font-medium text-sm tracking-tight rounded-[2px] hover:bg-ds-shade-70 transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="mt-7 text-xs text-ds-shade-60">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-ds-ink underline underline-offset-4 hover:text-ds-shade-60"
            >
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
