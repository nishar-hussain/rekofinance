import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Chivo_Mono } from "next/font/google";
import "./landing.css";
import { THEME_COLORS, themeInitScript } from "../theme";

const instrumentSans = localFont({
  src: "../fonts/instrument-sans.woff2",
  variable: "--font-instrument-sans",
  weight: "400 700",
  display: "swap",
});

const instrumentSerif = localFont({
  src: "../fonts/instrument-serif-italic.woff2",
  variable: "--font-instrument-serif",
  style: "italic",
  weight: "400",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

const chivoMono = Chivo_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-chivo-mono",
  display: "swap",
});

export const metadata: Metadata = {
  icons: { icon: "/brand/reko-icon.png", apple: "/brand/reko-icon.png" },
  title: "Reko Finance — Lending, on your terms",
  description:
    "Borrow USDT against tokenized stocks on Ink Mainnet. Keep your stock exposure while session limits follow US market hours.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${instrumentSans.variable} ${instrumentSerif.variable} ${chivoMono.variable}`}
    >
      <head>
        <meta id="blue-theme-color" name="theme-color" content={THEME_COLORS.light} suppressHydrationWarning />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body id="top">{children}</body>
    </html>
  );
}
