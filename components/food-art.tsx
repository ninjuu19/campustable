/**
 * Original flat food illustrations (code-native SVG, our own art): steel thali, cutting
 * chai, samosas, biryani handi and small garnish pieces. Used as decoration only, so
 * every piece is aria-hidden; size and position come from the className.
 */
type P = { className?: string };

const C = {
  steel: "#cfd5dc",
  steelDark: "#a9b2bd",
  steelLight: "#e9ecef",
  dal: "#f2b233",
  palak: "#2f8f4e",
  rajma: "#8a3b1f",
  rajmaBean: "#5e2412",
  raita: "#fffaf0",
  roti: "#f1d39b",
  rotiSpot: "#c98b3e",
  rice: "#ffffff",
  green: "#1f7a45",
  leaf: "#4caf50",
  lime: "#c6e46b",
  chai: "#b5652b",
  foam: "#e9c9a0",
  glass: "#fff8ee",
  samosa: "#e8a838",
  samosaDark: "#c97f1d",
  plate: "#fff7e6",
  plateRim: "#f0dcb5",
  pot: "#3b2a24",
  copper: "#c56a2d",
  saffron: "#f6c453",
  saffronDeep: "#e5732b",
  cream: "#fff4dc",
  chilli: "#d9381e",
};

export function Thali({ className }: P) {
  return (
    <svg viewBox="0 0 240 240" className={className} aria-hidden>
      <circle cx="120" cy="124" r="114" fill="#000" opacity=".12" />
      <circle cx="120" cy="118" r="114" fill={C.steelDark} />
      <circle cx="120" cy="114" r="110" fill={C.steel} />
      <circle cx="120" cy="114" r="96" fill={C.steelLight} />
      {/* katoris */}
      {[
        [78, 70, C.dal],
        [160, 66, C.palak],
        [176, 146, C.raita],
        [66, 152, C.rajma],
      ].map(([x, y, f], i) => (
        <g key={i}>
          <circle cx={x as number} cy={(y as number) + 3} r="29" fill="#000" opacity=".1" />
          <circle cx={x as number} cy={y as number} r="29" fill={C.steelDark} />
          <circle cx={x as number} cy={y as number} r="23" fill={f as string} />
        </g>
      ))}
      {/* rajma beans, raita cumin, dal tadka */}
      <ellipse cx="60" cy="148" rx="5" ry="3" fill={C.rajmaBean} transform="rotate(-20 60 148)" />
      <ellipse cx="72" cy="158" rx="5" ry="3" fill={C.rajmaBean} transform="rotate(25 72 158)" />
      <ellipse cx="70" cy="145" rx="4" ry="2.5" fill={C.rajmaBean} />
      <circle cx="170" cy="142" r="2" fill="#8d6e4a" />
      <circle cx="181" cy="150" r="2" fill="#8d6e4a" />
      <circle cx="176" cy="139" r="1.6" fill={C.leaf} />
      <circle cx="72" cy="66" r="2.4" fill={C.chilli} />
      <circle cx="84" cy="74" r="2" fill={C.green} />
      {/* rice mound */}
      <path d="M95 128c4-16 18-24 30-20 10-6 26 0 28 14 8 4 8 16-2 20H100c-10-2-12-10-5-14z" fill={C.rice} />
      <path d="M112 118h6M128 114h5M138 124h6M118 130h5" stroke="#e5e7eb" strokeWidth="2" strokeLinecap="round" />
      {/* rotis */}
      <circle cx="118" cy="176" r="27" fill={C.roti} />
      <circle cx="140" cy="182" r="24" fill="#e9c27d" />
      {[
        [110, 170],
        [124, 184],
        [134, 176],
        [146, 190],
        [113, 186],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.6" fill={C.rotiSpot} opacity=".75" />
      ))}
    </svg>
  );
}

export function ChaiGlass({ className, fill = C.chai, foam = C.foam }: P & { fill?: string; foam?: string }) {
  return (
    <svg viewBox="0 0 120 170" className={className} aria-hidden>
      <ellipse cx="60" cy="152" rx="50" ry="12" fill="#000" opacity=".12" />
      <ellipse cx="60" cy="146" rx="50" ry="12" fill={C.steelLight} />
      <path d="M26 30h68l-9 112H35z" fill={C.glass} opacity=".9" />
      <path d="M30 56h60l-7 86H37z" fill={fill} />
      <ellipse cx="60" cy="56" rx="30" ry="6" fill={foam} />
      {[40, 52, 64, 76].map((x) => (
        <path key={x} d={`M${x} 34l${(x - 58) / 12} 104`} stroke="#fff" strokeWidth="3" opacity=".45" />
      ))}
      <path d="M48 20c-6-8 6-10 0-18M64 20c-6-8 6-10 0-18" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".9" />
    </svg>
  );
}

export function SamosaPlate({ className }: P) {
  return (
    <svg viewBox="0 0 260 190" className={className} aria-hidden>
      <ellipse cx="130" cy="112" rx="124" ry="70" fill="#000" opacity=".12" />
      <ellipse cx="130" cy="104" rx="124" ry="70" fill={C.plateRim} />
      <ellipse cx="130" cy="100" rx="108" ry="58" fill={C.plate} />
      {[
        "M58 120l40-78 38 80z",
        "M110 128l44-84 42 86z",
        "M84 140l36-60 40 64z",
      ].map((d, i) => (
        <g key={i}>
          <path d={d} fill={i === 2 ? C.samosaDark : C.samosa} stroke={C.samosaDark} strokeWidth="4" strokeLinejoin="round" />
        </g>
      ))}
      {[
        [92, 96],
        [100, 110],
        [146, 92],
        [152, 110],
        [160, 100],
        [118, 118],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.6" fill="#8a5212" opacity=".7" />
      ))}
      <circle cx="212" cy="92" r="24" fill={C.steelDark} />
      <circle cx="212" cy="90" r="19" fill={C.palak} />
      <circle cx="206" cy="86" r="3" fill={C.lime} opacity=".8" />
    </svg>
  );
}

export function Handi({ className }: P) {
  return (
    <svg viewBox="0 0 240 230" className={className} aria-hidden>
      <ellipse cx="120" cy="212" rx="96" ry="14" fill="#000" opacity=".14" />
      <path d="M32 96h176c4 70-30 112-88 112S28 166 32 96z" fill={C.pot} />
      <path d="M38 124h164c-2 10-5 18-9 26H47c-4-8-7-16-9-26z" fill={C.copper} />
      <ellipse cx="120" cy="96" rx="96" ry="22" fill={C.copper} />
      <path d="M36 92c8-44 46-68 84-68s76 24 84 68z" fill={C.saffron} />
      <path d="M60 70c14 4 22 0 30-8M120 40c-4 12 2 22 14 26M160 64c-8 8-6 16 4 22M84 50c6 6 14 6 20 0" stroke={C.saffronDeep} strokeWidth="5" fill="none" strokeLinecap="round" />
      {[
        [70, 84],
        [96, 72],
        [146, 78],
        [176, 86],
        [110, 58],
        [132, 50],
      ].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y}h7`} stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      ))}
      {/* egg halves and mint */}
      <ellipse cx="96" cy="86" rx="16" ry="11" fill="#fff" />
      <circle cx="96" cy="86" r="6" fill={C.dal} />
      <ellipse cx="146" cy="60" rx="14" ry="10" fill="#fff" />
      <circle cx="146" cy="60" r="5.5" fill={C.dal} />
      <Leaf x={168} y={60} />
      <Leaf x={70} y={60} r={-30} />
    </svg>
  );
}

function Leaf({ x, y, r = 20 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <path d="M0 0c6-10 18-10 22 0-6 8-16 8-22 0z" fill={C.leaf} />
      <path d="M2 0h18" stroke={C.green} strokeWidth="1.5" />
    </g>
  );
}

export function Chilli({ className }: P) {
  return (
    <svg viewBox="0 0 80 40" className={className} aria-hidden>
      <path d="M8 22c18 10 44 10 60-6 4-4 2-8-3-6-14 8-34 10-54 4-5-1-7 5-3 8z" fill={C.green} />
      <path d="M66 12c3-6 7-8 11-8" stroke="#145c33" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Coriander({ className }: P) {
  return (
    <svg viewBox="0 0 60 60" className={className} aria-hidden>
      <path d="M30 56V30" stroke={C.green} strokeWidth="3" strokeLinecap="round" />
      <path d="M30 32c-12 2-20-8-14-18 6 2 10 6 14 18zM30 32c12 2 20-8 14-18-6 2-10 6-14 18zM30 30c-6-10-4-22 0-26 4 4 6 16 0 26z" fill={C.leaf} />
    </svg>
  );
}

export function LimeSlice({ className }: P) {
  return (
    <svg viewBox="0 0 60 60" className={className} aria-hidden>
      <circle cx="30" cy="30" r="28" fill={C.green} />
      <circle cx="30" cy="30" r="23" fill={C.lime} />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path key={a} d="M30 30V9" stroke="#f4ffd6" strokeWidth="2.5" transform={`rotate(${a} 30 30)`} />
      ))}
    </svg>
  );
}

export function Sparkle({ className }: P) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden>
      <path d="M10 0l2.2 7.8L20 10l-7.8 2.2L10 20l-2.2-7.8L0 10l7.8-2.2z" fill="#fff" />
    </svg>
  );
}

/* ---- small cover art for kitchen cards ---- */

export function EggPlate({ className }: P) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <ellipse cx="80" cy="66" rx="70" ry="44" fill={C.plateRim} />
      <ellipse cx="80" cy="62" rx="60" ry="36" fill={C.plate} />
      <path d="M44 62c0-18 14-26 26-22 10-10 30-4 30 10 14 2 16 20 0 24-8 8-26 8-34 2-14 2-22-6-22-14z" fill="#fff" />
      <circle cx="74" cy="58" r="12" fill={C.dal} />
      <circle cx="70" cy="54" r="3" fill="#fff" opacity=".7" />
      <circle cx="104" cy="70" r="2" fill={C.chilli} />
      <circle cx="56" cy="70" r="2" fill={C.leaf} />
    </svg>
  );
}

export function PohaPlate({ className }: P) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <ellipse cx="80" cy="66" rx="70" ry="44" fill={C.steelDark} />
      <ellipse cx="80" cy="62" rx="60" ry="36" fill={C.steelLight} />
      <ellipse cx="80" cy="60" rx="44" ry="24" fill={C.dal} />
      {[
        [62, 54],
        [80, 50],
        [96, 58],
        [72, 66],
        [92, 68],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3" fill={i % 2 ? C.leaf : "#9b5d2e"} />
      ))}
      <path d="M100 46l10-6" stroke={C.green} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function SaladBowl({ className }: P) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <path d="M22 54h116c0 34-26 54-58 54S22 88 22 54z" fill="#fff" />
      <path d="M22 54h116c-1 6-3 12-6 17H28c-3-5-5-11-6-17z" fill={C.palak} />
      <path d="M30 54c4-20 22-30 40-24 12-12 34-8 40 6 14 0 22 10 20 18z" fill={C.leaf} />
      <circle cx="62" cy="44" r="8" fill={C.chilli} />
      <circle cx="98" cy="42" r="7" fill={C.chilli} />
      <circle cx="80" cy="36" r="6" fill={C.dal} />
    </svg>
  );
}

export function NoodleBox({ className }: P) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <path d="M46 40h68l-8 68H54z" fill="#fff" />
      <path d="M46 40l14-14h40l14 14z" fill="#f1f1f1" />
      <path d="M60 30c6 16-6 22 4 34M78 26c4 16-6 24 2 38M96 30c-4 14 6 22-2 34" stroke={C.saffron} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M106 18l-22 34M116 22l-24 32" stroke="#8b5a2b" strokeWidth="4" strokeLinecap="round" />
      <path d="M60 70h40" stroke={C.chilli} strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export { C as ART_COLORS };

/* ---- hero dishes: richer, with shine and steam ---- */

/** Rising steam wisps (animated in CSS via .steam; still under reduced motion). */
export function Steam({ className }: P) {
  return (
    <svg viewBox="0 0 80 70" className={className} aria-hidden>
      {[14, 38, 60].map((x, i) => (
        <path key={x} className="steam" style={{ animationDelay: `${i * 0.7}s` }} d={`M${x} 66c-10-12 10-18 0-30s10-18 0-30`} stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".75" />
      ))}
    </svg>
  );
}

/** Soft orange glow to sit under a dish on dark backgrounds. */
export function Glow({ className }: P) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden>
      <defs>
        <radialGradient id="dishGlow">
          <stop offset="0" stopColor="#fc8019" stopOpacity=".55" />
          <stop offset=".6" stopColor="#fc8019" stopOpacity=".12" />
          <stop offset="1" stopColor="#fc8019" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="100" fill="url(#dishGlow)" />
    </svg>
  );
}

export function PaneerTikkaPlate({ className }: P) {
  const cubes: [number, number, string][] = [
    [62, 96, "#f3c26b"],
    [92, 90, "#e98a3a"],
    [122, 84, "#f3c26b"],
    [152, 78, "#e98a3a"],
    [182, 72, "#f3c26b"],
  ];
  return (
    <svg viewBox="0 0 260 200" className={className} aria-hidden>
      <ellipse cx="130" cy="116" rx="124" ry="74" fill="#000" opacity=".22" />
      <ellipse cx="130" cy="106" rx="124" ry="74" fill="#2f2f33" />
      <ellipse cx="130" cy="102" rx="110" ry="62" fill="#3c3c42" />
      {/* onion rings, lemon, mint chutney */}
      <ellipse cx="70" cy="132" rx="22" ry="9" fill="none" stroke="#f3d2e3" strokeWidth="4" />
      <ellipse cx="92" cy="140" rx="18" ry="7" fill="none" stroke="#e7a9c9" strokeWidth="4" />
      <circle cx="196" cy="132" r="16" fill={C.lime} />
      <path d="M196 116v32M180 132h32" stroke="#f4ffd6" strokeWidth="2.5" />
      <circle cx="160" cy="142" r="14" fill={C.palak} />
      {/* skewer */}
      <path d="M30 104L232 62" stroke="#c8a06a" strokeWidth="4" strokeLinecap="round" />
      {cubes.map(([x, y, f], i) => (
        <g key={i} transform={`rotate(-12 ${x} ${y})`}>
          <rect x={x - 14} y={y - 13} width="28" height="26" rx="6" fill={f} />
          <path d={`M${x - 14} ${y - 4}h28M${x - 6} ${y - 13}v26`} stroke="#3b1d0e" strokeWidth="3" opacity=".55" />
          <rect x={x - 10} y={y - 10} width="9" height="5" rx="2" fill="#fff" opacity=".35" />
        </g>
      ))}
      {/* charred peppers and onion between cubes */}
      <path d="M76 92l8-3 2 8-8 3z M136 80l8-3 2 8-8 3z" fill="#2f8f4e" />
      <path d="M106 86l8-3 2 8-8 3z M166 74l8-3 2 8-8 3z" fill="#d9381e" />
      {[50, 110, 140, 200].map((x, i) => (
        <circle key={x} cx={x} cy={i % 2 ? 66 : 112} r="2" fill={C.leaf} />
      ))}
    </svg>
  );
}

export function MasalaDosa({ className }: P) {
  return (
    <svg viewBox="0 0 300 170" className={className} aria-hidden>
      <ellipse cx="150" cy="106" rx="146" ry="56" fill="#000" opacity=".2" />
      <ellipse cx="150" cy="98" rx="146" ry="56" fill={C.steelDark} />
      <ellipse cx="150" cy="94" rx="132" ry="46" fill={C.steelLight} />
      {/* rolled dosa cone, golden with crisp lines */}
      <path d="M36 92c40-40 180-58 236-18-50 30-190 44-236 18z" fill="#e39a3c" />
      <path d="M36 92c46-20 170-40 236-18" stroke="#b86b1e" strokeWidth="3" fill="none" />
      {[70, 110, 150, 190, 230].map((x) => (
        <path key={x} d={`M${x} ${86 - (x - 70) / 10}l18 6`} stroke="#c27622" strokeWidth="2.5" opacity=".7" />
      ))}
      <path d="M60 80c40-18 120-30 170-20" stroke="#fff" strokeWidth="4" opacity=".25" strokeLinecap="round" />
      {/* sambar + coconut chutney */}
      <circle cx="244" cy="118" r="18" fill={C.steelDark} />
      <circle cx="244" cy="116" r="14" fill="#c4581f" />
      <circle cx="210" cy="126" r="15" fill={C.steelDark} />
      <circle cx="210" cy="124" r="11" fill="#f6f2e4" />
      <circle cx="207" cy="121" r="1.6" fill={C.leaf} />
      <circle cx="241" cy="113" r="1.8" fill={C.leaf} />
    </svg>
  );
}

export function ButterChickenBowl({ className }: P) {
  return (
    <svg viewBox="0 0 220 180" className={className} aria-hidden>
      <ellipse cx="110" cy="160" rx="92" ry="14" fill="#000" opacity=".22" />
      <path d="M14 84h192c0 46-40 78-96 78S14 130 14 84z" fill="#1f1f22" />
      <path d="M20 96h180c-3 9-7 17-12 24H32c-5-7-9-15-12-24z" fill="#c56a2d" opacity=".85" />
      <ellipse cx="110" cy="84" rx="96" ry="26" fill="#2b2b30" />
      <ellipse cx="110" cy="84" rx="86" ry="20" fill="#d9541f" />
      {/* creamy swirl and chicken pieces */}
      <path d="M48 84c20-12 44 10 64-2s40-10 56 2" stroke="#fde7c9" strokeWidth="6" fill="none" strokeLinecap="round" />
      {[
        [70, 80],
        [102, 88],
        [134, 78],
        [154, 88],
      ].map(([x, y], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y} rx="12" ry="7" fill="#a8401a" />
          <ellipse cx={x - 3} cy={y - 2} rx="4" ry="2" fill="#fff" opacity=".35" />
        </g>
      ))}
      <Leaf x={86} y={72} r={-20} />
      <Leaf x={124} y={70} r={15} />
      <ellipse cx="84" cy="76" rx="30" ry="5" fill="#fff" opacity=".12" />
    </svg>
  );
}
