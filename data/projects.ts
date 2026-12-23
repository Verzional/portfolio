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
    title: "Conch",
    categories: ["TOOLS"],
    layout: "landscape",
    images: [
      "/images/projects/conch/abyss.webp",
      "/images/projects/conch/pearl.webp",
    ],
    desc: "A native macOS terminal organized around workspace containers, split panes, and persistent session restore. Keeps background shells alive alongside a docked input bar and live Git status.",
    techStack: [
      "Swift 6",
      "SwiftUI",
      "AppKit",
      "libghostty",
      "SQLite",
      "Sparkle",
    ],
    liveUrl: "https://github.com/Verzional/conch/releases",
    githubUrl: "https://github.com/Verzional/conch",
  },
  {
    id: "2",
    title: "13th NPLC CP",
    categories: ["WEB"],
    images: [
      "/images/projects/nplc-cp/editor.webp",
      "/images/projects/nplc-cp/problems.webp",
      "/images/projects/nplc-cp/leaderboard.webp",
    ],
    desc: "Competitive programming platform with sandboxed code execution, automated test evaluation, and real-time leaderboards. Includes full admin tooling for problem authoring, test cases, and contest management.",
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
    id: "3",
    title: "Alcove",
    categories: ["MOBILE"],
    layout: "landscape",
    images: [
      "/images/projects/alcove/home.webp",
      "/images/projects/alcove/dashboard.webp",
      "/images/projects/alcove/lighting.webp",
      "/images/projects/alcove/rearrange.webp",
    ],
    desc: "Gamified iPadOS interior design app pairing live room scanning with a 4-stage spatial design curriculum. Features 1:1 AR walkthroughs, interactive furniture placement, and compass-based daylight simulation.",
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
    id: "4",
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
    id: "5",
    title: "Vexel",
    categories: ["WEB"],
    images: [
      "/images/projects/vexel/home.webp",
      "/images/projects/vexel/dashboard.webp",
      "/images/projects/vexel/rubric.webp",
    ],
    desc: "Automated PDF grading platform built around custom rubrics and AI-assisted evaluation. Extracts submission text, computes weighted criterion scores, and generates structured written feedback.",
    techStack: [
      "PHP",
      "Laravel 12",
      "Google Gemini",
      "MySQL",
      "PDF Parser",
      "Tailwind CSS",
      "Alpine.js",
    ],
    githubUrl: "https://github.com/Verzional/Vexel",
  },
  {
    id: "6",
    title: "agy-statusline",
    categories: ["TOOLS"],
    images: ["/images/projects/agy-statusline/preview.svg"],
    desc: "Cross-platform terminal statusline for Antigravity CLI on macOS, Linux, and Windows. Parses active session state to render live model usage, quota limits, subagent activity, and context tokens.",
    techStack: ["Go 1.22", "Cross-Platform CLI"],
    liveUrl: "https://github.com/Verzional/agy-statusline/releases",
    githubUrl: "https://github.com/Verzional/agy-statusline",
  },
  {
    id: "7",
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
    id: "8",
    title: "Astrocat",
    categories: ["MOBILE", "GAMES"],
    images: [
      "/images/projects/astrocat/splash.webp",
      "/images/projects/astrocat/gameplay.webp",
      "/images/projects/astrocat/menu.webp",
    ],
    desc: "Real-time multiplayer vertical platformer for iOS. Features peer-to-peer racing, procedural moving hazards, and physics-driven vertical traversal.",
    techStack: ["Swift", "SwiftUI", "SpriteKit", "GameKit", "GameplayKit"],
    liveUrl: "https://testflight.apple.com/join/hUX7gCqu",
    githubUrl: "https://github.com/Verzional/Astrocat",
  },
  {
    id: "9",
    title: "CryptoNotch",
    categories: ["TOOLS"],
    images: [
      "/images/projects/cryptonotch/demo.webp",
      "/images/projects/cryptonotch/expanded.webp",
    ],
    desc: "macOS menu-bar utility integrating live crypto tickers directly into the MacBook notch and external displays. Aggregates real-time feeds from Binance, Coinbase, and Kraken with automatic updates.",
    techStack: ["Swift", "SwiftUI", "AppKit", "WebSockets", "Sparkle 2"],
    liveUrl: "https://github.com/Verzional/CryptoNotch/releases",
    githubUrl: "https://github.com/Verzional/CryptoNotch",
  },
  {
    id: "10",
    title: "SpotSheet",
    categories: ["TOOLS"],
    layout: "portrait",
    images: [
      "/images/projects/spot-sheet/cue-sheet.webp",
      "/images/projects/spot-sheet/vibe-search.webp",
      "/images/projects/spot-sheet/history.webp",
    ],
    desc: "Always-on-top desktop sound design companion for Soundly Cloud. Turns freeform text, images, or reference audio into layered SFX, foley, and background tags with direct search dispatch and clipboard fallback.",
    techStack: [
      "TypeScript",
      "Rust",
      "Tauri v2",
      "React 19",
      "Google Gemini",
      "SQLite",
      "Tailwind CSS v4",
      "Vite 8",
    ],
    liveUrl: "https://github.com/Verzional/spot-sheet/releases",
    githubUrl: "https://github.com/Verzional/spot-sheet",
  },
  {
    id: "11",
    title: "IMT SU Hub",
    categories: ["WEB"],
    images: [
      "/images/projects/imt-su/home.webp",
      "/images/projects/imt-su/about.webp",
      "/images/projects/imt-su/achievements.webp",
    ],
    desc: "The official web portal for the Information & Multimedia Technology Student Union. Powers departmental achievement archives, event scheduling, and social initiatives with smooth animations and authenticated content pipelines.",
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
    id: "12",
    title: "Polyfuse",
    categories: ["GAMES", "MOBILE"],
    images: [
      "/images/projects/polyfuse/gameplay.webp",
      "/images/projects/polyfuse/game-over.webp",
      "/images/projects/polyfuse/menu.webp",
    ],
    desc: "Isometric 3-axis grid puzzle game for iOS. Combines geometric piece placement, line-clearing combos, tactile haptics, and custom particle effects.",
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
    id: "13",
    title: "Count Downcula",
    categories: ["GAMES"],
    images: [
      "/images/projects/count-downcula/gameplay.webp",
      "/images/projects/count-downcula/shop.webp",
      "/images/projects/count-downcula/menu.webp",
    ],
    desc: "1v1 2D boss-rush arena fighter built around timed parries and between-round upgrades. Features multi-phase boss encounters and responsive state-driven gameplay.",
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
    id: "14",
    title: "Singaplan",
    categories: ["MOBILE"],
    images: [
      "/images/projects/singaplan/itinerary.webp",
      "/images/projects/singaplan/search.webp",
      "/images/projects/singaplan/districts.webp",
    ],
    desc: "Offline-first iOS itinerary planner generating day-by-day Singapore routes by interest, pace, and district. Persists trips locally on device for instant access without a network connection.",
    techStack: ["Swift", "SwiftUI", "SwiftData"],
    githubUrl: "https://github.com/Verzional/Singaplan",
  },
  {
    id: "15",
    title: "12th NPLC VN",
    categories: ["GAMES"],
    images: [
      "/images/projects/12th-nplc-vn/dialogue.webp",
      "/images/projects/12th-nplc-vn/login.webp",
    ],
    desc: "Web-based visual novel built for the 12th NPLC competition. Delivers branching narrative paths with server-persisted progress synced to live team rally standings.",
    techStack: ["C#", "Unity WebGL", "PHP", "Laravel", "MySQL"],
  },
];
