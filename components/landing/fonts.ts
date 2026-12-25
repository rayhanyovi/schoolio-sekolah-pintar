import localFont from "next/font/local";

// Self-hosted, so neither builds nor visitors need Google Fonts. Licences are
// next to the files: GABARITO-OFL.txt and OFL.txt.

// Headlines and big numbers.
const gabarito = localFont({
  src: "../../public/fonts/gabarito-latin.woff2",
  weight: "400 900",
  display: "swap",
  variable: "--font-gabarito",
});

const jakarta = localFont({
  src: "../../public/fonts/plus-jakarta-sans-latin.woff2",
  weight: "400 800",
  display: "swap",
  variable: "--font-jakarta",
});

export const landingFonts = `${gabarito.variable} ${jakarta.variable}`;
