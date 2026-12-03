import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Motion } from "@/components/site/Motion";
import { MOTION_BOOT } from "@/lib/motionBoot";
import { WalletModalProvider } from "@/components/wallet/WalletButton";
import { WalletProvider } from "@/components/wallet/WalletProvider";
import { BRAND } from "@/config/brand";
import { HOME_DESCRIPTION, HOME_TITLE, siteLd } from "@/lib/seo";

// Self-hosted, SIL Open Font License (src/fonts/OFL-*.txt).
const sans = localFont({ src: [{ path: "../fonts/space-grotesk-variable.woff2", weight: "300 700", style: "normal" }], variable: "--font-grotesk", display: "swap" });
const mono = localFont({ src: [{ path: "../fonts/jetbrains-mono-variable.woff2", weight: "100 800", style: "normal" }], variable: "--font-jbm", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.url),
  title: { default: HOME_TITLE, template: `%s | ${BRAND.name}` },
  description: HOME_DESCRIPTION,
  applicationName: BRAND.name,
  // The home page has no pageMeta(), so the X account for its card is set here (child pages set it again in pageMeta).
  ...(BRAND.hasX ? { twitter: { card: "summary_large_image", site: BRAND.xHandle, creator: BRAND.xHandle } } : {}),
};

export const viewport: Viewport = { themeColor: "#030303", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        {/* Motion gate before first paint (only without reduced motion); see components/site/Motion.tsx */}
        <script dangerouslySetInnerHTML={{ __html: MOTION_BOOT }} />
      </head>
      <body>
        <a className="sk-skip" href="#main">
          Skip to content
        </a>
        <JsonLd data={siteLd} />
        <div className="backdrop" aria-hidden="true" />
        <WalletProvider>
          <WalletModalProvider>
            <Motion />
            <div className="shell">
              <SiteHeader />
              <main id="main">{children}</main>
              <SiteFooter />
            </div>
          </WalletModalProvider>
        </WalletProvider>
      </body>
    </html>
  );
}
