import { Cairo, Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";

export const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-cairo",
  display: "swap",
});

export const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
  // Only English pages use it: don't force-download it on Arabic (default) pages.
  // The browser still fetches it on demand as soon as CSS needs it.
  preload: false,
});

export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-cormorant",
  display: "swap",
  // Decorative eyebrow only: load on demand instead of competing with the hero image.
  preload: false,
});

export const fontVariables = `${cairo.variable} ${jakarta.variable} ${cormorant.variable}`;
