/* eslint-disable @next/next/no-img-element -- drawn into a PNG at build time, not a web page */
import { readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

// Home-screen icon for iPhone and iPad (/apple-touch-icon.png), drawn from app/icon.svg.
export const dynamic = "force-static";

const logo = `data:image/svg+xml;base64,${readFileSync(path.join(process.cwd(), "app/icon.svg")).toString("base64")}`;

export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#f7f7f5" }}>
        <img src={logo} width={180} height={180} alt="" />
      </div>
    ),
    { width: 180, height: 180 },
  );
}
