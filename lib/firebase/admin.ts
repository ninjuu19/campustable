import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Firebase Admin (server only): Firestore + Auth with the service account, bypassing
 * security rules. Never imported by client components.
 *
 * Credentials, first found wins:
 *  1. FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY env vars (Vercel)
 *  2. FIREBASE_SERVICE_ACCOUNT env var holding the whole JSON, or service-account.json in
 *     the project folder (the file Firebase downloads; gitignored)
 *  3. the local emulators (FIRESTORE_EMULATOR_HOST) with just a project id
 */
type ServiceAccount = { project_id: string; client_email: string; private_key: string };

let fileAccount: ServiceAccount | null | undefined;
function serviceAccountFile(): ServiceAccount | null {
  if (fileAccount !== undefined) return fileAccount;
  // Vercel: the whole service-account JSON in one env var
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    try {
      fileAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT) as ServiceAccount;
      return fileAccount;
    } catch {
      /* fall through */
    }
  }
  const path = process.env.FIREBASE_SERVICE_ACCOUNT_FILE ?? join(process.cwd(), "service-account.json");
  try {
    // turbopackIgnore: a runtime-only local file; without it the whole project
    // (public/ photos included) is traced into every server function.
    fileAccount = existsSync(/*turbopackIgnore: true*/ path) ? (JSON.parse(readFileSync(/*turbopackIgnore: true*/ path, "utf8")) as ServiceAccount) : null;
  } catch {
    fileAccount = null;
  }
  return fileAccount;
}

export function projectId(): string {
  return process.env.FIREBASE_PROJECT_ID || serviceAccountFile()?.project_id || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "swiggy-campus-table";
}

export function usingEmulator(): boolean {
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST);
}

export function hasFirebaseAdmin(): boolean {
  if (!projectId()) return false;
  if (usingEmulator()) return true;
  return Boolean((process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) || serviceAccountFile());
}

function app(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  if (usingEmulator()) return initializeApp({ projectId: projectId() });
  if (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    return initializeApp({
      credential: cert({
        projectId: projectId(),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        // Vercel/.env store the key with literal "\n"
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      }),
    });
  }
  const sa = serviceAccountFile()!;
  return initializeApp({ credential: cert({ projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key }) });
}

let firestore: Firestore | null = null;

export function adminDb(): Firestore {
  if (firestore) return firestore;
  firestore = getFirestore(app());
  firestore.settings({ ignoreUndefinedProperties: true });
  return firestore;
}

/**
 * Auth is loaded only when someone actually signs in: firebase-admin/auth pulls in
 * jwks-rsa → jose (ESM-only), which some serverless runtimes refuse to require().
 * Keeping it lazy means the demo and Firestore paths never touch it.
 */
export async function adminAuth() {
  const { getAuth } = await import("firebase-admin/auth");
  return getAuth(app());
}

/** The server's private key (env or service-account file), used to derive other server-side keys. */
export function serverSecret(): string | null {
  return process.env.FIREBASE_PRIVATE_KEY || serviceAccountFile()?.private_key || null;
}
