import type { Metadata } from "next";
import "./globals.css";
import { APP_NAME } from "@/lib/config";
export const metadata: Metadata = {
  title: APP_NAME + " · Your money, in focus",
  description:
    "A calmer way to track spending, plan your month, and keep your financial records safe.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var p=JSON.parse(localStorage.getItem('pem-display')||'{}');document.documentElement.dataset.theme=p.theme==='system'||!p.theme?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):p.theme;document.documentElement.lang=p.language||'en';document.documentElement.dir=p.language==='ar'?'rtl':'ltr'}catch(e){}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
