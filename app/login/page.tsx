"use client";
import { getRedirectResult, GoogleAuthProvider, sendSignInLinkToEmail, signInWithPopup, signInWithRedirect, signOut, type UserCredential } from "firebase/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/app-shell";
import { Button, Card, fieldClass } from "@/components/ui";
import { postJSON } from "@/hooks/use-live";
import { getFirebase } from "@/lib/firebase/client";

const EMAIL_KEY = "ct_signin_email";

/**
 * Sign-in (Firebase Auth): Google in one tap (no daily email cap), or a passwordless email
 * link as a backup. Either way the server checks the Firebase ID token and sets its own
 * httpOnly session cookie.
 */
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [msg, setMsg] = useState("");
  const fb = getFirebase();
  const router = useRouter();
  const [google, setGoogle] = useState<"idle" | "busy" | "error">("idle");
  const [googleMsg, setGoogleMsg] = useState("");

  const finish = async (cred: UserCredential) => {
    if (!fb) return;
    await postJSON("/api/auth/session", { idToken: await cred.user.getIdToken() });
    await signOut(fb.auth); // the server session cookie is the source of truth
    router.replace("/student");
  };

  // Coming back from the redirect fallback (used when a popup is blocked)
  useEffect(() => {
    if (!fb) return;
    getRedirectResult(fb.auth)
      .then((cred) => (cred ? finish(cred) : undefined))
      .catch((e) => {
        setGoogle("error");
        setGoogleMsg(googleError(e));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const withGoogle = async () => {
    if (!fb) return;
    setGoogle("busy");
    setGoogleMsg("");
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await finish(await signInWithPopup(fb.auth, provider));
    } catch (e) {
      const code = (e as { code?: string })?.code ?? "";
      if (/popup-blocked|operation-not-supported/.test(code)) return void signInWithRedirect(fb.auth, provider);
      setGoogle(/popup-closed|cancelled-popup/.test(code) ? "idle" : "error");
      setGoogleMsg(googleError(e));
    }
  };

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
            <span className="mt-2 block text-sm text-ink-3">Nothing after a minute? Check spam, or go back and use Continue with Google.</span>
          </p>
        ) : (
          <>
          <Button type="button" variant="outline" className="mt-4 w-full gap-3" onClick={withGoogle} disabled={google === "busy"}>
            <GoogleMark />
            {google === "busy" ? "Signing in…" : "Continue with Google"}
          </Button>
          {google === "error" && googleMsg && <p className="mt-2 text-sm text-danger" role="alert">{googleMsg}</p>}
          <div className="my-4 flex items-center gap-3 text-xs text-ink-3">
            <span className="h-px flex-1 bg-line" /> or get an email link <span className="h-px flex-1 bg-line" />
          </div>
          <form onSubmit={send} className="space-y-3">
            <label className="block">
              <span className="text-sm font-medium">College email</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={fieldClass}
                placeholder="you@college.ac.in"
              />
            </label>
            {state === "error" && <p className="text-sm text-danger">{msg}</p>}
            <Button type="submit" className="w-full" disabled={state === "sending"}>
              {state === "sending" ? "Sending…" : "Email me a link"}
            </Button>
            <p className="text-xs text-ink-3">New accounts start as students. Committee, organiser and ops roles are granted by an admin.</p>
          </form>
          </>
        )}
      </Card>
      <Link href="/" className="text-center text-sm font-semibold text-ink-3 hover:text-ink">
        ← Back to the demo
      </Link>
    </div>
  );
}

function googleError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  if (/popup-closed|cancelled-popup/.test(code)) return "";
  if (/unauthorized-domain/.test(code)) return "Google sign-in isn't allowed on this web address yet.";
  if (/network-request-failed/.test(code)) return "No internet connection. Check it and try again.";
  if (/account-exists-with-different-credential/.test(code)) return "This email already signed in another way. Use the email link instead.";
  const msg = e instanceof Error ? e.message : "";
  return msg && !msg.startsWith("Firebase:") ? msg : "Google sign-in didn't work. Try again or use an email link.";
}

/** Google "G" mark (brand colours), decorative. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
