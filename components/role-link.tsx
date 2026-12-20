"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJSON } from "@/hooks/use-live";

/** A whole card that opens the app as a given demo role (sets the role, then navigates). */
export function RoleLink({ role, href, label, className, style, children }: { role: string; href: string; label: string; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await postJSON("/api/demo/role", { role });
          router.push(href);
        } catch {
          setBusy(false);
        }
      }}
      className={`${className ?? ""} text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-80`}
      style={style}
    >
      {children}
    </button>
  );
}
