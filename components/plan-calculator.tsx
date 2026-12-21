"use client";
import { useId, useState } from "react";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/**
 * Revenue for one hostel, worked from the demo evening. Fee and commission are sliders because
 * neither is decided: the output is an illustration, never a forecast.
 */
export function PlanCalculator({ addOns, avgValue }: { addOns: number; avgValue: number }) {
  const [count, setCount] = useState(addOns);
  const [fee, setFee] = useState(5);
  const [commission, setCommission] = useState(10);
  const food = count * avgValue;
  const fromFees = count * fee;
  const fromCommission = (food * commission) / 100;
  const evening = fromFees + fromCommission;

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_minmax(0,24rem)] md:gap-16">
      <div className="space-y-8">
        <Slider label="Add-ons an evening" value={count} min={10} max={200} step={1} onChange={setCount} show={`${count}`} hint={`The demo evening has ${addOns}.`} />
        <Slider label="Fee per add-on" value={fee} min={0} max={10} step={1} onChange={setFee} show={inr(fee)} hint="Not decided. Kept below a solo delivery fee." />
        <Slider label="Swiggy partner commission" value={commission} min={0} max={20} step={1} onChange={setCommission} show={`${commission}%`} hint="Not agreed with Swiggy." />
      </div>
      <dl className="self-start rounded-2xl bg-ink p-6 text-cream md:p-8">
        <Row term="Food ordered" value={inr(food)} note={`${count} × ${inr(avgValue)} average add-on`} />
        <Row term="From add-on fees" value={inr(fromFees)} />
        <Row term="From commission" value={inr(fromCommission)} />
        <div className="mt-4 border-t border-cream/20 pt-4">
          <dt className="text-sm text-cream/70">One hostel, one evening</dt>
          <dd className="font-display text-4xl tabular-nums text-brand-500">{inr(evening)}</dd>
          <dd className="mt-1 text-sm text-cream/70">{inr(evening * 30)} over 30 evenings</dd>
        </div>
      </dl>
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange, show, hint }: { label: string; value: number; min: number; max: number; step: number; onChange: (n: number) => void; show: string; hint: string }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="font-display text-lg">
          {label}
        </label>
        <output htmlFor={id} className="font-display text-2xl tabular-nums">
          {show}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 h-2 w-full cursor-pointer accent-brand-600"
      />
      <p className="mt-1 text-sm text-ink-3">{hint}</p>
    </div>
  );
}

function Row({ term, value, note }: { term: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-cream/80">
        {term}
        {note && <span className="block text-xs text-cream/55">{note}</span>}
      </dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
