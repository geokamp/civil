"use client";

import { useEffect, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion";

type Props = { alt: string; caption: string; replayLabel: string };

const VB = "0 0 800 600";

/*
 * The hero drawing: a blueprint sheet → the front elevation draws itself → a sweep
 * turns it into a colour illustration, leaving faint plan lines on top.
 * Three SVGs share one viewBox and are stacked; timing lives in globals.css (.house-*).
 */
export default function HeroHouse({ alt, caption, replayLabel }: Props) {
  const [run, setRun] = useState(0);
  const [canReplay, setCanReplay] = useState(false);

  useEffect(() => {
    // Replay is pointless when motion is reduced: the finished house shows at once.
    const id = requestAnimationFrame(() => setCanReplay(!prefersReducedMotion()));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <figure className="relative">
      <div
        key={run}
        role="img"
        aria-label={alt}
        className="house relative aspect-[4/3] w-full overflow-hidden rounded-[3px] bg-blueprint shadow-[0_30px_60px_-30px_rgba(31,35,40,0.45)] ring-1 ring-graphite/10"
      >
        <BlueprintSheet />
        <div className="house-colour absolute inset-0">
          <ColourHouse />
        </div>
        <div className="house-sweep absolute inset-y-0 w-px bg-paper shadow-[0_0_24px_6px_rgba(247,247,245,0.55)]" />
        <LineDrawing />
      </div>
      <figcaption className="mt-3 flex items-center justify-between gap-4 text-sm text-steel">
        <span>{caption}</span>
        {canReplay && (
          <button
            type="button"
            onClick={() => setRun((r) => r + 1)}
            className="rounded-sm px-2 py-1 font-medium text-graphite underline decoration-line underline-offset-4 hover:decoration-blueprint"
          >
            {replayLabel}
          </button>
        )}
      </figcaption>
    </figure>
  );
}

export function BlueprintSheet() {
  return (
    <svg viewBox={VB} className="house-sheet absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <pattern id="bp-fine" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke="#fff" strokeOpacity="0.07" />
        </pattern>
        <pattern id="bp-major" width="100" height="100" patternUnits="userSpaceOnUse">
          <path d="M100 0H0V100" fill="none" stroke="#fff" strokeOpacity="0.16" />
        </pattern>
      </defs>
      <rect width="800" height="600" fill="#1e3a8a" />
      <rect width="800" height="600" fill="url(#bp-fine)" />
      <rect width="800" height="600" fill="url(#bp-major)" />
      {/* Title block, bottom right, as on a drawing sheet */}
      <g fill="none" stroke="#fff" strokeOpacity="0.35">
        <rect x="610" y="548" width="170" height="36" />
        <path d="M690 548V584" />
      </g>
    </svg>
  );
}

/* Paths of the front elevation, drawn in order. Each gets pathLength=1 for the dash animation. */
const lines: { d: string; w?: number }[] = [
  { d: "M40 500H760", w: 2.5 }, // ground
  { d: "M200 500V262H600V500", w: 2.5 }, // walls
  { d: "M176 262L400 148L624 262Z", w: 2.5 }, // roof
  { d: "M486 212V166H514V226" }, // chimney
  { d: "M200 380H600" }, // floor line
  { d: "M326 372H474V384H326Z" }, // balcony slab
  { d: "M332 372V336M352 372V336M372 372V336M428 372V336M448 372V336M468 372V336M326 336H474" }, // railing
  { d: "M372 296H428V372H372Z" }, // balcony door
  { d: "M240 292H300V352H240ZM270 292V352" }, // upper windows
  { d: "M500 292H560V352H500ZM530 292V352" },
  { d: "M240 412H300V470H240ZM270 412V470" }, // lower windows
  { d: "M500 412H560V470H500ZM530 412V470" },
  { d: "M374 416H426V500H374ZM400 416V500" }, // door
  { d: "M362 500V508H438V500" }, // step
];

function LineDrawing() {
  return (
    <svg viewBox={VB} className="house-lines absolute inset-0 h-full w-full" aria-hidden="true">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {lines.map((l, i) => (
          <path
            key={i}
            d={l.d}
            pathLength={1}
            strokeWidth={l.w ?? 1.6}
            className="house-line"
            style={{ "--d": `${400 + i * 110}ms` } as React.CSSProperties}
          />
        ))}
      </g>
      {/* Dimension lines */}
      <g className="house-dims" fontSize="13" fontFamily="inherit" textAnchor="middle">
        <g fill="none" strokeWidth="1">
          <path d="M200 540H600M200 532V548M600 532V548M196 544L204 536M596 544L604 536" />
          <path d="M150 262V500M142 262H158M142 500H158M146 266L154 258M146 504L154 496" />
          <path d="M660 148V500M652 148H668M652 500H668M656 152L664 144M656 504L664 496" />
          <path d="M200 520V552M600 520V552M140 262H190M140 500H190M620 148H668" strokeDasharray="3 4" />
        </g>
        <text x="400" y="532" stroke="none">12.00</text>
        <text x="138" y="385" stroke="none" transform="rotate(-90 138 385)">6.40</text>
        <text x="676" y="328" stroke="none" transform="rotate(90 676 328)">9.20</text>
        <text x="650" y="571" stroke="none" fontSize="11">A-01</text>
        <text x="735" y="571" stroke="none" fontSize="11">1:100</text>
      </g>
    </svg>
  );
}

export function ColourHouse() {
  return (
    <svg viewBox={VB} className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="h-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b8cfe4" />
          <stop offset="1" stopColor="#eef2f1" />
        </linearGradient>
        <linearGradient id="h-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a9c3d6" />
          <stop offset="1" stopColor="#557590" />
        </linearGradient>
        <linearGradient id="h-wall" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f6f1e8" />
          <stop offset="1" stopColor="#e9e1d3" />
        </linearGradient>
        <linearGradient id="h-roof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a65a3e" />
          <stop offset="1" stopColor="#8d4a33" />
        </linearGradient>
        <pattern id="h-tiles" width="24" height="14" patternUnits="userSpaceOnUse">
          <path d="M0 13.5H24" stroke="#6f3826" strokeOpacity="0.45" />
          <path d="M12 0V14" stroke="#6f3826" strokeOpacity="0.18" />
        </pattern>
        <pattern id="h-slats" width="8" height="6" patternUnits="userSpaceOnUse">
          <rect width="8" height="6" fill="#4b776d" />
          <path d="M0 5.5H8" stroke="#2f5249" strokeOpacity="0.6" />
        </pattern>
        <radialGradient id="h-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff8e1" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff8e1" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="h-glare" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.62" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Sky and sun */}
      <rect width="800" height="500" fill="url(#h-sky)" />
      <circle cx="660" cy="110" r="90" fill="url(#h-sun)" />
      <g fill="#fff" opacity="0.7">
        <ellipse cx="150" cy="110" rx="60" ry="14" />
        <ellipse cx="190" cy="100" rx="40" ry="16" />
      </g>
      {/* Distant hills */}
      <path d="M0 470C120 430 220 455 330 440S560 420 800 452V500H0Z" fill="#b9c4b4" opacity="0.7" />

      {/* Ground */}
      <rect y="500" width="800" height="100" fill="#cdbfa3" />
      <rect y="500" width="800" height="10" fill="#9aab7f" />
      <ellipse cx="420" cy="512" rx="250" ry="10" fill="#3d3a33" opacity="0.18" />

      {/* Cypress (left) */}
      <path d="M108 500C92 430 96 330 118 262C140 330 144 430 128 500Z" fill="#3e5c40" />
      <path d="M118 262C130 330 134 430 128 500H118Z" fill="#2f4a33" />
      {/* Olive tree (right) */}
      <rect x="700" y="430" width="10" height="72" fill="#6d5a45" />
      <g fill="#7f9566">
        <circle cx="690" cy="420" r="34" />
        <circle cx="725" cy="405" r="30" />
        <circle cx="712" cy="440" r="28" fill="#6c8456" />
      </g>

      {/* Chimney */}
      <rect x="486" y="166" width="28" height="60" fill="#ece5d8" />
      <rect x="482" y="160" width="36" height="8" fill="#d6ccbb" />

      {/* Walls */}
      <rect x="200" y="262" width="400" height="238" fill="url(#h-wall)" />
      <rect x="200" y="262" width="400" height="22" fill="#000" opacity="0.08" />
      <rect x="200" y="376" width="400" height="8" fill="#e0d7c6" />
      <rect x="200" y="488" width="400" height="12" fill="#d8cfbe" />

      {/* Roof */}
      <path d="M176 262L400 148L624 262Z" fill="url(#h-roof)" />
      <path d="M176 262L400 148L624 262Z" fill="url(#h-tiles)" />
      <path d="M170 262H630V270H170Z" fill="#f2ede4" />

      {/* Windows with shutters */}
      {[
        [240, 292, 60],
        [500, 292, 60],
        [240, 412, 58],
        [500, 412, 58],
      ].map(([x, y, h]) => (
        <g key={`${x}-${y}`}>
          <rect x={x - 22} y={y} width="20" height={h} fill="url(#h-slats)" />
          <rect x={x + 62} y={y} width="20" height={h} fill="url(#h-slats)" />
          <rect x={x} y={y} width="60" height={h} fill="#e4dccd" />
          <rect x={x + 4} y={y + 4} width="52" height={h - 8} fill="url(#h-glass)" />
          <rect x={x + 4} y={y + 4} width="52" height={h - 8} fill="url(#h-glare)" />
          <path d={`M${x + 30} ${y + 4}V${y + h - 4}`} stroke="#e4dccd" strokeWidth="3" />
          <rect x={x - 4} y={y + h} width="68" height="6" fill="#d9d0bf" />
        </g>
      ))}

      {/* Balcony door, slab and railing */}
      <rect x="372" y="296" width="56" height="76" fill="#e4dccd" />
      <rect x="376" y="300" width="48" height="72" fill="url(#h-glass)" />
      <rect x="376" y="300" width="48" height="72" fill="url(#h-glare)" />
      <path d="M400 300V372" stroke="#e4dccd" strokeWidth="3" />
      <rect x="326" y="372" width="148" height="12" fill="#ddd4c3" />
      <rect x="326" y="384" width="148" height="4" fill="#000" opacity="0.12" />
      <g stroke="#2b2f33" strokeWidth="2">
        <path d="M326 336H474" strokeWidth="3" />
        <path d="M332 372V336M352 372V336M372 372V336M428 372V336M448 372V336M468 372V336" />
      </g>
      {/* Flower pots on the balcony */}
      <g>
        <rect x="338" y="360" width="14" height="12" fill="#b5674a" />
        <circle cx="345" cy="354" r="9" fill="#6f8f4e" />
        <circle cx="341" cy="350" r="3" fill="#d9577a" />
        <rect x="448" y="360" width="14" height="12" fill="#b5674a" />
        <circle cx="455" cy="354" r="9" fill="#6f8f4e" />
      </g>

      {/* Front door */}
      <rect x="370" y="412" width="60" height="88" fill="#e4dccd" />
      <rect x="374" y="416" width="52" height="84" fill="#7a5236" />
      <path d="M400 416V500" stroke="#5e3e28" strokeWidth="2" />
      <g fill="none" stroke="#5e3e28" strokeWidth="1.5">
        <rect x="380" y="424" width="14" height="30" />
        <rect x="406" y="424" width="14" height="30" />
        <rect x="380" y="462" width="14" height="30" />
        <rect x="406" y="462" width="14" height="30" />
      </g>
      <circle cx="395" cy="460" r="2" fill="#d8b56a" />
      <rect x="362" y="500" width="76" height="8" fill="#bdb3a2" />
      {/* Wall lamp */}
      <rect x="440" y="420" width="6" height="12" fill="#2b2f33" />
    </svg>
  );
}
