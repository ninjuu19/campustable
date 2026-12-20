"use client";
import { isSignInWithEmailLink, signInWithEmailLink, signOut } from "firebase/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/app-shell";
import { Button, Card } from "@/components/ui";
import { postJSON } from "@/hooks/use-live";
import { getFirebase } from "@/lib/firebase/client";

const EMAIL_KEY = "ct_signin_email";

/** Plain-language versions of Firebase's error codes. */
function friendly(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  const msg = e instanceof Error ? e.message : "";
  if (/invalid-action-code|expired-action-code/.test(code)) return "This sign-in link has expired or was already used. Get a new one.";
  if (/invalid-email/.test(code)) return "That email doesn't match the one the link was sent to.";
  if (/network-request-failed/.test(code)) return "No internet connection. Check it and try again.";
  if (/user-disabled/.test(code)) return "This account has been disabled.";
  return msg && !msg.startsWith("Firebase:") ? msg : "Sign-in didn't work. Get a new link and try again.";
}

/** Landing page for the Firebase email sign-in link. */
export default function FinishSignIn() {
  const router = useRouter();
  const [needEmail, setNeedEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const complete = async (addr: string) => {
    const fb = getFirebase();
    if (!fb) return setError("Firebase isn't configured on this deployment.");
    try {
      const cred = await signInWithEmailLink(fb.auth, addr, window.location.href);
      const idToken = await cred.user.getIdToken();
      await postJSON("/api/auth/session", { idToken });
      await signOut(fb.auth); // the server session cookie is the source of truth
      window.localStorage.removeItem(EMAIL_KEY);
      router.replace("/student");
    } catch (e) {
      setError(friendly(e));
    }
  };

  useEffect(() => {
    const fb = getFirebase();
    if (!fb || !isSignInWithEmailLink(fb.auth, window.location.href)) {
      queueMicrotask(() => setError("This isn't a valid sign-in link."));
      return;
    }
    const saved = window.localStorage.getItem(EMAIL_KEY);
    queueMicrotask(() => (saved ? void complete(saved) : setNeedEmail(true)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-4">
      <Wordmark />
      <Card className="p-6">
        <h1 className="font-display text-2xl font-extrabold">Signing you in…</h1>
        {error && <p className="mt-2 text-sm text-danger" role="alert">{error}</p>}
        {needEmail && !error && (
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void complete(email);
            }}
          >
            <p className="text-sm text-ink-3">You opened the link on a different device. Confirm your email to finish.</p>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 w-full rounded-xl border border-line px-3" />
            <Button type="submit" className="w-full">Finish sign-in</Button>
          </form>
        )}
        {error && (
          <Link href="/login" className="mt-4 inline-block text-sm font-semibold text-brand-700">
            Get a new link →
          </Link>
        )}
      </Card>
    </div>
  );
}
