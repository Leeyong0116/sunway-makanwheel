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
            One account. Every meal slot in Bandar Sunway.
          </h1>
          <p className="mt-5 text-sm sm:text-base text-muted leading-relaxed">
            Students start at 100 Trust Score with full 20% first-spin access.
            Vendors fill quiet seats without discounting peak hours.
          </p>
        </div>

        <div className="pt-6 border-t border-white/10 flex items-center justify-between text-xs text-muted">
          <span>Verified campus access</span>
          <span className="text-lime font-display font-bold">Trust 100</span>
        </div>
      </section>

      {/* Right: Stark Paper Form Band */}
      <section className="bg-paper text-void px-6 py-10 sm:px-12 sm:py-14 flex flex-col justify-center">
        <div className="w-full max-w-sm mx-auto">
          <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-void">
            Create account
          </h2>
          <p className="mt-1.5 text-sm text-[#5A5E66]">
            Choose your role to get started.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="reg-role"
                className="block text-xs font-semibold text-void mb-1.5"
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
                  className="block text-xs font-semibold text-void mb-1.5"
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
                className="block text-xs font-semibold text-void mb-1.5"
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
                className="block text-xs font-semibold text-void mb-1.5"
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
                className="block text-xs font-semibold text-void mb-1.5"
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
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-xs text-[#5A5E66]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-void underline underline-offset-4 hover:text-black"
            >
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
