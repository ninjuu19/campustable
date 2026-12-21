import { CupSoda, Egg, UtensilsCrossed } from "lucide-react";
import Image from "next/image";
import { cn } from "./ui";

export const FOOD = {
  biryani: "Chicken biryani in a clay handi with raita",
  burger: "Double cheeseburger",
  dessert: "Chocolate lava cake with ice cream",
  fries: "Parmesan fries with dip",
  "iced-coffee": "Iced caramel coffee",
  "paneer-tikka": "Paneer tikka skewers with green chutney",
  pasta: "Creamy chicken pasta",
  pizza: "Margherita pizza",
  ramen: "Bowl of ramen with egg",
  "salad-bowl": "Chicken salad bowl",
  sandwich: "Grilled club sandwich",
  sushi: "Sushi platter",
  tacos: "Steak tacos with lime",
  "aloo-gobi": "Aloo gobi",
  "aloo-paratha": "Aloo paratha with curd and dal",
  "chole-bhature": "Chole bhature",
  "dal-chawal": "Dal chawal with sabzi",
  "idli-sambar": "Idli sambar with chai",
  "kadhi-chawal": "Kadhi chawal",
  khichdi: "Khichdi with papad",
  "masala-chai": "Masala chai",
  "matar-paneer": "Matar paneer",
  "mess-thali": "Steel mess thali",
  poha: "Poha with jalebi",
  "puri-sabzi": "Puri with sabzi",
  "rajma-chawal": "Rajma chawal",
  samosa: "Samosa with chutney",
  "veg-pulao": "Veg pulao with boondi raita",
} as const;
export type Dish = keyof typeof FOOD;

/** A food photo on a rounded card. Decorative unless `alt` is wanted (most sit beside text that already says what it is). */
export function FoodPhoto({ dish, className, sizes = "(min-width: 768px) 260px, 45vw", priority, describe }: { dish: Dish; className?: string; sizes?: string; priority?: boolean; describe?: boolean }) {
  return (
    <div className={cn("relative overflow-hidden rounded-[1.75rem] bg-[#d9d6d0] shadow-[0_18px_40px_-18px_rgb(0_0_0/0.45)]", className)}>
      <Image src={`/food/${dish}.webp`} alt={describe ? FOOD[dish] : ""} fill sizes={sizes} priority={priority} className="object-cover" />
    </div>
  );
}

/** Best photo for a dish name, if we have one. Order matters: specific words first. */
const MATCH: [RegExp, Dish][] = [
  [/paneer tikka|tikka/i, "paneer-tikka"],
  [/paneer|chaap/i, "matar-paneer"],
  [/poha|upma/i, "poha"],
  [/paratha/i, "aloo-paratha"],
  [/idli|dosa|sambar/i, "idli-sambar"],
  [/chai|tea/i, "masala-chai"],
  [/samosa|kachori|pakora/i, "samosa"],
  [/chole|bhature|chana/i, "chole-bhature"],
  [/puri|poori/i, "puri-sabzi"],
  [/rajma/i, "rajma-chawal"],
  [/kadhi/i, "kadhi-chawal"],
  [/khichdi/i, "khichdi"],
  [/biryani/i, "biryani"],
  [/pulao|raita/i, "veg-pulao"],
  [/thali/i, "mess-thali"],
  [/dal|lentil/i, "dal-chawal"],
  [/aloo|gobi|sabzi|bhaji/i, "aloo-gobi"],
  [/cold coffee|coffee/i, "iced-coffee"],
  [/salad|sprouts|bowl|chaat/i, "salad-bowl"],
  [/sandwich/i, "sandwich"],
  [/noodle|manchurian|hakka/i, "ramen"],
];
export function dishFor(name: string): Dish | null {
  for (const [re, d] of MATCH) if (re.test(name)) return d;
  return null;
}

/** Icon for a dish we have no photo of, so lists keep one thumbnail per row. */
function DishIcon({ name }: { name: string }) {
  const cls = "size-1/2 max-h-6 max-w-6";
  if (/shake|lassi|smoothie|juice|soda|milk|coffee|chai|tea|drink/i.test(name)) return <CupSoda className={cls} strokeWidth={1.75} />;
  if (/egg|omelette|anda/i.test(name)) return <Egg className={cls} strokeWidth={1.75} />;
  return <UtensilsCrossed className={cls} strokeWidth={1.75} />;
}

/** Small square photo next to a dish name; a tile with a fitting icon when no photo fits. */
export function DishThumb({ name, className }: { name: string; className?: string }) {
  const d = dishFor(name);
  if (!d) {
    return (
      <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-xl bg-stone text-ink/45", className ?? "size-14")}>
        <DishIcon name={name} />
      </span>
    );
  }
  return (
    <span className={cn("relative block shrink-0 overflow-hidden rounded-xl bg-[#d9d6d0]", className ?? "size-14")}>
      <Image src={`/food/${d}.webp`} alt="" fill sizes="64px" className="object-cover" />
    </span>
  );
}
