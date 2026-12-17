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
  // Front elevation of the 3D hero's house, at about 38 px per metre; ground line at y=500.
  const frame = (x: number, y: number, w: number, h: number, cols: number, rows: number) => (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="url(#h-glass)" />
      <rect x={x} y={y} width={w} height={h} fill="url(#h-glare)" />
      <rect x={x} y={y} width={w} height={h} fill="none" stroke="#1e2124" strokeWidth="3" />
      {Array.from({ length: cols - 1 }, (_, i) => (
        <path key={`c${i}`} d={`M${x + (w * (i + 1)) / cols} ${y}V${y + h}`} stroke="#1e2124" strokeWidth="2" />
      ))}
      {Array.from({ length: rows - 1 }, (_, i) => (
        <path key={`r${i}`} d={`M${x} ${y + (h * (i + 1)) / rows}H${x + w}`} stroke="#1e2124" strokeWidth="2" />
      ))}
    </g>
  );
  return (
    <svg viewBox={VB} className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="h-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c7d8ea" />
          <stop offset="0.6" stopColor="#eef1f2" />
        </linearGradient>
        <linearGradient id="h-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6c7f8d" />
          <stop offset="1" stopColor="#33424d" />
        </linearGradient>
        <linearGradient id="h-glare" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.3" />
          <stop offset="0.62" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <pattern id="h-timber" width="40" height="13" patternUnits="userSpaceOnUse">
          <rect width="40" height="13" fill="#9a6a45" />
          <path d="M0 12.5H40" stroke="#5e3e28" strokeOpacity="0.55" />
          <path d="M0 5H40" stroke="#c18e62" strokeOpacity="0.35" />
        </pattern>
        <pattern id="h-stone" width="48" height="36" patternUnits="userSpaceOnUse">
          <rect width="48" height="36" fill="#4a4c4e" />
          <g fill="#a4a7a9">
            <path d="M1 1H21L19 11H2Z" />
            <path d="M23 1H47V10L25 11Z" fill="#8c8f92" />
            <path d="M1 13H13L12 24H1Z" fill="#b8babc" />
            <path d="M15 13H35L34 23H14Z" />
            <path d="M37 12H47V24H36Z" fill="#7f8285" />
            <path d="M1 26H25L24 35H2Z" fill="#909396" />
            <path d="M27 25H47V35H26Z" fill="#b1b3b5" />
          </g>
        </pattern>
      </defs>

      {/* Sky, trees and lawn */}
      <rect width="800" height="500" fill="url(#h-sky)" />
      <g fill="#6c8957">
        <rect x="88" y="330" width="9" height="170" fill="#6b5846" />
        <circle cx="92" cy="320" r="62" />
        <circle cx="130" cy="300" r="44" fill="#7b9762" />
        <rect x="704" y="340" width="9" height="160" fill="#6b5846" />
        <circle cx="708" cy="318" r="58" fill="#5d7b4c" />
        <circle cx="672" cy="300" r="40" />
      </g>
      <rect y="500" width="800" height="100" fill="#9bb07c" />
      <path d="M197 500H364L380 600H180Z" fill="#cfcdc6" />
      <path d="M420 500H461L470 600H412Z" fill="#cfcdc6" />
      <ellipse cx="410" cy="502" rx="260" ry="8" fill="#2b2f33" opacity="0.18" />

      {/* Roof slab with the overhang over the glazed bay */}
      <rect x="169" y="228" width="482" height="24" fill="#ecebe7" />
      <rect x="169" y="250" width="482" height="4" fill="#000" opacity="0.08" />

      {/* Upper floor: charcoal balcony wall with glass doors, white bay with a big window */}
      <rect x="182" y="252" width="289" height="111" fill="#3b3e41" />
      {frame(220, 268, 72, 95, 2, 1)}
      {frame(330, 268, 69, 95, 2, 1)}
      <rect x="520" y="252" width="124" height="111" fill="#ecebe7" />
      {frame(528, 260, 106, 98, 3, 2)}

      {/* White frame around the balcony: top, left return and the deep band under it */}
      <rect x="165" y="226" width="306" height="36" fill="#f3f2ee" />
      <rect x="165" y="226" width="17" height="160" fill="#f3f2ee" />
      <rect x="165" y="361" width="484" height="23" fill="#f3f2ee" />
      <rect x="165" y="384" width="484" height="4" fill="#000" opacity="0.12" />
      {/* Glass balustrade on small standoffs */}
      <rect x="182" y="323" width="289" height="38" fill="#d6e4ea" opacity="0.35" />
      <g fill="#1e2124">
        {[196, 242, 288, 334, 380, 426].map((x) => (
          <rect key={x} x={x} y="355" width="3" height="6" />
        ))}
      </g>
      {/* A plant on the balcony */}
      <rect x="196" y="343" width="18" height="18" fill="#3b3e41" />
      <circle cx="205" cy="336" r="12" fill="#6c8957" />

      {/* Ground floor: charcoal wall, timber garage and front door, glazed bay */}
      <rect x="176" y="388" width="344" height="99" fill="#3b3e41" />
      <rect x="197" y="390" width="167" height="95" fill="url(#h-timber)" />
      <rect x="420" y="394" width="41" height="91" fill="#9a6a45" />
      <path d="M428 394V485M436 394V485M444 394V485M452 394V485" stroke="#5e3e28" strokeOpacity="0.35" />
      <rect x="453" y="428" width="2" height="18" fill="#1e2124" />
      {frame(522, 390, 116, 95, 3, 2)}
      <rect x="168" y="485" width="484" height="15" fill="#b9bcb7" />

      {/* Stone column, full height */}
      <rect x="471" y="211" width="49" height="289" fill="url(#h-stone)" />

      {/* Shrubs */}
      <g fill="#6c8957">
        <circle cx="160" cy="488" r="18" />
        <circle cx="392" cy="492" r="11" fill="#7b9762" />
        <circle cx="545" cy="492" r="13" />
        <circle cx="600" cy="490" r="16" fill="#5d7b4c" />
        <circle cx="668" cy="488" r="20" fill="#7b9762" />
      </g>
    </svg>
  );
}
