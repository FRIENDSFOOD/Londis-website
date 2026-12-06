/**
 * Original illustrations for the NRP Agro Chemicals site (northern Sri Lankan paddy country:
 * palmyrah palms, terraced paddy, water channels). Decorative only — every SVG is aria-hidden.
 */
import type { ReactElement } from "react";

const G = {
  d: "#0E2A19",
  p: "#15803D",
  leaf: "#5DBB4F",
  leaf2: "#8FD46A",
  gold: "#E8B10D",
  gold2: "#F6CF4A",
  cream: "#FFF6DE",
  soil: "#8A5A2B",
  soil2: "#B27A3E",
};

/** Palmyrah palm: straight trunk, round fan crown. */
function Palmyrah({ x, y, h, s = 1, fill }: { x: number; y: number; h: number; s?: number; fill: string }) {
  const fronds = Array.from({ length: 23 }, (_, i) => -222 + i * 12);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill}>
      <path d={`M-3 0 L-2 ${-h} L2 ${-h} L3 0Z`} />
      <g transform={`translate(0 ${-h})`}>
        {fronds.map((a) => (
          <path key={a} d="M0 0 L26 -3 L28 0 L26 3Z" transform={`rotate(${a})`} />
        ))}
        {fronds.map((a) => (
          <path key={`b${a}`} d="M0 0 L18 -2.5 L20 0 L18 2.5Z" transform={`rotate(${a + 6})`} opacity="0.85" />
        ))}
        <circle r="5" />
      </g>
    </g>
  );
}

/** Golden paddy stalk with a drooping grain head. */
function Stalk({ x, y, h, lean = 1 }: { x: number; y: number; h: number; lean?: number }) {
  const tx = 18 * lean;
  return (
    <g transform={`translate(${x} ${y})`} fill="none" strokeLinecap="round">
      <path d={`M0 0 C 0 ${-h * 0.5} ${tx * 0.4} ${-h * 0.85} ${tx} ${-h}`} stroke="#C9A227" strokeWidth="3" />
      <path d={`M0 0 C -6 ${-h * 0.4} -14 ${-h * 0.55} -22 ${-h * 0.6}`} stroke="#3E9A45" strokeWidth="3" />
      <path d={`M0 -4 C 6 ${-h * 0.35} 14 ${-h * 0.45} 20 ${-h * 0.5}`} stroke="#4FAE52" strokeWidth="3" />
      {Array.from({ length: 6 }, (_, i) => {
        const t = 0.55 + i * 0.08;
        const px = tx * t * t;
        const py = -h * (0.6 + i * 0.07);
        return <ellipse key={i} cx={px + 4 * lean} cy={py + 6} rx="3.2" ry="5.5" fill={G.gold2} transform={`rotate(${25 * lean} ${px + 4 * lean} ${py + 6})`} />;
      })}
    </g>
  );
}

const BLEND = {
  maskImage:
    "linear-gradient(to right, transparent 0%, transparent 3%, #000 28%, #000 84%, transparent 98%), linear-gradient(to bottom, transparent 0%, transparent 3%, #000 24%, #000 76%, transparent 97%)",
  WebkitMaskImage:
    "linear-gradient(to right, transparent 0%, transparent 3%, #000 28%, #000 84%, transparent 98%), linear-gradient(to bottom, transparent 0%, transparent 3%, #000 24%, #000 76%, transparent 97%)",
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
} as const;

export function NrpHeroArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 440" className={className} style={BLEND} aria-hidden="true">
      <defs>
        <linearGradient id="nrp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0E2A19" />
          <stop offset="0.2" stopColor="#163F2C" />
          <stop offset="0.55" stopColor="#6F9A6C" />
          <stop offset="0.85" stopColor="#F3D08A" />
          <stop offset="1" stopColor="#FBE3A6" />
        </linearGradient>
        <radialGradient id="nrp-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF4C8" />
          <stop offset="0.6" stopColor="#FFD45E" />
          <stop offset="1" stopColor="#F2A81D" />
        </radialGradient>
        <radialGradient id="nrp-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFE7A0" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FFE7A0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="nrp-t1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9BD36F" />
          <stop offset="1" stopColor="#5DAE4C" />
        </linearGradient>
        <linearGradient id="nrp-t2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6CC25A" />
          <stop offset="1" stopColor="#2F8A3E" />
        </linearGradient>
        <linearGradient id="nrp-t3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3C9A47" />
          <stop offset="1" stopColor="#1B5E31" />
        </linearGradient>
        <linearGradient id="nrp-water" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFE9A8" stopOpacity="0.15" />
          <stop offset="0.6" stopColor="#FFF1C4" stopOpacity="0.85" />
          <stop offset="1" stopColor="#FFE9A8" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <g>
        <rect width="520" height="440" fill="url(#nrp-sky)" />
        {/* sun low on the horizon */}
        <circle cx="352" cy="196" r="120" fill="url(#nrp-glow)" />
        <circle cx="352" cy="196" r="52" fill="url(#nrp-sun)" />
        {/* clouds */}
        <g fill="#FFFFFF" opacity="0.55">
          <path d="M60 92 a18 18 0 0 1 34 -8 a14 14 0 0 1 24 10 a10 10 0 0 1 0 20 h-58 a11 11 0 0 1 0 -22z" />
          <path d="M400 70 a14 14 0 0 1 26 -6 a11 11 0 0 1 19 8 a8 8 0 0 1 0 16 h-45 a9 9 0 0 1 0 -18z" opacity="0.8" />
        </g>
        {/* birds */}
        <g stroke="#123A2A" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.7">
          <path d="M206 96 q7 -7 14 0 q7 -7 14 0" />
          <path d="M240 118 q5 -5 10 0 q5 -5 10 0" />
          <path d="M180 126 q4 -4 8 0 q4 -4 8 0" />
        </g>
        {/* distant hills */}
        <path d="M0 214 C 70 186 140 196 200 206 C 270 218 330 196 400 200 C 450 204 490 214 520 210 L520 260 L0 260Z" fill="#4E8B63" opacity="0.65" />
        <path d="M0 236 C 90 218 170 230 260 232 C 350 234 430 220 520 226 L520 270 L0 270Z" fill="#3D7A52" />
        {/* palmyrah palms on the bund */}
        <Palmyrah x={70} y={246} h={92} fill="#123A26" />
        <Palmyrah x={104} y={250} h={70} s={0.8} fill="#17432C" />
        <Palmyrah x={448} y={240} h={84} s={0.95} fill="#123A26" />
        <Palmyrah x={250} y={238} h={46} s={0.55} fill="#2A5C3E" />
        {/* terraced paddy with water channels catching the sun */}
        <path d="M0 252 C 120 240 300 246 520 236 L520 440 L0 440Z" fill="url(#nrp-t1)" />
        <path d="M0 262 C 140 252 300 258 520 248" stroke="url(#nrp-water)" strokeWidth="5" fill="none" />
        <path d="M0 292 C 150 276 330 290 520 270 L520 440 L0 440Z" fill="url(#nrp-t2)" />
        <path d="M0 304 C 150 290 330 300 520 284" stroke="url(#nrp-water)" strokeWidth="6" fill="none" />
        <path d="M0 344 C 170 322 340 340 520 314 L520 440 L0 440Z" fill="url(#nrp-t3)" />
        <path d="M0 358 C 170 338 340 352 520 330" stroke="url(#nrp-water)" strokeWidth="7" fill="none" opacity="0.8" />
        {/* paddy rows */}
        <g stroke="#E6F7C8" strokeOpacity="0.28" strokeWidth="2" strokeLinecap="round">
          {Array.from({ length: 16 }, (_, i) => (
            <path key={i} d={`M${20 + i * 32} ${272 - i * 0.6} l-6 14`} />
          ))}
          {Array.from({ length: 14 }, (_, i) => (
            <path key={`r${i}`} d={`M${10 + i * 38} ${316 - i * 0.9} l-9 22`} />
          ))}
        </g>
        {/* foreground: golden paddy and a young seedling */}
        <path d="M0 400 C 150 380 340 396 520 372 L520 440 L0 440Z" fill="#14532D" />
        <Stalk x={36} y={436} h={110} lean={1} />
        <Stalk x={58} y={440} h={96} lean={1.2} />
        <Stalk x={18} y={440} h={84} lean={0.8} />
        <Stalk x={488} y={436} h={112} lean={-1} />
        <Stalk x={466} y={440} h={92} lean={-1.2} />
        <g transform="translate(262 412)">
          <path d="M0 26 C 0 4 2 -14 4 -30" stroke="#F1FBE4" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M3 -16 C -30 -24 -46 -56 -40 -74 C -10 -66 4 -44 3 -16Z" fill={G.leaf2} />
          <path d="M3 -16 C -22 -26 -34 -50 -40 -74" stroke="#5DBB4F" strokeWidth="1.5" fill="none" />
          <path d="M4 -30 C 30 -48 58 -46 70 -34 C 50 -12 22 -14 4 -30Z" fill={G.leaf} />
          <path d="M4 -30 C 30 -40 52 -40 70 -34" stroke="#3E9A45" strokeWidth="1.5" fill="none" />
        </g>
      </g>
    </svg>
  );
}

/** Small product illustrations for the "What we sell" cards. Keyed by the product's icon id. */
const PRODUCT: Record<string, () => ReactElement> = {
  sprout: () => (
    <>
      <path d="M38 22 h44 l4 8 v52 a6 6 0 0 1 -6 6 h-40 a6 6 0 0 1 -6 -6 v-52z" fill={G.cream} stroke={G.d} strokeWidth="2.5" />
      <path d="M34 30 h52" stroke={G.d} strokeWidth="2.5" />
      <path d="M38 22 l2 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4" stroke={G.d} strokeWidth="2" fill="none" />
      <rect x="42" y="38" width="36" height="30" rx="6" fill={G.leaf2} />
      <path d="M60 64 v-14" stroke={G.d} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M60 54 c-8 -2 -12 -8 -11 -12 c7 1 11 6 11 12z" fill={G.p} />
      <path d="M60 50 c6 -6 12 -6 14 -4 c-4 6 -10 6 -14 4z" fill={G.p} />
      <g fill={G.soil2}>
        <ellipse cx="50" cy="78" rx="3" ry="2" />
        <ellipse cx="60" cy="80" rx="3" ry="2" />
        <ellipse cx="70" cy="78" rx="3" ry="2" />
      </g>
    </>
  ),
  sack: () => (
    <>
      <path d="M40 30 c-6 14 -10 34 -8 54 a6 6 0 0 0 6 6 h44 a6 6 0 0 0 6 -6 c2 -20 -2 -40 -8 -54z" fill="#F4E7C8" stroke={G.d} strokeWidth="2.5" />
      <path d="M40 30 c4 -6 8 -10 20 -10 c12 0 16 4 20 10" fill="#E9D6A8" stroke={G.d} strokeWidth="2.5" />
      <path d="M48 24 c4 4 20 4 24 0" stroke={G.soil} strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="36" y="50" width="48" height="20" rx="3" fill={G.p} />
      <text x="60" y="64.5" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">NPK</text>
      <g fill={G.gold}>
        <circle cx="90" cy="84" r="3" />
        <circle cx="97" cy="80" r="2.5" />
        <circle cx="96" cy="88" r="2.5" />
      </g>
    </>
  ),
  flask: () => (
    <>
      <rect x="52" y="14" width="16" height="10" rx="2" fill={G.gold} stroke={G.d} strokeWidth="2.5" />
      <path d="M54 24 h12 v8 c10 4 16 12 16 22 v28 a6 6 0 0 1 -6 6 h-32 a6 6 0 0 1 -6 -6 v-28 c0 -10 6 -18 16 -22z" fill="#DDF1F5" stroke={G.d} strokeWidth="2.5" />
      <path d="M40 66 h40 v16 a5 5 0 0 1 -5 5 h-30 a5 5 0 0 1 -5 -5z" fill="#7CC7D4" opacity="0.7" />
      <rect x="44" y="46" width="32" height="18" rx="3" fill="#fff" stroke={G.d} strokeWidth="2" />
      <path d="M60 60 c-6 0 -9 -5 -8 -9 c5 0 8 3 8 9z M60 60 c5 -5 9 -5 10 -3 c-3 4 -7 4 -10 3z" fill={G.p} />
    </>
  ),
  bug: () => (
    <>
      <path d="M26 74 C 26 40 54 22 90 22 C 92 56 70 84 34 84" fill={G.leaf2} stroke={G.d} strokeWidth="2.5" />
      <path d="M32 80 C 50 60 66 44 86 28" stroke={G.d} strokeWidth="2" fill="none" />
      <path d="M72 50 l16 -6 l16 6 v12 c0 12 -8 20 -16 24 c-8 -4 -16 -12 -16 -24z" fill={G.p} stroke={G.d} strokeWidth="2.5" />
      <path d="M81 64 l5 5 l10 -11" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  spray: () => (
    <>
      <rect x="28" y="30" width="34" height="54" rx="10" fill={G.gold} stroke={G.d} strokeWidth="2.5" />
      <rect x="36" y="24" width="18" height="8" rx="2" fill={G.d} />
      <path d="M36 44 h18" stroke={G.d} strokeWidth="2" opacity="0.4" />
      <path d="M62 74 c14 0 16 -10 18 -24 l10 -18" stroke={G.d} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M86 30 l8 -6 l4 6z" fill={G.d} />
      <g fill="#7CC7D4">
        <circle cx="102" cy="18" r="2.5" />
        <circle cx="106" cy="26" r="2" />
        <circle cx="98" cy="12" r="2" />
        <circle cx="110" cy="16" r="1.8" />
        <circle cx="108" cy="34" r="1.6" />
      </g>
    </>
  ),
  tools: () => (
    <>
      {/* mammoty */}
      <path d="M30 88 L80 26" stroke={G.soil} strokeWidth="6" strokeLinecap="round" />
      <path d="M70 22 l22 -2 l6 22 l-24 4z" fill="#9AA5AE" stroke={G.d} strokeWidth="2.5" strokeLinejoin="round" />
      {/* sickle */}
      <path d="M92 90 l-12 -14" stroke={G.soil} strokeWidth="6" strokeLinecap="round" />
      <path d="M80 76 C 56 70 46 46 58 28 C 58 48 68 62 86 70z" fill="#C3CBD2" stroke={G.d} strokeWidth="2.5" strokeLinejoin="round" />
    </>
  ),
  flower: () => (
    <>
      <path d="M40 62 h40 l-6 26 h-28z" fill="#C8693C" stroke={G.d} strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="36" y="56" width="48" height="8" rx="3" fill="#D97C4B" stroke={G.d} strokeWidth="2.5" />
      <path d="M60 56 v-20 M48 56 c0 -10 -4 -14 -10 -16 M72 56 c0 -8 4 -12 10 -14" stroke={G.p} strokeWidth="3" fill="none" strokeLinecap="round" />
      {[
        [60, 30, "#F2A81D"],
        [36, 38, "#E26D7A"],
        [84, 40, "#E26D7A"],
      ].map(([cx, cy, c]) => (
        <g key={`${cx}`} transform={`translate(${cx} ${cy})`}>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-6" rx="4" ry="6" fill={c as string} transform={`rotate(${a})`} />
          ))}
          <circle r="3.5" fill={G.cream} />
        </g>
      ))}
    </>
  ),
};

export function hasProductArt(icon?: string) {
  return !!icon && icon in PRODUCT;
}

export function ProductArt({ icon, className = "" }: { icon: string; className?: string }) {
  const draw = PRODUCT[icon];
  if (!draw) return null;
  return (
    <svg viewBox="20 6 96 90" className={className} aria-hidden="true">
      <ellipse cx="60" cy="92" rx="40" ry="5" fill={G.d} opacity="0.08" />
      {draw()}
    </svg>
  );
}

/** Illustrations for the three "How to order" steps. */
const STEPS: (() => ReactElement)[] = [
  () => (
    <>
      <rect x="22" y="10" width="40" height="72" rx="8" fill="#fff" stroke={G.cream} strokeWidth="3" />
      <rect x="28" y="20" width="28" height="50" rx="3" fill="#E7F6E7" />
      <path d="M32 28 h16 a4 4 0 0 1 4 4 v6 a4 4 0 0 1 -4 4 h-12 l-6 4 v-4 a4 4 0 0 1 -2 -4 v-6 a4 4 0 0 1 4 -4z" fill="#25D366" />
      <path d="M36 52 h16 a4 4 0 0 1 4 4 v4 a4 4 0 0 1 -4 4 h-16 a4 4 0 0 1 -4 -4 v-4 a4 4 0 0 1 4 -4z" fill="#fff" stroke="#CDE8CF" />
      <path d="M68 30 c10 4 10 22 0 26 M76 24 c16 8 16 30 0 38" stroke={G.gold2} strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </>
  ),
  () => (
    <>
      <rect x="22" y="14" width="48" height="66" rx="6" fill="#fff" />
      <rect x="36" y="8" width="20" height="10" rx="3" fill={G.gold} />
      {[30, 46, 62].map((y) => (
        <g key={y}>
          <path d={`M30 ${y} l4 4 l8 -8`} stroke={G.p} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={`M48 ${y} h14`} stroke="#C9D3CC" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
      <circle cx="78" cy="66" r="14" fill={G.gold2} />
      <text x="78" y="71" textAnchor="middle" fontSize="14" fontWeight="800" fill={G.d} fontFamily="system-ui, sans-serif">Rs</text>
    </>
  ),
  () => (
    <>
      <rect x="14" y="36" width="72" height="44" rx="3" fill="#fff" />
      <path d="M10 36 l8 -18 h64 l8 18z" fill={G.gold} />
      <path d="M10 36 q8 8 16 0 q8 8 16 0 q8 8 16 0 q8 8 16 0 q8 8 16 0" fill={G.gold2} />
      <rect x="22" y="50" width="22" height="30" fill={G.p} />
      <rect x="52" y="48" width="26" height="16" rx="2" fill="#E7F6E7" />
      <path d="M58 72 c-3 -10 -1 -14 6 -16 c7 2 9 6 6 16z" fill="#F4E7C8" stroke={G.soil} strokeWidth="1.5" />
      <path d="M92 80 V34" stroke="#E7F6E7" strokeWidth="3" />
      <path d="M92 34 l-7 -5 M92 34 l6 -5 M92 34 l-8 2 M92 34 l6 2 M92 34 v-8" stroke="#E7F6E7" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
];

export function StepArt({ index, className = "" }: { index: number; className?: string }) {
  const draw = STEPS[index];
  if (!draw) return null;
  return (
    <svg viewBox="0 0 100 90" className={className} aria-hidden="true">
      {draw()}
    </svg>
  );
}

/** Wide illustration of the shop front for the About section. */
export function NrpShopArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 560 260" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="nrp-shop-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#DFF2D3" />
          <stop offset="1" stopColor="#F7FBF1" />
        </linearGradient>
        <clipPath id="nrp-shop-clip">
          <rect width="560" height="260" rx="28" />
        </clipPath>
      </defs>
      <g clipPath="url(#nrp-shop-clip)">
        <rect width="560" height="260" fill="url(#nrp-shop-sky)" />
        <circle cx="470" cy="60" r="28" fill={G.gold2} opacity="0.9" />
        <Palmyrah x={60} y={214} h={120} fill="#2E6B45" />
        <Palmyrah x={500} y={214} h={104} s={0.9} fill="#2E6B45" />
        <rect y="206" width="560" height="54" fill="#C9A26A" />
        <rect y="206" width="560" height="6" fill="#B28A52" />
        {/* building */}
        <rect x="140" y="72" width="280" height="140" fill="#FFFDF5" stroke={G.d} strokeWidth="3" />
        <rect x="128" y="60" width="304" height="20" rx="4" fill={G.p} />
        <rect x="160" y="88" width="240" height="28" rx="6" fill={G.d} />
        <text x="280" y="108" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" letterSpacing="1" fontFamily="system-ui, sans-serif">NRP AGRO CHEMICALS</text>
        {/* awning */}
        <path d="M150 124 h260 l14 22 h-288z" fill={G.gold} />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${150 + i * 32} 124 h16 l7 22 h-16z`} fill="#fff" opacity="0.85" />
        ))}
        <path d="M136 146 q16 10 32 0 q16 10 32 0 q16 10 32 0 q16 10 32 0 q16 10 32 0 q16 10 32 0 q16 10 32 0 q16 10 32 0 q16 10 32 0" fill={G.gold} />
        {/* doorway and shelves */}
        <rect x="250" y="156" width="60" height="56" fill="#2C4A36" />
        <rect x="162" y="158" width="74" height="48" rx="3" fill="#E7F6E7" stroke={G.d} strokeWidth="2" />
        <rect x="324" y="158" width="74" height="48" rx="3" fill="#E7F6E7" stroke={G.d} strokeWidth="2" />
        <path d="M162 182 h74 M324 182 h74" stroke={G.d} strokeWidth="2" />
        {[170, 188, 206, 222].map((x, i) => (
          <rect key={x} x={x} y="164" width="10" height="16" rx="2" fill={[G.p, G.gold, "#7CC7D4", G.p][i]} />
        ))}
        {[332, 350, 368, 384].map((x, i) => (
          <rect key={x} x={x} y="188" width="10" height="16" rx="2" fill={[G.gold, G.p, G.gold, "#7CC7D4"][i]} />
        ))}
        {/* sacks outside */}
        {[
          [196, 212],
          [222, 214],
          [208, 196],
        ].map(([x, y]) => (
          <g key={`${x}${y}`} transform={`translate(${x} ${y})`}>
            <path d="M-14 0 c-2 -10 0 -22 4 -30 h20 c4 8 6 20 4 30z" fill="#F4E7C8" stroke={G.soil} strokeWidth="2" />
            <rect x="-11" y="-20" width="22" height="7" fill={G.p} />
          </g>
        ))}
        {/* sprayer and plant pots on the right */}
        <rect x="336" y="182" width="18" height="30" rx="5" fill={G.gold} stroke={G.d} strokeWidth="2" transform="translate(30 0)" />
        <g transform="translate(400 212)">
          <path d="M-10 0 l3 -16 h14 l3 16z" fill="#C8693C" />
          <path d="M0 -16 c-2 -12 -10 -16 -14 -18 M0 -16 c2 -12 10 -16 14 -18 M0 -16 v-20" stroke={G.p} strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}
