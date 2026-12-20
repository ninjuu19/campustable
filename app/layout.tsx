import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Self-hosted variable font (OFL) so builds never depend on Google Fonts.
const inter = localFont({ src: "./fonts/inter-latin-wght-normal.woff2", variable: "--font-inter", weight: "100 900", display: "swap" });
// Marker brush face for big headlines only (Permanent Marker, Apache 2.0).
const brush = localFont({ src: "./fonts/permanent-marker-latin-400-normal.woff2", variable: "--font-marker", weight: "400", display: "swap" });

export const metadata: Metadata = {
  title: "Swiggy Campus Table",
  description: "One planner for every recurring campus meal — mess top-ups and club & hackathon catering, batched to one drop point.",
};

export const viewport: Viewport = { themeColor: "#fc8019", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${inter.variable} ${brush.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
