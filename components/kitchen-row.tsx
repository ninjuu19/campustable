"use client";
import { ArrowLeft, ArrowRight, Clock3 } from "lucide-react";
import { useRef } from "react";
import { DietDot } from "./ui";

export type KitchenCard = { id: string; name: string; cuisines: string[]; open: boolean; mins: number; minOrder: number; veg: boolean; nonveg: boolean };

export function KitchenRow({ kitchens }: { kitchens: KitchenCard[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const scroll = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <section aria-labelledby="kitchens-title" className="mx-auto max-w-7xl px-4 pb-14 pt-4 text-ink">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id="kitchens-title" className="brush text-3xl md:text-4xl">
            Kitchens cooking for campus
          </h2>
          <p className="mt-2 text-ink/75">Restaurants that deliver to the hostel mess door and the lab block gate, batched into one drop.</p>
        </div>
        <div className="hidden shrink-0 gap-2 md:flex">
          <button onClick={() => scroll(-1)} aria-label="Previous kitchens" className="grid size-11 place-items-center rounded-full bg-white text-ink hover:bg-brand-500 hover:text-ink">
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <button onClick={() => scroll(1)} aria-label="More kitchens" className="grid size-11 place-items-center rounded-full bg-white text-ink hover:bg-brand-500 hover:text-ink">
            <ArrowRight className="size-5" aria-hidden />
          </button>
        </div>
      </div>

      <ul ref={ref} className="-mx-4 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-4 [scrollbar-width:none]">
        {kitchens.map((k) => {
          return (
            <li key={k.id} className="group w-[72%] shrink-0 snap-start sm:w-[44%] md:w-[30%] lg:w-[23%]">
              <div className={k.open ? "" : "opacity-60"}>
                <div className="relative grid aspect-[16/10] place-items-center overflow-hidden rounded-2xl border border-ink/10 bg-white px-4 text-center">
                  <span className="font-display text-3xl leading-tight text-brand-700 transition-transform duration-300 group-hover:scale-105">{k.cuisines[0] ?? k.name}</span>
                  {!k.open && <span className="absolute left-3 top-3 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white">Closed now</span>}
                </div>
                <div className="mt-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-[17px] text-ink">{k.name}</p>
                    <p className="truncate text-sm text-ink/65">{k.cuisines.join(" · ")}</p>
                  </div>
                  <span className="flex shrink-0 gap-1 pt-1">
                    {k.veg && <DietDot veg />}
                    {k.nonveg && <DietDot veg={false} />}
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-ink/80">
                  <Clock3 className="size-3.5" aria-hidden /> {k.mins} min · Min order ₹{k.minOrder}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
