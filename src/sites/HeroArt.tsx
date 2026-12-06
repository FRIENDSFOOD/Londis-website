/** Decorative hero illustrations (original artwork, colours follow the site theme). */

export function FieldsArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 400" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE9A8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFE9A8" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFE28A" />
          <stop offset="0.7" stopColor="#F2B320" />
          <stop offset="1" stopColor="#E39A0B" />
        </radialGradient>
        <linearGradient id="f1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7BC86C" />
          <stop offset="1" stopColor="#3E9A45" />
        </linearGradient>
        <linearGradient id="f2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4FAE52" />
          <stop offset="1" stopColor="#21733A" />
        </linearGradient>
        <linearGradient id="f3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2E8B43" />
          <stop offset="1" stopColor="#14532D" />
        </linearGradient>
        <clipPath id="round">
          <rect width="480" height="400" rx="36" />
        </clipPath>
      </defs>
      <g clipPath="url(#round)">
        <rect width="480" height="400" fill="#123A22" />
        <rect width="480" height="260" fill="url(#sky)" />
        {/* sun with rays */}
        <g transform="translate(330 150)">
          {Array.from({ length: 12 }, (_, i) => (
            <rect
              key={i}
              x="-3"
              y="-118"
              width="6"
              height="34"
              rx="3"
              fill="#FFD66B"
              opacity="0.55"
              transform={`rotate(${i * 30})`}
            />
          ))}
          <circle r="66" fill="url(#sun)" />
        </g>
        {/* distant palms */}
        <g fill="#0E3A20" opacity="0.85">
          <path d="M70 210 q4 -46 8 -70 l4 0 q-2 30 -6 70z" />
          <path d="M80 142 q-30 -6 -48 10 q24 -4 46 -4z M80 142 q22 -22 50 -16 q-26 6 -48 20z M80 142 q-8 -26 -34 -34 q20 16 30 38z M80 142 q30 4 44 24 q-22 -12 -42 -18z" />
          <path d="M120 214 q3 -34 6 -52 l3 0 q-1 22 -5 52z" />
          <path d="M127 163 q-22 -4 -36 7 q18 -3 34 -2z M127 163 q16 -16 37 -12 q-19 5 -36 15z M127 163 q22 3 32 18 q-16 -9 -31 -13z" />
        </g>
        {/* layered fields */}
        <path d="M0 220 C 120 190 260 200 480 180 L480 400 L0 400Z" fill="url(#f1)" />
        <path d="M0 270 C 140 240 300 260 480 230 L480 400 L0 400Z" fill="url(#f2)" />
        <path d="M0 320 C 160 296 320 310 480 286 L480 400 L0 400Z" fill="url(#f3)" />
        {/* paddy rows */}
        <g stroke="#B8E39A" strokeOpacity="0.35" strokeWidth="3" fill="none" strokeLinecap="round">
          <path d="M20 248 C 140 226 300 236 470 214" />
          <path d="M10 300 C 150 276 320 290 470 262" />
          <path d="M0 350 C 160 330 320 340 480 316" />
          <path d="M0 382 C 160 364 320 372 480 352" />
        </g>
        {/* sprout */}
        <g transform="translate(220 330)">
          <path d="M0 40 C 0 10 2 -10 4 -30" stroke="#E8F7D8" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M3 -18 C -30 -28 -46 -60 -40 -78 C -10 -70 4 -46 3 -18Z" fill="#9BE07A" />
          <path d="M4 -30 C 30 -48 58 -46 70 -34 C 50 -12 22 -14 4 -30Z" fill="#6CCB5C" />
        </g>
      </g>
    </svg>
  );
}

export function ShopArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 400" className={className} aria-hidden="true">
      <defs>
        <clipPath id="sround">
          <rect width="480" height="400" rx="36" />
        </clipPath>
        <linearGradient id="win" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF4D6" />
          <stop offset="1" stopColor="#FFD98A" />
        </linearGradient>
      </defs>
      <g clipPath="url(#sround)">
        <rect width="480" height="400" fill="#3D0710" />
        <circle cx="400" cy="70" r="120" fill="#FFFFFF" opacity="0.05" />
        {/* building */}
        <rect x="60" y="70" width="360" height="300" rx="10" fill="#7A0F1E" />
        {/* sign */}
        <rect x="80" y="88" width="320" height="56" rx="10" fill="#C8102E" />
        <rect x="80" y="88" width="320" height="56" rx="10" fill="none" stroke="#FFC72C" strokeWidth="4" />
        <text
          x="240"
          y="126"
          textAnchor="middle"
          fontFamily="Poppins, Arial, sans-serif"
          fontWeight="800"
          fontSize="28"
          fill="#FFFFFF"
          letterSpacing="2"
        >
          WESTERN LOCAL
        </text>
        {/* awning */}
        <g>
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} d={`M${80 + i * 40} 160 h40 v26 a20 20 0 0 1 -40 0z`} fill={i % 2 ? "#FFFFFF" : "#C8102E"} />
          ))}
        </g>
        {/* windows with shelves */}
        {[100, 290].map((x) => (
          <g key={x}>
            <rect x={x} y="214" width="90" height="120" rx="6" fill="url(#win)" />
            {[244, 274, 304].map((y) => (
              <g key={y}>
                <rect x={x + 8} y={y} width="74" height="4" fill="#B45309" opacity="0.5" />
                {Array.from({ length: 5 }, (_, k) => (
                  <rect
                    key={k}
                    x={x + 12 + k * 14}
                    y={y - 16}
                    width="10"
                    height="16"
                    rx="2"
                    fill={["#C8102E", "#16A34A", "#2563EB", "#F59E0B", "#7C3AED"][(k + y) % 5]}
                    opacity="0.85"
                  />
                ))}
              </g>
            ))}
          </g>
        ))}
        {/* door */}
        <rect x="206" y="214" width="68" height="156" rx="6" fill="#2A0509" />
        <rect x="214" y="222" width="52" height="96" rx="4" fill="url(#win)" opacity="0.9" />
        <circle cx="262" cy="300" r="4" fill="#FFC72C" />
        <rect x="216" y="240" width="48" height="18" rx="3" fill="#16A34A" />
        <text
          x="240"
          y="253"
          textAnchor="middle"
          fontFamily="Arial, sans-serif"
          fontWeight="700"
          fontSize="11"
          fill="#fff"
        >
          OPEN
        </text>
        {/* pavement */}
        <rect x="0" y="370" width="480" height="30" fill="#2A0509" />
      </g>
    </svg>
  );
}
