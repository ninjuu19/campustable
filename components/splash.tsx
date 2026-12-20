/** Rough brush-stroke shapes in the accent colour, like paint dabs on a poster. Decorative only. */
type Kind = "asterisk" | "hash" | "swirl";

export function Splash({ kind, className }: { kind: Kind; className?: string }) {
  const id = `rough-${kind}`;
  return (
    <svg viewBox="0 0 120 120" aria-hidden className={className} fill="none" stroke="var(--color-brand-500)" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed={kind.length} />
          <feDisplacementMap in="SourceGraphic" scale="7" />
        </filter>
      </defs>
      <g filter={`url(#${id})`}>
        {kind === "asterisk" && (
          <g strokeWidth="17">
            <path d="M60 14 L58 106" />
            <path d="M20 36 L100 82" />
            <path d="M98 34 L22 84" />
          </g>
        )}
        {kind === "hash" && (
          <g strokeWidth="15">
            <path d="M44 12 L34 108" />
            <path d="M84 14 L74 106" />
            <path d="M14 42 L108 38" />
            <path d="M12 80 L104 76" />
          </g>
        )}
        {kind === "swirl" && <path strokeWidth="16" d="M30 100 C 4 60, 30 14, 66 16 C 100 18, 108 58, 82 70 C 60 80, 48 54, 66 46" />}
      </g>
    </svg>
  );
}
