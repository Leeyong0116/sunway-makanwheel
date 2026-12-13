import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "SpinEat Sunway — Spin Once. Lock 20% Off.",
  description:
    "Decaying-discount spin wheel with instant table booking, QR check-in, and Trust Score for Bandar Sunway university students.",
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="min-h-full font-sans bg-ds-canvas-night text-ds-on-dark">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
