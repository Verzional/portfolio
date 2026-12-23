import {
  Layers,
  Globe,
  Smartphone,
  Wrench,
  Gamepad2,
  type LucideIcon,
} from "lucide-react";

export type ProjectCategory = "WEB" | "MOBILE" | "TOOLS" | "GAMES";
export type ProjectLayout = "portrait" | "landscape";

export interface ProjectCategoryItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

export interface Project {
  id: string;
  title: string;
  categories: ProjectCategory[];
  layout?: ProjectLayout;
  images: string[];
  desc: string;
  techStack: string[];
  liveUrl?: string;
  githubUrl?: string;
}

/**
 * Determine whether a project's detail view should use the portrait phone layout.
 */
export function isPortraitProject(project: Project): boolean {
  if (project.layout) {
    return project.layout === "portrait";
  }
  return project.categories.includes("MOBILE");
}

export const projectCategories: ProjectCategoryItem[] = [
  { id: "ALL", label: "ALL", icon: Layers },
  { id: "WEB", label: "WEB", icon: Globe },
  { id: "MOBILE", label: "MOBILE", icon: Smartphone },
  { id: "TOOLS", label: "TOOLS", icon: Wrench },
  { id: "GAMES", label: "GAMES", icon: Gamepad2 },
];

export const projectsData: Project[] = [
  {
    id: "1",
    title: "13th NPLC CP",
    categories: ["WEB"],
    images: [
      "/images/projects/nplc-cp/editor.webp",
      "/images/projects/nplc-cp/problems.webp",
      "/images/projects/nplc-cp/leaderboard.webp",
    ],
    desc: "A web platform for running programming contests where participants submit code, get automatic test results, and track live rankings. Built with sandboxed Judge0 execution, live WebSocket updates, and admin tools for managing problems and users.",
    techStack: [
      "TypeScript",
      "Next.js 15 (App Router)",
      "Judge0",
      "Soketi",
      "PostgreSQL",
      "Prisma",
      "NextAuth v4",
      "Tailwind CSS v4",
      "Docker",
    ],
    githubUrl: "https://github.com/IMT-SU-25-26/13th-NPLC-CP",
  },
  {
    id: "2",
    title: "Alcove",
    categories: ["MOBILE"],
    layout: "landscape",
    images: [
      "/images/projects/alcove/home.webp",
      "/images/projects/alcove/dashboard.webp",
      "/images/projects/alcove/lighting.webp",
      "/images/projects/alcove/rearrange.webp",
    ],
    desc: "A gamified interior design learning app for iPadOS where users scan real rooms and work through a 4-stage spatial design curriculum. Includes a 1:1 AR walkthrough, furniture rearranging, and compass-based daylight simulation.",
    techStack: [
      "Swift 6",
      "SwiftUI",
      "RealityKit",
      "ARKit",
      "RoomPlan",
      "Google Gemini",
      "SwiftData",
    ],
    liveUrl: "https://testflight.apple.com/join/aRNgbs5r",
    githubUrl: "https://github.com/M7-C5/alcove",
  },
  {
    id: "3",
    title: "C-Think",
    categories: ["WEB"],
    images: [
      "/images/projects/c-think/mobile.webp",
      "/images/projects/c-think/scan.webp",
      "/images/projects/c-think/contest.webp",
    ],
    desc: "A real-time logic competition platform supporting live multi-station tracking, automated scoring, and instant leaderboard synchronization. Includes camera-based QR station check-in verification and multi-tier role access for judges, admins, and teams.",
    techStack: [
      "TypeScript",
      "Next.js 16 (App Router)",
      "PostgreSQL",
      "Prisma",
      "Pusher",
      "Soketi",
      "Auth.js v5",
      "Tailwind CSS v4",
      "shadcn/ui",
      "Zod",
      "Cloudinary",
    ],
    githubUrl: "https://github.com/Verzional/C-Think",
  },
  {
    id: "4",
    title: "Vexel",
    categories: ["WEB"],
    images: [
      "/images/projects/vexel/home.webp",
      "/images/projects/vexel/dashboard.webp",
      "/images/projects/vexel/rubric.webp",
    ],
    desc: "A web app that helps teachers grade student PDF assignments using custom rubrics and Google Gemini 2.5 Flash. It extracts text from submissions, calculates weighted scores per criterion, and generates written feedback.",
    techStack: [
      "PHP",
      "Laravel 12",
      "Google Gemini 2.5 Flash",
      "MySQL",
      "PDF Parser",
      "Tailwind CSS",
      "Alpine.js",
    ],
    githubUrl: "https://github.com/Verzional/Vexel",
  },
  {
    id: "5",
    title: "agy-statusline",
    categories: ["TOOLS"],
    images: ["/images/projects/agy-statusline/preview.svg"],
    desc: "A lightweight Go terminal statusline for Antigravity CLI on macOS, Linux, and Windows. It reads active session info to show model usage, quota limits, subagent activity, and context tokens in real time.",
    techStack: ["Go 1.22", "Cross-Platform CLI"],
    liveUrl: "https://github.com/Verzional/agy-statusline/releases",
    githubUrl: "https://github.com/Verzional/agy-statusline",
  },
  {
    id: "6",
    title: "Hackfest 2026",
    categories: ["WEB"],
    images: [
      "/images/projects/hackfest/home.webp",
      "/images/projects/hackfest/submissions.webp",
      "/images/projects/hackfest/guidelines.webp",
    ],
    desc: "The official competition portal and event platform for Ciputra University's Hackfest 2026. Powers team registration, UI/UX and Hackathon track submissions, finalist workflows, and a Q&A discussion board with role-based admin controls.",
    techStack: [
      "TypeScript",
      "Next.js 16 (App Router)",
      "PostgreSQL",
      "Prisma",
      "NextAuth v4",
      "Tailwind CSS v4",
      "OGL",
      "Zod",
      "Cloudinary",
      "Docker",
    ],
    githubUrl: "https://github.com/IMT-SU-25-26/hackfest",
  },
  {
    id: "7",
    title: "Astrocat",
    categories: ["MOBILE", "GAMES"],
    images: [
      "/images/projects/astrocat/splash.webp",
      "/images/projects/astrocat/gameplay.webp",
      "/images/projects/astrocat/menu.webp",
    ],
    desc: "A real-time multiplayer vertical platformer for iOS where players race upward through moving hazards. Uses GameKit for peer-to-peer matches and SpriteKit for 2D physics.",
    techStack: ["Swift", "SwiftUI", "SpriteKit", "GameKit", "GameplayKit"],
    liveUrl: "https://testflight.apple.com/join/hUX7gCqu",
    githubUrl: "https://github.com/Verzional/Astrocat",
  },
  {
    id: "8",
    title: "CryptoNotch",
    categories: ["TOOLS"],
    images: [
      "/images/projects/cryptonotch/demo.webp",
      "/images/projects/cryptonotch/expanded.webp",
    ],
    desc: "A macOS menu-bar utility that displays live crypto prices inside the MacBook camera notch and on external monitors. It streams real-time market data from Binance, Coinbase, and Kraken over WebSockets and supports Homebrew and Sparkle auto-updates.",
    techStack: ["Swift", "SwiftUI", "AppKit", "WebSockets", "Sparkle 2"],
    liveUrl: "https://github.com/Verzional/CryptoNotch/releases",
    githubUrl: "https://github.com/Verzional/CryptoNotch",
  },
  {
    id: "9",
    title: "IMT SU Hub",
    categories: ["WEB"],
    images: [
      "/images/projects/imt-su/home.webp",
      "/images/projects/imt-su/about.webp",
      "/images/projects/imt-su/achievements.webp",
    ],
    desc: "The official web portal for the Information & Multimedia Technology Student Union. Powers departmental achievement archives, event scheduling, and social initiatives with smooth GSAP animations and authenticated content pipelines.",
    techStack: [
      "TypeScript",
      "Next.js 15 (App Router)",
      "PostgreSQL",
      "Prisma",
      "NextAuth v4",
      "Tailwind CSS v4",
      "GSAP",
      "Zod",
      "Cloudinary",
    ],
    githubUrl: "https://github.com/IMT-SU-25-26/Web-Main",
  },
  {
    id: "10",
    title: "Polyfuse",
    categories: ["GAMES", "MOBILE"],
    images: [
      "/images/projects/polyfuse/gameplay.webp",
      "/images/projects/polyfuse/game-over.webp",
      "/images/projects/polyfuse/menu.webp",
    ],
    desc: "An iOS isometric puzzle game where players place geometric shapes on a 3-axis grid to clear lines and chain combos. Built with Unity 6 and URP with touch input, haptics, and particle effects.",
    techStack: [
      "C#",
      "Unity 6",
      "Universal Render Pipeline (URP)",
      "Isometric Grid Engine",
      "Unity Input System",
      "Core Haptics",
    ],
    githubUrl: "https://github.com/Verzional/Polyfuse",
  },
  {
    id: "11",
    title: "Count Downcula",
    categories: ["GAMES"],
    images: [
      "/images/projects/count-downcula/gameplay.webp",
      "/images/projects/count-downcula/shop.webp",
      "/images/projects/count-downcula/menu.webp",
    ],
    desc: "A 1v1 2D boss-rush arena fighter where players duel enemies with timed parries and upgrades between rounds. Built with Unity 6 and a finite state machine for player and boss behavior.",
    techStack: [
      "C#",
      "Unity 6",
      "2D Universal Render Pipeline (URP)",
      "Finite State Machine (FSM)",
      "Unity Input System",
    ],
    liveUrl: "https://verzional.itch.io/count-downcula",
  },
  {
    id: "12",
    title: "Singaplan",
    categories: ["MOBILE"],
    images: [
      "/images/projects/singaplan/itinerary.webp",
      "/images/projects/singaplan/search.webp",
      "/images/projects/singaplan/districts.webp",
    ],
    desc: "An iOS travel planner that builds Singapore day-by-day itineraries based on your interests, pace, and chosen districts. Saves trips offline on the device so you can browse plans without a connection.",
    techStack: ["Swift", "SwiftUI", "SwiftData"],
    githubUrl: "https://github.com/Verzional/Singaplan",
  },
  {
    id: "13",
    title: "12th NPLC VN",
    categories: ["GAMES"],
    images: [
      "/images/projects/12th-nplc-vn/dialogue.webp",
      "/images/projects/12th-nplc-vn/login.webp",
    ],
    desc: "A web-based visual novel built for the 12th NPLC competition with branching story paths and dialogue choices. Saves player progress on the backend based on each team's live rally performance.",
    techStack: ["C#", "Unity WebGL", "PHP", "Laravel", "MySQL"],
  },
];
