import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./themes.css";
import "./charts.css";
import "./controls.css";
import "./layout-fixes.css";
import "./callout.css";
import "./features.css";
import { APP_NAME } from "@/lib/config";
export const metadata: Metadata = {
  title: APP_NAME + " · Your money, in focus",
  description:
    "A calmer way to track spending, plan your month, and keep your financial records safe.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8f7" },
    { media: "(prefers-color-scheme: dark)", color: "#141e19" },
  ],
};
// Applies saved language, light/dark and colour theme before the first paint (no flash).
const PREPAINT = `try{var p=JSON.parse(localStorage.getItem('pem-display')||'{}'),d=document.documentElement;d.dataset.theme=p.theme==='system'||!p.theme?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):p.theme;d.dataset.palette=/^(evergreen|ocean|indigo|amber|graphite|rose)$/.test(p.palette||'')?p.palette:'evergreen';d.lang=p.language||'en';d.dir=p.language==='ar'?'rtl':'ltr'}catch(e){}`;
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-palette="evergreen" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREPAINT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
