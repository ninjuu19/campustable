import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ButtonHTMLAttributes, HTMLAttributes } from "react";

/**
 * shadcn/ui-pattern primitives (cva + cn), written by hand because the shadcn registry
 * isn't reachable from the build machine. `npx shadcn add …` works alongside these.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-[background,transform,box-shadow] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 select-none",
  {
    variants: {
      variant: {
        primary: "bg-ink text-white hover:bg-black",
        dark: "bg-ink text-white hover:bg-black",
        brand: "bg-brand-500 text-ink hover:bg-brand-600",
        outline: "border border-line bg-card text-ink hover:bg-paper",
        ghost: "text-ink-2 hover:bg-paper",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-11 px-4 text-[15px]",
        lg: "h-14 px-6 text-base w-full",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export function Button({ className, variant, size, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-[var(--radius-card)] border border-line bg-card shadow-[var(--shadow-card)]", className)} {...props} />;
}

/** Text input / textarea / time field, matching the landing page's search field. */
export const fieldClass =
  "mt-1 h-11 w-full rounded-lg border border-line bg-card px-3 text-[15px] transition-colors placeholder:text-ink-3/80 hover:border-ink-3/60 focus-visible:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 disabled:bg-paper disabled:text-ink-3";

/**
 * Segmented choice in the landing header's style: a paper pill, the chosen option lifted
 * onto a white chip. `kind` sets the ARIA pattern (radio group for form choices, tabs
 * for step navigation).
 */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  kind = "radio",
  className,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  label: string;
  kind?: "radio" | "tab";
  className?: string;
}) {
  return (
    <div
      role={kind === "radio" ? "radiogroup" : "tablist"}
      aria-label={label}
      className={cn("grid gap-1 rounded-full bg-paper p-1", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map(([v, text]) => {
        const on = v === value;
        return (
          <button
            key={v}
            type="button"
            role={kind}
            {...(kind === "radio" ? { "aria-checked": on } : { "aria-selected": on })}
            onClick={() => onChange(v)}
            className={cn(
              "h-9 truncate rounded-full px-3 text-sm font-semibold transition-[background,color,box-shadow] duration-150",
              on ? "bg-card text-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)]" : "text-ink-2 hover:text-ink",
            )}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

const badgeVariants = cva("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", {
  variants: {
    tone: {
      brand: "bg-brand-50 text-brand-700",
      ink: "bg-ink text-white",
      muted: "bg-paper text-ink-3 border border-line",
      ok: "bg-green-50 text-ok",
      warn: "bg-amber-50 text-warn",
      danger: "bg-red-50 text-danger",
    },
  },
  defaultVariants: { tone: "muted" },
});

export function Badge({ className, tone, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/** Indian food-label style veg / non-veg mark. */
export function DietDot({ veg, className }: { veg: boolean; className?: string }) {
  return (
    <span
      role="img"
      aria-label={veg ? "Veg" : "Non-veg"}
      className={cn("inline-grid size-4 shrink-0 place-items-center rounded-[3px] border-[1.5px]", veg ? "border-veg" : "border-nonveg", className)}
    >
      <span className={cn("size-2 rounded-full", veg ? "bg-veg" : "bg-nonveg")} />
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton", className)} />;
}
