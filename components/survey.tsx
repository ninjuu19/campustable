import { cn } from "./ui";

/**
 * Results of our anonymous student survey ("Campus food habits", Google Form).
 * 13 responses as of 21 Dec 2026: 3 live in a college hostel, 6 in a PG or shared flat, 4 at home.
 * Small sample: always show it as 13 people, never as a percentage of "students".
 */
export const SURVEY_N = 13;
export const SURVEY_NOTE = "Anonymous survey of 13 students, December 2026: 3 in hostels, 6 in PGs or shared flats, 4 day scholars. A small first sample.";

export type Finding = { count: number; text: string; detail: string };

export const FINDINGS: Finding[] = [
  { count: 11, text: "would pay ₹30–70 to add an extra to a mess meal", detail: "5 most days, 6 sometimes. Paneer or soya was the top pick." },
  { count: 12, text: "would pre-order by afternoon for a fixed dinner drop with no delivery fee", detail: "7 said definitely, 5 said it depends on the price and food." },
  { count: 12, text: "rated their mess or canteen 3 out of 5 or lower", detail: "Nobody gave it a 5. Low protein or small portions was the top complaint (6 people)." },
  { count: 12, text: "order food online at least once a week", detail: "Delivery fees and slow, cold food were the top annoyances (5 people each)." },
];

/** One dot per person who answered; filled dots are the people the finding is about. */
export function PeopleDots({ count, total = SURVEY_N, tone = "dark" }: { count: number; total?: number; tone?: "dark" | "light" }) {
  return (
    <span role="img" aria-label={`${count} of ${total} people`} className="flex flex-wrap gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            "size-3 rounded-full",
            i < count ? "bg-brand-500" : tone === "dark" ? "bg-ink/15" : "bg-cream/20",
          )}
        />
      ))}
    </span>
  );
}

export function FindingRow({ f, tone = "dark" }: { f: Finding; tone?: "dark" | "light" }) {
  return (
    <li className={cn("grid gap-3 border-t py-5 md:grid-cols-[9rem_1fr] md:gap-8", tone === "dark" ? "border-ink/15" : "border-cream/15")}>
      <div>
        <p className="font-display text-3xl tabular-nums">
          {f.count} <span className={cn("text-base font-medium", tone === "dark" ? "text-ink-3" : "text-cream/60")}>of {SURVEY_N}</span>
        </p>
        <div className="mt-2">
          <PeopleDots count={f.count} tone={tone} />
        </div>
      </div>
      <div>
        <p className="text-lg font-semibold">{f.text}</p>
        <p className={cn("mt-1 text-[15px]", tone === "dark" ? "text-ink-2" : "text-cream/75")}>{f.detail}</p>
      </div>
    </li>
  );
}
