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

const badgeVariants = cva("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", {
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
