import { IBM_Plex_Sans } from "next/font/google";

// One family for headings and text; its Greek is as complete as its Latin.
const plex = IBM_Plex_Sans({ subsets: ["latin", "greek"], variable: "--font-plex", display: "swap" });

export const fonts = plex.variable;
