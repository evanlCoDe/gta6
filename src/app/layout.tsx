import type { Metadata, Viewport } from "next";
import { AccountProvider } from "@/components/sites/gtgta/AccountProvider";
import { FreeTrialTimer } from "@/components/sites/gtgta/FreeTrialTimer";
import { PlatformStateProvider } from "@/components/platform/PlatformState";
import "./site.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const homePath = `${basePath}/`;
const previewTitle = "GTA 6 Free Trial";
const previewDescription =
  "Play a five-hour trial of the open-world browser sandbox.";
const socialPreviewImage =
  "https://evanlcode.github.io/gta6/assets/social-sharing-preview.png";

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
        url: socialPreviewImage,
        type: "image/png",
        width: 1280,
        height: 720,
        alt: "The GTA VI logo with Jason and Lucia at a sunset waterfront.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: previewTitle,
    description: previewDescription,
    images: [
      {
        url: socialPreviewImage,
        alt: "The GTA VI logo with Jason and Lucia at a sunset waterfront.",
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
        <PlatformStateProvider>
          <AccountProvider>
            <FreeTrialTimer>{children}</FreeTrialTimer>
          </AccountProvider>
        </PlatformStateProvider>
      </body>
    </html>
  );
}
