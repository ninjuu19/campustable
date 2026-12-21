"use client";
import { Check } from "lucide-react";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Wordmark } from "@/components/app-shell";
import { Button, Card, cn, fieldClass } from "@/components/ui";
import { postJSON } from "@/hooks/use-live";

const QUICK = ["Veg", "Non-veg", "Jain", "Vegan"];

/** Public 10-second diet poll — no sign-in. */
export default function PollPage() {
  return (
    <Suspense fallback={null}>
      <Poll />
    </Suspense>
  );
}

function Poll() {
  const { token } = useParams<{ token: string }>();
  const [event, setEvent] = useState<{ name: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [diet, setDiet] = useState("");
  const [extra, setExtra] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");

  useEffect(() => {
    fetch(`/api/poll/${token}`)
      .then(async (r) => (r.ok ? setEvent(await r.json()) : setErr((await r.json()).error)))
      .catch(() => setErr("Couldn't load the poll"));
  }, [token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    setErr(null);
    try {
      await postJSON(`/api/poll/${token}`, { name, answer: [diet, extra].filter(Boolean).join(", ") });
      setState("done");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Couldn't send");
      setState("idle");
    }
  };

  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-4 py-8">
      <Wordmark />
      <Card className="p-6">
        {state === "done" ? (
          <div className="grid place-items-center gap-2 py-6 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-green-50 text-ok">
              <Check className="size-7" aria-hidden />
            </span>
            <p className="font-display text-xl font-bold">Thanks, {name.split(" ")[0]}!</p>
            <p className="text-sm text-ink-3">Your food will be planned for you.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <h1 className="brush text-2xl">{event ? event.name : <span aria-label="Loading event" className="skeleton inline-block h-7 w-48 align-middle" />}</h1>
              <p className="mt-1 text-sm text-ink-3">Diet poll · takes 10 seconds</p>
            </div>
            <label className="block">
              <span className="text-sm font-medium">Your name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} className={fieldClass} />
            </label>
            <fieldset>
              <legend className="text-sm font-medium">What do you eat?</legend>
              <div className="mt-1 grid grid-cols-4 gap-2">
                {QUICK.map((q) => (
                  <button
                    type="button"
                    key={q}
                    onClick={() => setDiet(q)}
                    aria-pressed={diet === q}
                    className={cn("h-11 rounded-full border text-sm font-semibold transition-colors", diet === q ? "border-ink bg-ink text-white" : "border-line hover:border-ink")}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="block">
              <span className="text-sm font-medium">Allergies or anything else? (optional)</span>
              <input value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={300} placeholder="e.g. allergic to peanuts, I eat eggs" className={fieldClass} />
            </label>
            {err && <p className="text-sm text-danger" role="alert">{err}</p>}
            <Button type="submit" className="w-full" disabled={state === "sending" || !event || (!diet && !extra)}>
              {state === "sending" ? "Sending…" : "Send"}
            </Button>
          </form>
        )}
      </Card>
    </main>
  );
}
