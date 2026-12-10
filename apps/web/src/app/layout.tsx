import type { Metadata, Viewport } from "next";
import "./globals.css";
import { themeBootScript } from "@/components/theme-menu";

export const metadata: Metadata = {
  title: { default: "SabiCart: your Instagram & WhatsApp store in 5 minutes", template: "%s · SabiCart" },
  description:
    "Turn your Instagram and WhatsApp into a real online store. Product links, delivery fees and checkout. By Sabi Hustle.",
};

export const viewport: Viewport = { themeColor: "#0A1628" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: sets light or dark before the page draws */}
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Archivo:wght@800&display=swap"
        />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
