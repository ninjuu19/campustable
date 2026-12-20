"use client";
import { sendSignInLinkToEmail } from "firebase/auth";
import Link from "next/link";
import { useState } from "react";
import { Wordmark } from "@/components/app-shell";
import { Button, Card } from "@/components/ui";
import { getFirebase } from "@/lib/firebase/client";

const EMAIL_KEY = "ct_signin_email";

/** Passwordless email-link sign-in (Firebase Auth) for students, organisers and the committee. */
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [msg, setMsg] = useState("");
  const fb = getFirebase();

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fb) return;
    setState("sending");
    try {
      await sendSignInLinkToEmail(fb.auth, email, { url: `${location.origin}/auth/finish`, handleCodeInApp: true });
      window.localStorage.setItem(EMAIL_KEY, email);
      setState("sent");
    } catch (err) {
      setState("error");
      setMsg(err instanceof Error ? err.message : "Couldn't send the link");
    }
  };

  return (
    <div className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-4">
      <Wordmark />
      <Card className="p-6">
        <h1 className="font-display text-2xl font-extrabold">Sign in</h1>
        {!fb ? (
          <p className="mt-2 text-sm text-ink-3">Firebase isn&apos;t configured on this deployment. Use the demo roles on the home page.</p>
        ) : state === "sent" ? (
          <p className="mt-2 text-[15px]" role="status">
            Check <b>{email}</b> for a sign-in link. Open it on this device.
          </p>
        ) : (
          <form onSubmit={send} className="mt-4 space-y-3">
            <label className="block">
              <span className="text-sm font-medium">College email</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-card px-3"
                placeholder="you@college.ac.in"
              />
            </label>
            {state === "error" && <p className="text-sm text-danger">{msg}</p>}
            <Button type="submit" className="w-full" disabled={state === "sending"}>
              {state === "sending" ? "Sending…" : "Email me a link"}
            </Button>
            <p className="text-xs text-ink-3">New accounts start as students. Committee, organiser and ops roles are granted by an admin.</p>
          </form>
        )}
      </Card>
      <Link href="/" className="text-center text-sm font-semibold text-ink-3 hover:text-ink">
        ← Back to the demo
      </Link>
    </div>
  );
}
