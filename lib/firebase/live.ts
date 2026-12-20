"use client";
import { getApp, getApps, initializeApp } from "firebase/app";
import { connectFirestoreEmulator, doc, getFirestore, onSnapshot, type Firestore } from "firebase/firestore";
import { config, firebaseConfigured, LIVE_DOC, useEmulators } from "./client-config";

/**
 * Listener on the server's "live/ping" doc (security rules allow reading only that doc).
 * Kept apart from the Auth client and imported on demand, so pages ship without
 * Firebase until the first data has rendered.
 */
let db: Firestore | null = null;

export function subscribeLive(onChange: () => void): () => void {
  if (!firebaseConfigured()) return () => undefined;
  if (!db) {
    const app = getApps().length ? getApp() : initializeApp(config);
    db = getFirestore(app);
    if (useEmulators) connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  let skipFirst = true;
  return onSnapshot(
    doc(db, ...LIVE_DOC),
    () => {
      if (skipFirst) skipFirst = false;
      else onChange();
    },
    () => undefined, // listener errors fall back to polling
  );
}
