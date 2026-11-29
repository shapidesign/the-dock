import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Azeret_Mono } from "next/font/google";
import "./globals.css";

const graphikHlar = localFont({
  src: [
    {
      path: "./fonts/GraphikHLAR-VF.ttf",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "./fonts/GraphikItalicHLAR-VF.ttf",
      weight: "100 900",
      style: "italic",
    },
  ],
  variable: "--font-dock-sans",
  display: "swap",
});

const azeretMono = Azeret_Mono({
  variable: "--font-dock-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "הנמל · THE DOCK — קטלוג השראה ומטען חזותי",
  description:
    "מסוף מכולות אישי להשראה חזותית, מכולות עיצוב, ציטוטים, ספרים, קישורים ויוצרים מועדפים · Personal Cargo Bay & Visual Catalog",
  applicationName: "הנמל · The Dock",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "הנמל · The Dock",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#090A0C",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="he"
      dir="rtl"
      className={`${graphikHlar.variable} ${azeretMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-dvh bg-[var(--harbor-bg)] text-[var(--harbor-ink)] selection:bg-[var(--signal-buoy)] selection:text-[#090A0C]">
        <a
          href="#cargo-bay-main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-[200] focus:rounded-lg focus:bg-[var(--signal-buoy)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-[#090A0C]"
        >
          דלג לרציף המטען · Skip to Cargo Bay
        </a>
        {children}
      </body>
    </html>
  );
}
