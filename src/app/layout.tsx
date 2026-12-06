import type { Metadata, Viewport } from "next";
import { AccountProvider } from "@/components/sites/gtgta/AccountProvider";
import { FreeTrialTimer } from "@/components/sites/gtgta/FreeTrialTimer";
import "./site.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const homePath = `${basePath}/`;
const previewTitle = "GTA 6 Free Trial";
const previewDescription =
  "Play a five-hour free trial of GTA 6 Raw Files Untextured sandbox in your browser. No Downloads required. Rockstar® Verified. PlayStation® Verified. ";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ),
  title: previewTitle,
  description: previewDescription,
  authors: [{ name: "Aziz Bellily", url: "https://github.com/nigwyz" }],
  alternates: { canonical: homePath },
  manifest: `${basePath}/launch.webmanifest`,
  icons: {
    icon: [
      {
        url: `${basePath}/favicon.ico`,
        type: "image/x-icon",
        sizes: "16x16 32x32 48x48 64x64 128x128 256x256",
      },
    ],
    apple: [
      {
        url: `${basePath}/assets/apple-touch-icon-inset.png?v=ac77843ad4`,
        sizes: "180x180",
      },
    ],
  },
  openGraph: {
    type: "website",
    siteName: "GTA 6 Free Trial",
    url: homePath,
    title: previewTitle,
    description: previewDescription,
    images: [
      {
        url: `${basePath}/assets/GTGTA-graph.png`,
        type: "image/png",
        width: 1200,
        height: 630,
        alt: "A player climbs into a jet outside a hangar beneath the Grand Theft GTA logo. Play for free!",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: previewTitle,
    description: previewDescription,
    images: [
      {
        url: `${basePath}/assets/GTGTA-graph.png`,
        alt: "A player climbs into a jet outside a hangar beneath the Grand Theft GTA logo. Play for free!",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#15101c",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="loading-fonts">
      <head>
        <link
          rel="preload"
          href={`${basePath}/assets/barlow-condensed-500.woff2`}
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href={`${basePath}/assets/kumbh-sans.woff2`}
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <AccountProvider>
          <FreeTrialTimer />
          {children}
        </AccountProvider>
      </body>
    </html>
  );
}
