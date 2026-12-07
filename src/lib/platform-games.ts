import { FREE_TRIAL_DURATION_MS } from "./free-trial";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export type PlatformGame = {
  id: PlatformGameId;
  title: string;
  description: string;
  cover: string;
  background: string;
  developer?: string;
  genre: string;
  launchPath: string;
  available: boolean;
  featured?: boolean;
  standalone?: boolean;
  launchErrorPath?: string;
  media?: {
    path: string;
    credit?: string;
    images: readonly { file: string; description: string }[];
  };
  trialDurationMs?: number;
  devices: readonly string[];
  keyboard: boolean;
  controller: boolean;
  input: string;
};

export type PlatformGameId = "gta6-free-trial" | "mountain-drift" | "metro-rush";

export const platformGames: readonly PlatformGame[] = [
  {
    id: "gta6-free-trial",
    title: "GTA 6 Free Trial",
    description:
      "An open-world browser sandbox inspired by Grand Theft Auto VI.",
    cover: `${basePath}/assets/cover.webp`,
    background: `${basePath}/assets/console-jason-lucia-beach.webp`,
    genre: "Open-world sandbox",
    launchPath: `${basePath}/play/`,
    available: true,
    featured: true,
    trialDurationMs: FREE_TRIAL_DURATION_MS,
    devices: ["Mac", "Windows", "Linux", "iPad"],
    keyboard: true,
    controller: true,
    input: "Keyboard and mouse recommended",
  },
  {
    id: "mountain-drift",
    title: "Mountain Drift",
    description: "Drift through stunning Japanese mountain roads, earn cash, unlock powerful cars, and customize your ride in this immersive 3D browser game. Contains sudden horror imagery and startling sounds.",
    cover: `${basePath}/assets/mountain-drift/icon.png`,
    background: `${basePath}/assets/mountain-drift/background.png`,
    genre: "Drift racing",
    launchPath: `${basePath}/mountain-drift/loading.html`,
    available: true,
    standalone: true,
    launchErrorPath: `${basePath}/mountain-drift/error.html`,
    devices: ["Desktop", "Touchscreen"],
    keyboard: true,
    controller: false,
    input: "Keyboard and touch controls",
    media: {
      path: `${basePath}/assets/mountain-drift/`,
      credit: "JDM: Japanese Drift Master reference images",
      images: [
        { file: "mountain-chase.jpg", description: "Two cars turning through a shaded mountain pass" },
        { file: "drift-circuit.webp", description: "Yellow and pink cars drifting on a circuit" },
        { file: "village-drive.jpg", description: "A green coupe driving through a village" },
        { file: "curveball.avif", description: "Japanese Drift Master promotional artwork" },
        { file: "gt-r-sunset.jpg", description: "A gray Nissan GT-R on a sunlit street" },
        { file: "green-coupe-night.webp", description: "A green coupe under illuminated storefronts at night" },
      ],
    },
  },
  {
    id: "metro-rush",
    title: "Metro Rush",
    description: "Dash through colorful city tracks, dodge trains and obstacles, collect coins, and unlock power-ups as the speed increases. Challenge yourself to beat your high score in Metro Rush!",
    cover: `${basePath}/assets/metro-rush/logo.png`,
    background: `${basePath}/assets/metro-rush/background.png`,
    genre: "Endless runner",
    launchPath: `${basePath}/metro-rush/loading.html`,
    available: true,
    standalone: true,
    devices: ["Desktop", "Touchscreen"],
    keyboard: true,
    controller: false,
    input: "Keyboard and touch controls",
  },
];

export const platformAssets = {
  name: process.env.NEXT_PUBLIC_PLATFORM_NAME,
  logo: process.env.NEXT_PUBLIC_PLATFORM_LOGO,
  interfaceSounds: `${basePath}/assets/ui`,
  soundtrack: `${basePath}/assets/console-startup.mp3`,
  libraryIcon: `${basePath}/assets/platform-library-outline.png`,
  featuredBadge: `${basePath}/assets/platform-flame-source.png`,
};

export const welcomeBackground = `${basePath}/assets/platform-home-background.png`;

export type PlatformSelection = "welcome" | "library" | PlatformGameId;
