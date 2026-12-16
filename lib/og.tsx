/* eslint-disable @next/next/no-img-element -- drawn into a PNG at build time, not a web page */
import { readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

// Link-preview cards (1200×630 PNG), drawn at build time from the site's own content.
export const ogSize = { width: 1200, height: 630 };


const fontDir = path.join(process.cwd(), "node_modules/@fontsource/ibm-plex-sans/files");
// The renderer keeps one font per name and weight, so Latin and Greek need different names.
const font = (subset: "latin" | "greek", weight: 400 | 500) => ({
  name: subset === "latin" ? "Plex" : "PlexGreek",
  data: readFileSync(path.join(fontDir, `ibm-plex-sans-${subset}-${weight}-normal.woff`)),
  weight,
  style: "normal" as const,
});
const fonts = [font("latin", 400), font("latin", 500), font("greek", 400), font("greek", 500)];
const logo = `data:image/svg+xml;base64,${readFileSync(path.join(process.cwd(), "app/icon.svg")).toString("base64")}`;

type Card = { name: string; heading: string; detail: string };

export function ogCard({ name, heading, detail }: Card) {
  const big = heading.length > 42 ? 60 : 76;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#f7f7f5", color: "#1f2328", fontFamily: "Plex, PlexGreek" }}>
        <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "space-between", padding: "72px 80px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <img src={logo} width={72} height={72} alt="" />
            <div style={{ fontSize: 30, fontWeight: 500 }}>{name}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontSize: big, fontWeight: 500, lineHeight: 1.05, letterSpacing: "-0.03em", maxWidth: 1000 }}>{heading}</div>
            <div style={{ fontSize: 32, color: "#5f666d" }}>{detail}</div>
          </div>
        </div>
        <div style={{ display: "flex", height: 16, background: "#1e3a8a" }} />
      </div>
    ),
    { ...ogSize, fonts },
  );
}
