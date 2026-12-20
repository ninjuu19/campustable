/**
 * Public web config (safe to ship: Firebase web config is not a secret; security rules
 * protect the data). Env vars override the swiggy-campus-table project defaults.
 */
export const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyD5LGpW18dnBVxc5-YrMo9RTi0h41cx61g",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "swiggy-campus-table.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "swiggy-campus-table",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:421404132023:web:be96e6d945119fc44d4332",
};

export const useEmulators = process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "1";

export function firebaseConfigured(): boolean {
  return Boolean(config.apiKey && config.projectId);
}

/** Document the server bumps after every change; screens listen and refetch. */
export const LIVE_DOC = ["live", "ping"] as const;
