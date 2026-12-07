import type { Metadata, Viewport } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { InstallPrompt } from "@/components/InstallPrompt";
import { SyncOnReconnect } from "@/components/SyncOnReconnect";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Stock RSBB",
  description: "Aplikasi manajemen stok dan stock opname",
  manifest: "/manifest.json",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Stock RSBB",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2f3" },
    { media: "(prefers-color-scheme: dark)", color: "#071214" },
  ],
};

// Runs before first paint so the saved theme (or the system one) and the
// saved sidebar state are applied without a flash or layout jump.
const themeScript = `(function(){try{var h=document.documentElement;var t=localStorage.getItem("theme");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;h.classList.toggle("dark",d);if(localStorage.getItem("sidebar")==="collapsed")h.dataset.sidebar="collapsed"}catch(e){}})()`;

// Phones and tablets must install the app before using it. Marks <html> before
// first paint (like the theme above) so InstallPrompt's gate shows with no
// flash of the page. On by default in production; set
// NEXT_PUBLIC_REQUIRE_PWA=false (and rebuild) to switch it off, or =true to try
// it in development.
const requireInstall =
  process.env.NEXT_PUBLIC_REQUIRE_PWA === "true" ||
  (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_REQUIRE_PWA !== "false");
const gateScript = `(function(){try{var n=navigator;var m=/Android|iPhone|iPad|iPod|Mobile/i.test(n.userAgent)||(n.platform==="MacIntel"&&n.maxTouchPoints>1);var s=["standalone","fullscreen","minimal-ui"].some(function(d){return matchMedia("(display-mode: "+d+")").matches})||n.standalone===true;if(m&&!s)document.documentElement.setAttribute("data-install-gate","")}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${jakarta.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {requireInstall && <script dangerouslySetInnerHTML={{ __html: gateScript }} />}
      </head>
      <body className="min-h-full flex flex-col">
        <SyncOnReconnect />
        {children}
        <InstallPrompt />
      </body>
    </html>
  );
}
