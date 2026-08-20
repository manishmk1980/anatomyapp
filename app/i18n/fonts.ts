import { Inter, Noto_Sans_Arabic, Noto_Sans_Devanagari } from "next/font/google";
import type { ScriptGroup } from "./config";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
});

const interCyrillic = Inter({
  variable: "--font-sans",
  subsets: ["cyrillic", "latin"],
  weight: ["400", "500", "600", "700"],
});

const devanagari = Noto_Sans_Devanagari({
  variable: "--font-script",
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700"],
});

const arabic = Noto_Sans_Arabic({
  variable: "--font-script",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
});

const webFonts: Partial<Record<ScriptGroup, { sans: { variable: string }; script?: { variable: string } }>> = {
  latin: { sans: inter },
  cyrillic: { sans: interCyrillic },
  devanagari: { sans: inter, script: devanagari },
  arabic: { sans: inter, script: arabic },
};

/**
 * Chinese, Japanese, and Korean use platform fonts for script glyphs.
 * Inter still loads for Latin UI chrome; CJK fallbacks live in `globals.css`.
 */
const systemFontClass: Partial<Record<ScriptGroup, string>> = {
  sc: "font-stack-sc",
  jp: "font-stack-jp",
  kr: "font-stack-kr",
};

/** Font classes for a script — only this script's faces are requested. */
export function fontClassName(script: ScriptGroup) {
  const system = systemFontClass[script];
  if (system) return `${inter.variable} ${system}`;

  const pair = webFonts[script] ?? webFonts.latin!;
  return [pair.sans.variable, pair.script?.variable].filter(Boolean).join(" ");
}
