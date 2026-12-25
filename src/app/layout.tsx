import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { SerwistProvider } from "@serwist/turbopack/react";

import { AdvisorUiProvider } from "@/components/app-shell/AdvisorContext";
import { AppFooter } from "@/components/app-shell/AppFooter";
import { GlobalOverlays } from "@/components/app-shell/GlobalOverlays";
import { JsonLd } from "@/components/seo/JsonLd";
import { AppViewportShell } from "@/components/preview/AppViewportShell";
import { SiteNav } from "@/components/SiteNav";
import { UserBootstrap } from "@/components/UserBootstrap";
import {
  organizationSchema,
  websiteSchema,
  buildGraph,
} from "@/lib/seo/schema";
import {
  DEFAULT_OG_IMAGE,
  getSiteUrl,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_SHORT_NAME,
} from "@/lib/seo/site";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  applicationName: SITE_NAME,
  manifest: "/manifest.webmanifest",
  title: {
    default: SITE_NAME,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "ข้อสอบนายช่างโยธา",
    "เตรียมสอบนายช่างโยธา",
    "แนวข้อสอบราชการ",
    "ช่างโยธา",
    "Dechasawat Group",
    "ติวสอบโยธา",
  ],
  authors: [{ name: "Dechasawat Group" }],
  creator: "Dechasawat Group",
  publisher: "Dechasawat Group",
  category: "education",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "th_TH",
    url: "/",
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 1200,
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: SITE_SHORT_NAME,
  },
  icons: {
    icon: [
      { url: "/favicon.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: {
    telephone: false,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#0c4a6e",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      data-viewport="mobile"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-[var(--app-bg)] text-slate-900">
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var d=window.matchMedia('(min-width:768px)').matches?'desktop':'mobile';document.documentElement.dataset.viewport=d;}catch(e){}window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__pwaDeferredPrompt=e;window.dispatchEvent(new Event('pwa-prompt-ready'));});window.addEventListener('appinstalled',function(){window.__pwaDeferredPrompt=null;window.dispatchEvent(new Event('pwa-installed'));});})();",
          }}
        />
        <JsonLd
          data={buildGraph([organizationSchema(), websiteSchema()])}
        />
        <SerwistProvider
          swUrl="/serwist/sw.js"
          /* ปิด SW ตอน dev — กัน cache/compile แทรก navigation ให้หน่วง */
          disable={process.env.NODE_ENV === "development"}
        >
          <AdvisorUiProvider>
            <UserBootstrap />
            <AppViewportShell>
              <Suspense
                fallback={
                  <header className="app-shell-topbar" aria-hidden>
                    <div className="app-shell-topbar-inner" />
                  </header>
                }
              >
                <SiteNav />
              </Suspense>
              <main className="app-main">{children}</main>
              <AppFooter />
              <GlobalOverlays />
            </AppViewportShell>
          </AdvisorUiProvider>
        </SerwistProvider>
      </body>
    </html>
  );
}
