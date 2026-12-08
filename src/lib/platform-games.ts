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
  welcomePreview?: boolean;
  edition?: string;
  standalone?: boolean;
  launchErrorPath?: string;
  sessionProtocol?: "among-us" | "escape-room";
  media?: {
    path: string;
    credit?: string;
    images: readonly { file: string; description: string }[];
  };
  devices: readonly string[];
  keyboard: boolean;
  controller: boolean;
  input: string;
};

export type PlatformGameId = "gta6-free-trial" | "among-us" | "minecraft" | "escape-room" | "mountain-drift" | "metro-rush" | "smash-hit" | "fall-guys" | "crossy-road";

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
    devices: ["Mac", "Windows", "Linux", "iPad"],
    keyboard: true,
    controller: true,
    input: "Keyboard and mouse recommended",
  },
  {
    id: "among-us",
    sessionProtocol: "among-us",
    title: "Among Us",
    edition: "Among Us (Browser Edition)",
    description: "Explore a spaceship, complete tasks, uncover hidden Impostors, and survive intense emergency meetings. Play as a randomly assigned Crewmate or Impostor alongside other players in an online multi-player match.",
    cover: `${basePath}/assets/among-us/logo.webp`,
    background: `${basePath}/assets/among-us/background.jpg`,
    genre: "Social Deduction",
    launchPath: `${basePath}/among-us/loading.html`,
    available: true,
    welcomePreview: true,
    standalone: true,
    devices: ["Desktop"],
    keyboard: true,
    controller: false,
    input: "Keyboard and mouse",
    media: {
      path: `${basePath}/assets/among-us/`,
      images: [
        { file: "amongmedia1.webp", description: "Crewmate role reveal" },
        { file: "amongmedia2.jpg", description: "Crewmates gathering in a hallway" },
        { file: "amongmedia3.webp", description: "A crewmate approaching a task in Storage" },
        { file: "amongmedia4.webp", description: "Players gathered in the lobby" },
        { file: "amongmedia5.webp", description: "An Impostor encounter" },
      ],
    },
  },
  {
    id: "minecraft",
    title: "Minecraft",
    edition: "Minecraft (Browser Edition)",
    description: "Explore a vast 3D block world, mine resources, build incredible structures, and unleash your creativity in Minecraft, playable directly in your browser.",
    cover: `${basePath}/assets/minecraft/logo.png`,
    background: `${basePath}/assets/minecraft/jungle-sunset.png`,
    genre: "Open-world sandbox",
    launchPath: `${basePath}/minecraft/loading.html`,
    available: true,
    welcomePreview: true,
    standalone: true,
    devices: ["Desktop"],
    keyboard: true,
    controller: false,
    input: "Keyboard and mouse recommended",
    media: {
      path: `${basePath}/assets/minecraft/`,
      images: [
        { file: "cherry-grove.png", description: "Pink cherry trees around a river and hillside build" },
        { file: "grassy-coast.png", description: "A grassy shoreline with an axe in the foreground" },
        { file: "riverside-sunset.png", description: "Wooden steps beside a river at sunset" },
        { file: "underwater-ravine.png", description: "An underwater ravine lit by a glowing block" },
        { file: "windmill.png", description: "A stone windmill beside a wheat field" },
        { file: "pumpkin-field.png", description: "Pumpkins in a grassy field below a mountain" },
        { file: "cottage-sunset.png", description: "A wooden cottage and garden at sunset" },
      ],
    },
  },
  {
    id: "escape-room",
    title: "Escape Room: The Lost Archive",
    description: "You are inside a locked archive. Find hidden clues, solve the locks, restore power and unlock the exit.",
    cover: `${basePath}/assets/escape-room/logo.webp`,
    background: `${basePath}/assets/escape-room/background.webp`,
    genre: "Puzzle",
    launchPath: `${basePath}/escape-room/game.html`,
    available: true,
    welcomePreview: true,
    standalone: true,
    sessionProtocol: "escape-room",
    devices: ["Desktop", "Touchscreen"],
    keyboard: true,
    controller: false,
    input: "Keyboard and mouse or touch controls",
    media: {
      path: `${basePath}/assets/escape-room/`,
      images: [
        { file: "escapemedia1.jpeg", description: "Wood-paneled train corridor" },
        { file: "escapemedia2.jpeg", description: "Study with a tall moonlit window" },
        { file: "escapemedia3.jpeg", description: "Candlelit library and desk" },
        { file: "escapemedia4.webp", description: "Book-lined room with a dark wooden counter" },
        { file: "escapemedia5.jpeg", description: "Archive desk and symbol-marked lockbox" },
      ],
    },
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
    welcomePreview: true,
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
    welcomePreview: true,
    standalone: true,
    devices: ["Desktop", "Touchscreen"],
    keyboard: true,
    controller: false,
    input: "Keyboard and touch controls",
    media: {
      path: `${basePath}/assets/metro-rush/`,
      credit: "Subway Surfers reference screenshots · SYBO Games",
      images: [
        { file: "desert-rails.webp", description: "A runner on train roofs approaching a desert saloon" },
        { file: "canal-hoverboard.webp", description: "A hoverboard rider crossing train cars beside a canal" },
        { file: "festival-trains.webp", description: "A runner in a green suit under colorful festival banners" },
        { file: "neon-tracks.webp", description: "A runner collecting coins above neon-lit city tracks" },
      ],
    },
  },
  {
    id: "smash-hit",
    title: "Smash Hit",
    edition: "Smash Hit (Browser Edition)",
    description: "Smash through glass obstacles, collect crystals, and travel through stunning 3D environments. Aim carefully, conserve your metal balls, and see how far you can go.",
    cover: `${basePath}/assets/smash-hit/logo.png`,
    background: `${basePath}/assets/smash-hit/background.png`,
    genre: "Arcade",
    launchPath: `${basePath}/smash-hit/loading.html`,
    available: true,
    welcomePreview: true,
    standalone: true,
    devices: ["Desktop", "Touchscreen"],
    keyboard: true,
    controller: false,
    input: "Mouse and touch controls",
    media: {
      path: `${basePath}/assets/smash-hit/`,
      images: [
        { file: "gameplay.png", description: "Metal balls smashing through a glass obstacle" },
      ],
    },
  },
  {
    id: "fall-guys",
    title: "Fall Guys",
    edition: "Fall Guys (Browser Edition)",
    description:
      "Race through colorful obstacle courses, dodge moving traps, slide across icy platforms, and compete through randomized elimination rounds to claim the crown!",
    cover: `${basePath}/assets/fall-guys/background.webp`,
    background: `${basePath}/assets/fall-guys/background.webp`,
    genre: "Obstacle course",
    launchPath: `${basePath}/fall-guys/loading.html`,
    available: true,
    welcomePreview: true,
    standalone: true,
    devices: ["Desktop", "Touchscreen"],
    keyboard: true,
    controller: false,
    input: "Keyboard and touch controls",
    media: {
      path: `${basePath}/assets/fall-guys/`,
      images: [
        { file: "media-1.webp", description: "Fall Guys contestants on a colorful circular arena" },
        { file: "media-2.webp", description: "A crowd races up a bright obstacle course" },
        { file: "media-3.webp", description: "Contestants approach the finish line" },
        { file: "media-4.webp", description: "Bean-shaped racers cross a blue finish platform" },
        { file: "media-5.webp", description: "Contestants race through a snowy obstacle course" },
        { file: "media-6.webp", description: "Players dodge obstacles on a colorful elimination round" },
      ],
    },
  },
  {
    id: "crossy-road",
    title: "Crossy Road",
    edition: "Crossy Road (Browser Edition)",
    description:
      "Hop across busy roads, ride floating logs, dodge railway trains, and collect coins in this endless voxel arcade game.",
    cover: `${basePath}/assets/crossy-road/logo.png`,
    background: `${basePath}/assets/crossy-road/background.png`,
    genre: "Arcade",
    launchPath: `${basePath}/crossy-road/loading.html`,
    available: true,
    welcomePreview: true,
    standalone: true,
    media: {
      path: `${basePath}/assets/crossy-road/`,
      images: [
        { file: "media-1.png", description: "A chicken hops past a farm and fence" },
        { file: "media-2.png", description: "Cars and logs create a busy crossing" },
        { file: "media-3.png", description: "A player weaves between cars and train tracks" },
        { file: "media-4.png", description: "Cross a railway while dodging traffic" },
        { file: "media-5.png", description: "Crossy Road title screen with touch controls" },
        { file: "media-6.png", description: "A collection of voxel characters" },
      ],
    },
    devices: ["Desktop", "Touchscreen"],
    keyboard: true,
    controller: false,
    input: "Arrow keys, WASD, swipe, or tap",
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
