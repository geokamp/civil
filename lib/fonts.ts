import { Geologica, Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin", "greek", "cyrillic"], variable: "--font-inter", display: "swap" });
const geologica = Geologica({ subsets: ["latin", "greek", "cyrillic"], variable: "--font-geologica", display: "swap" });

export const fonts = `${inter.variable} ${geologica.variable}`;
