import { useMemo } from "react";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/poppins/latin-700.css";
import "@fontsource/poppins/latin-800.css";
import "@fontsource/poppins/latin-900.css";
import "./deals.css";
import { ukToday, validityLine, type Deal } from "../../config/deals";

/**
 * One promotion poster. Every size is in container units, so the same poster scales from a
 * small website card up to a 1080 px download without changing its layout.
 */
export type PosterFormat = "square" | "portrait" | "story";

const fit = (text: string, sizes: [number, number, number, number]) => {
  const n = text.length;
  return n <= 4 ? sizes[0] : n <= 6 ? sizes[1] : n <= 9 ? sizes[2] : sizes[3];
};

/** Repeatable pseudo-random numbers so a poster looks the same every time. */
function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function Decor({ deal, ratio }: { deal: Deal; ratio: number }) {
  const H = 100 / ratio;
  const items = useMemo(() => {
    const r = rng(deal.id + deal.decoration);
    return Array.from({ length: 70 }, () => [r(), r(), r(), r()]);
  }, [deal.id, deal.decoration]);
  if (deal.decoration === "none") return null;
  let body: React.ReactNode = null;
  if (deal.decoration === "lights") {
    const wires = [0, 1].map((w) => {
      const y0 = 3 + w * 4;
      const pts = Array.from({ length: 13 }, (_, i) => [i * 9 - 4, y0 + (i % 2 ? 3.5 : 0)]);
      return (
        <g key={w}>
          <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth=".25" />
          {pts.flatMap((p, i) =>
            [0.33, 0.66].map((t, k) => {
              const n = pts[i + 1];
              if (!n) return null;
              const x = p[0] + (n[0] - p[0]) * t;
              const y = p[1] + (n[1] - p[1]) * t + 0.6;
              return (
                <g key={`${i}${k}`}>
                  <circle cx={x} cy={y} r="1.6" fill="rgba(255,236,170,.25)" />
                  <circle cx={x} cy={y} r=".7" fill="#FFF6D5" />
                </g>
              );
            }),
          )}
        </g>
      );
    });
    body = wires;
  } else if (deal.decoration === "snow") {
    body = items.map(([a, b, c], i) => (
      <circle key={i} cx={a * 100} cy={b * H} r={0.25 + c * 0.7} fill="#fff" opacity={0.35 + c * 0.5} />
    ));
  } else if (deal.decoration === "stars") {
    body = items.slice(0, 36).map(([a, b, c], i) => {
      const s = 0.5 + c * 1.4;
      return (
        <path
          key={i}
          transform={`translate(${a * 100} ${b * H}) scale(${s})`}
          d="M0-1 .25-.25 1 0 .25.25 0 1-.25.25-1 0-.25-.25Z"
          fill="#FFF3B0"
          opacity={0.4 + c * 0.5}
        />
      );
    });
  } else if (deal.decoration === "confetti") {
    const cols = ["#FFE14D", "#ffffff", "#7CE0D3", "#FF8FB1", "#9BE15D"];
    body = items.slice(0, 55).map(([a, b, c, d], i) => (
      <rect
        key={i}
        x={a * 100}
        y={b * H}
        width={0.6 + c}
        height={0.3 + c * 0.4}
        rx=".1"
        fill={cols[Math.floor(d * cols.length)]}
        opacity=".75"
        transform={`rotate(${d * 180} ${a * 100} ${b * H})`}
      />
    ));
  } else if (deal.decoration === "rays") {
    body = Array.from({ length: 18 }, (_, i) => {
      const a1 = (i * 20 * Math.PI) / 180;
      const a2 = ((i * 20 + 9) * Math.PI) / 180;
      const cx = 50,
        cy = H * 0.45,
        L = 200;
      return (
        <path
          key={i}
          d={`M${cx} ${cy}L${cx + L * Math.cos(a1)} ${cy + L * Math.sin(a1)}L${cx + L * Math.cos(a2)} ${cy + L * Math.sin(a2)}Z`}
          fill="#fff"
          opacity=".07"
        />
      );
    });
  }
  return (
    <svg className="dp-decor" viewBox={`0 0 100 ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden>
      {body}
    </svg>
  );
}

function PriceBadge({ deal, scale = 1 }: { deal: Deal; scale?: number }) {
  const price = deal.price || "£0.00";
  const fs = fit(price, [10.5, 9, 7, 5.6]);
  return (
    <div className={`dp-badge dp-badge-${deal.badgeShape}`} style={scale !== 1 ? { ["--s" as string]: scale } : undefined}>
      {deal.badgeShape === "burst" && (
        <svg className="dp-burstsvg" viewBox="-50 -50 100 100" aria-hidden>
          <polygon
            fill="var(--ac)"
            points={Array.from({ length: 36 }, (_, i) => {
              const r = i % 2 ? 41 : 50;
              const a = (i * Math.PI) / 18;
              return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
            }).join(" ")}
          />
        </svg>
      )}
      <div className="dp-badge-in">
        {deal.wasPrice && <span className="dp-was">Was {deal.wasPrice}</span>}
        <span className="dp-price" style={{ fontSize: `calc(${fs}cqw * var(--s, 1))` }}>
          {price}
        </span>
        {deal.priceNote && <span className="dp-note">{deal.priceNote}</span>}
      </div>
    </div>
  );
}

function Product({ deal, imgUrl }: { deal: Deal; imgUrl: string }) {
  return (
    <div className={`dp-product ${deal.whitePanel ? "dp-white" : ""}`}>
      {imgUrl ? (
        <img src={imgUrl} alt={deal.productName} crossOrigin="anonymous" />
      ) : (
        <span className="dp-noimg">{deal.productName || "Add a product photo"}</span>
      )}
      {deal.sticker && <span className="dp-sticker">{deal.sticker}</span>}
    </div>
  );
}

function Footer({ deal, bizName, today, dark }: { deal: Deal; bizName: string; today: string; dark?: boolean }) {
  const valid = validityLine(deal, today);
  return (
    <div className={`dp-foot ${dark ? "dp-foot-dark" : ""}`}>
      <div className="dp-terms">
        {valid && <p className="dp-valid">{valid}.</p>}
        {deal.terms && <p>{deal.terms}</p>}
        {deal.ageRestricted && <p className="dp-18">18+ only. Challenge 25. Please drink responsibly.</p>}
      </div>
      <p className="dp-at">Available at {bizName}</p>
    </div>
  );
}

const Name = ({ deal, className = "" }: { deal: Deal; className?: string }) =>
  deal.productName || deal.size ? (
    <div className={`dp-name ${className}`}>
      {deal.productName && <p className="dp-pname">{deal.productName}</p>}
      {deal.size && <p className="dp-size">{deal.size}</p>}
    </div>
  ) : null;

export default function DealPoster({
  deal,
  bizName,
  imgUrl,
  format = "square",
  today = ukToday(),
}: {
  deal: Deal;
  bizName: string;
  imgUrl: string;
  format?: PosterFormat;
  today?: string;
}) {
  const ratio = format === "square" ? 1 : format === "portrait" ? 4 / 5 : 9 / 16;
  const style = {
    ["--bg" as string]: deal.bg,
    ["--bg2" as string]: deal.bg2,
    ["--ac" as string]: deal.accent,
    ["--act" as string]: deal.accentText,
    aspectRatio: String(ratio),
  };
  const tall = format !== "square";
  const titleFs = fit(deal.title.replace(/\s+/g, ""), [9, 8.2, 7.2, 6]) * (deal.title.length > 14 ? 0.9 : 1);
  return (
    <div className={`dp dp-${deal.template} ${tall ? "dp-tall" : ""} dp-${format}`} style={style}>
      <div className="dp-in">
        {deal.template === "burst" && (
          <>
            <Decor deal={deal} ratio={ratio} />
            <div className="dp-title-board" style={{ fontSize: `${titleFs}cqw` }}>
              {deal.title}
            </div>
            <PriceBadge deal={deal} />
            <Product deal={deal} imgUrl={imgUrl} />
            <div className="dp-side">
              <Name deal={deal} />
              {deal.description && <p className="dp-desc">{deal.description}</p>}
            </div>
            <Footer deal={deal} bizName={bizName} today={today} />
          </>
        )}

        {deal.template === "split" && (
          <>
            <div className="dp-split-left">
              <Product deal={deal} imgUrl={imgUrl} />
            </div>
            <div className="dp-split-right">
              <Decor deal={deal} ratio={tall ? ratio * 2 : ratio / 0.52} />
              <span className="dp-chip">{deal.title}</span>
              <Name deal={deal} />
              <div className="dp-split-price">
                {deal.wasPrice && <span className="dp-was">Was {deal.wasPrice}</span>}
                <span className="dp-price" style={{ fontSize: `${fit(deal.price, [13, 11, 8.5, 6.5]) * (tall ? 1.25 : 1)}cqw` }}>
                  {deal.price || "£0.00"}
                </span>
                {deal.priceNote && <span className="dp-note">{deal.priceNote}</span>}
              </div>
              {deal.description && <p className="dp-desc">{deal.description}</p>}
              <Footer deal={deal} bizName={bizName} today={today} />
            </div>
          </>
        )}

        {deal.template === "banner" && (
          <>
            <div className="dp-band">
              <Decor deal={deal} ratio={ratio / 0.2} />
              <span style={{ fontSize: `${titleFs * 1.1}cqw` }}>{deal.title}</span>
            </div>
            <div className="dp-banner-mid">
              <Product deal={deal} imgUrl={imgUrl} />
              {deal.description && <p className="dp-desc">{deal.description}</p>}
            </div>
            <div className="dp-bar">
              <Name deal={deal} />
              <PriceBadge deal={deal} scale={0.8} />
            </div>
            <Footer deal={deal} bizName={bizName} today={today} dark />
          </>
        )}

        {deal.template === "tag" && (
          <>
            <span className="dp-ribbon">{deal.title}</span>
            <div className="dp-tag-body">
              <Product deal={deal} imgUrl={imgUrl} />
              <div className="dp-tag-side">
                <div className="dp-hangtag">
                  <span className="dp-hole" />
                  {deal.wasPrice && <span className="dp-was">Was {deal.wasPrice}</span>}
                  <span className="dp-price" style={{ fontSize: `${fit(deal.price, [10, 8.5, 6.8, 5.2]) * (tall ? 1.3 : 1)}cqw` }}>
                    {deal.price || "£0.00"}
                  </span>
                  {deal.priceNote && <span className="dp-note">{deal.priceNote}</span>}
                </div>
                <Name deal={deal} />
                {deal.description && <p className="dp-desc">{deal.description}</p>}
              </div>
            </div>
            <Footer deal={deal} bizName={bizName} today={today} dark />
          </>
        )}
      </div>
    </div>
  );
}
