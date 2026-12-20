import "server-only";
import { unstable_rethrow } from "next/navigation";
import { connection, NextResponse } from "next/server";
import { ZodError } from "zod";
import { HttpError } from "@/lib/state";
import { SwiggyError } from "@/lib/swiggy/errors";

/** Uniform JSON errors for route handlers. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<unknown>) {
  return async (...args: A) => {
    try {
      await connection(); // every API call is per-request; never prerendered
      const data = await fn(...args);
      return data instanceof Response ? data : NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      unstable_rethrow(e); // let Next.js internal signals through
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) return NextResponse.json({ error: "Invalid input", issues: e.issues }, { status: 400 });
      if (e instanceof SwiggyError) return NextResponse.json({ error: e.message, kind: e.kind }, { status: 502 });
      console.error(e);
      return NextResponse.json({ error: e instanceof Error ? e.message : "Something went wrong" }, { status: 500 });
    }
  };
}
