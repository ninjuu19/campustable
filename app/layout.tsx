import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Self-hosted DM Sans (OFL) for body, labels, prices and buttons, so builds never depend on Google Fonts.
// Two files: basic Latin, and Latin Extended, which carries the rupee sign; the stack in globals.css falls through to it.
const sans = localFont({ src: "./fonts/dm-sans-latin-wght-normal.woff2", variable: "--font-dm", weight: "100 1000", display: "swap", adjustFontFallback: false });
const sansExt = localFont({ src: "./fonts/dm-sans-latin-ext-wght-normal.woff2", variable: "--font-dm-ext", weight: "100 1000", display: "swap", preload: false });
// Marker brush face for big headlines only (Permanent Marker, Apache 2.0).
const brush = localFont({ src: "./fonts/permanent-marker-latin-400-normal.woff2", variable: "--font-marker", weight: "400", display: "swap" });

export const metadata: Metadata = {
  title: "Swiggy Campus Table",
  description: "One planner for every recurring campus meal — mess top-ups and club & hackathon catering, batched to one drop point.",
};

export const viewport: Viewport = { themeColor: "#f04a1d", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${sans.variable} ${sansExt.variable} ${brush.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
