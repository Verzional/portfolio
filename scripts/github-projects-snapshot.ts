import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { projectsData, type Project } from "../data/projects";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");
const CONFIG_PATH = path.join(SCRIPT_DIR, "github-sync.config.json");
const PUBLIC_DIR = path.join(REPO_ROOT, "public");
const PROJECT_IMAGES_DIR = path.join(PUBLIC_DIR, "images", "projects");

const MAX_BLOB_BYTES = 256_000;
const GRAPHQL_BATCH_SIZE = 8;
const DEFAULT_LIMIT = 40;
const DEFAULT_README_MAX_CHARS = 1500;
const MAX_EXEC_BUFFER = 16 * 1024 * 1024;
const SAFE_GITHUB_SEGMENT = /^[A-Za-z0-9._-]+$/;
const LOCAL_SCAN_MAX_DEPTH = 4;
const MAX_SWIFT_FILES = 80;
const MAX_SWIFT_HEADER_LINES = 40;
const MAX_SOURCE_SCAN_FILES = 120;

const LOCAL_SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  ".next",
  "build",
  "dist",
  "target",
  "deriveddata",
  "library",
  "temp",
  "obj",
  "pods",
  ".build",
  ".codegraph",
]);

const NOISY_DOC_SEGMENTS = [
  "reference-project",
  "/docs/reference",
  "/examples/",
  "/fixtures/",
  "/vendor/",
];

const NOISE_TECH_TAGS = new Set([
  "imageio",
  "avfoundation",
  "metal",
  "coregraphics",
  "quartzcore",
  "nspanel",
  "combine",
  "usernotifications",
  "observation",
  "unity test framework",
  "qr scanner",
  "ansi / tty",
  "shell scripting",
]);

const LOCKFILE_NAMES = new Set([
  "pnpm-lock.yaml",
  "package-lock.json",
  "yarn.lock",
  "bun.lock",
  "bun.lockb",
  "cargo.lock",
  "go.sum",
  "podfile.lock",
  "composer.lock",
  "poetry.lock",
  "uv.lock",
]);

const SECRET_FILE_EXTENSIONS = new Set([
  ".pbxproj",
  ".pem",
  ".key",
  ".p12",
  ".pfx",
  ".jks",
  ".keystore",
  ".mobileprovision",
]);

export interface SyncConfig {
  owner: string;
  orgs: string[];
  curatedTopic: string;
  ignoreRepos: string[];
  retiredHomepageProjects: string[];
  noLocalRepoProjects: string[];
}

export interface ParsedGithubRepo {
  owner: string;
  name: string;
  fullName: string;
}

export interface DiscoveryRepoInput {
  nameWithOwner: string;
  owner?: string;
  name?: string;
  description?: string | null;
  url: string;
  homepageUrl?: string | null;
  isFork?: boolean;
  isArchived?: boolean;
  isPrivate?: boolean;
  isPinned?: boolean;
  pushedAt?: string | null;
  stargazerCount?: number;
  topics?: string[];
  primaryLanguage?: string | null;
  latestReleaseTag?: string | null;
  hasRelease?: boolean;
}

export interface DiscoveryCandidate {
  fullName: string;
  url: string;
  visibility: "PUBLIC" | "PRIVATE";
  description: string | null;
  homepageUrl: string | null;
  primaryLanguage: string | null;
  topics: string[];
  stargazerCount: number;
  latestReleaseTag: string | null;
  pushedAt: string | null;
  signals: {
    isPinned: boolean;
    hasRelease: boolean;
    hasHomepage: boolean;
    hasDescription: boolean;
    score: number;
  };
}

export interface FilterDiscoveryOptions {
  existingFullNames: Set<string>;
  ignoreRepos: Set<string>;
  selfRepoFullName?: string;
  owner: string;
}

export interface RepoManifestBlobs {
  packageJson?: string | null;
  goMod?: string | null;
  cargoToml?: string | null;
  packageSwift?: string | null;
  packageResolved?: string | null;
  composerJson?: string | null;
  pyprojectToml?: string | null;
  prismaSchema?: string | null;
  dockerfile?: string | null;
  dockerCompose?: string | null;
  unityManifestJson?: string | null;
  unityProjectVersionTxt?: string | null;
  projectGodot?: string | null;
}

export interface EvidenceAuditInput {
  stackSignals: string[];
  languages: string[];
  readmeSummary: string;
  description: string | null;
  hasLocalScan?: boolean;
  hasFetchError?: boolean;
  isUnlinked?: boolean;
  localRepoUnavailable?: boolean;
}

export interface EvidenceAuditResult {
  evidenceLevel: "HIGH" | "PARTIAL" | "LOW";
  verifiedTags: string[];
  unverifiedTags: string[];
  noiseTags: string[];
  gaps: string[];
}

export interface LocalScanResult {
  localScanned: true;
  stackSignals: string[];
  languages: string[];
  readmeSummary: string;
  manifestsFound: string[];
  swiftFilesScanned: number;
  error?: string;
}

interface LocalTargetSpec {
  target: string;
  dir: string;
}

interface CliOptions {
  discover: boolean;
  onlyAdded: boolean;
  onlyExisting: boolean;
  noTopic: boolean;
  includePrivate: boolean;
  addRepos: string[];
  localTargets: LocalTargetSpec[];
  ownerOverride?: string;
  orgsOverride?: string[];
  topicOverride?: string;
  limit: number;
}

interface GraphqlBlob {
  byteSize?: number;
  isBinary?: boolean;
  text?: string | null;
}

interface GraphqlRepoNode {
  nameWithOwner: string;
  description: string | null;
  url: string;
  homepageUrl: string | null;
  isPrivate: boolean;
  isArchived: boolean;
  pushedAt: string | null;
  stargazerCount: number;
  repositoryTopics?: {
    nodes?: Array<{ topic?: { name?: string | null } | null } | null>;
  };
  languages?: {
    edges?: Array<{ size: number; node?: { name?: string | null } | null } | null>;
  };
  latestRelease?: {
    tagName: string;
    url: string;
    publishedAt: string | null;
  } | null;
  rootTree?: {
    entries?: Array<{ name: string } | null>;
  } | null;
  readmeUpper?: GraphqlBlob | null;
  readmeLower?: GraphqlBlob | null;
  packageJson?: GraphqlBlob | null;
  goMod?: GraphqlBlob | null;
  cargoToml?: GraphqlBlob | null;
  packageSwift?: GraphqlBlob | null;
  packageResolved?: GraphqlBlob | null;
  composerJson?: GraphqlBlob | null;
  pyprojectToml?: GraphqlBlob | null;
  prismaSchema?: GraphqlBlob | null;
  dockerfile?: GraphqlBlob | null;
  dockerComposeYml?: GraphqlBlob | null;
  composeYml?: GraphqlBlob | null;
  unityManifestJson?: GraphqlBlob | null;
  unityProjectVersionTxt?: GraphqlBlob | null;
  projectGodot?: GraphqlBlob | null;
}

interface EnrichedRepoSnapshot {
  fullName: string;
  url: string;
  visibility: "PUBLIC" | "PRIVATE";
  isArchived: boolean;
  description: string | null;
  homepageUrl: string | null;
  pushedAt: string | null;
  stargazerCount: number;
  topics: string[];
  languages: string[];
  latestRelease: {
    tagName: string;
    url: string;
    publishedAt: string | null;
  } | null;
  rootEntries: string[];
  stackSignals: string[];
  readmeSummary: string;
}

interface RepoErrorEntry {
  repo: string;
  error: string;
}

interface GhRepoListItem {
  nameWithOwner: string;
  name?: string;
  owner?: { login?: string };
  description?: string | null;
  url: string;
  homepageUrl?: string | null;
  isFork?: boolean;
  isArchived?: boolean;
  isPrivate?: boolean;
  pushedAt?: string | null;
  stargazerCount?: number;
  repositoryTopics?: Array<{ name?: string | null }> | null;
  primaryLanguage?: { name?: string | null } | null;
  latestRelease?: { tagName?: string | null } | null;
}

interface GhSearchRepoItem {
  fullName: string;
  isPrivate?: boolean;
  visibility?: string;
}

function isSafeSegment(value: string): boolean {
  return (
    value.length > 0 &&
    value !== "." &&
    value !== ".." &&
    SAFE_GITHUB_SEGMENT.test(value)
  );
}

/**
 * Parse a GitHub repository root URL (HTTPS/HTTP or SSH) into owner/name parts.
 * Returns null for non-GitHub hosts, sub-paths (e.g. /releases), or malformed URLs.
 */
export function parseGithubRepoUrl(url: string): ParsedGithubRepo | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  const sshMatch = /^git@github\.com:([^/]+)\/([^/]+?)(?:\.git)?\/?$/i.exec(
    trimmed,
  );
  if (sshMatch) {
    const owner = sshMatch[1];
    const name = sshMatch[2];
    if (!isSafeSegment(owner) || !isSafeSegment(name)) return null;
    return { owner, name, fullName: `${owner}/${name}` };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") {
    return null;
  }

  const segments = parsed.pathname
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length !== 2) return null;

  const owner = segments[0];
  const name = segments[1].replace(/\.git$/i, "");
  if (!isSafeSegment(owner) || !isSafeSegment(name)) return null;

  return { owner, name, fullName: `${owner}/${name}` };
}

function parseRepoSlug(slug: string): ParsedGithubRepo | null {
  const cleaned = slug.trim().replace(/^\/+|\/+$/g, "");
  const parts = cleaned.split("/");
  if (parts.length !== 2) return null;
  const [owner, rawName] = parts;
  const name = rawName.replace(/\.git$/i, "");
  if (!isSafeSegment(owner) || !isSafeSegment(name)) return null;
  return { owner, name, fullName: `${owner}/${name}` };
}

/**
 * Filter out forks, archived repos, profile/dotfiles repos, the portfolio repo itself,
 * already-featured projects, and ignore-listed repos; rank survivors by quality signals.
 */
export function filterDiscoveryCandidates(
  repos: DiscoveryRepoInput[],
  opts: FilterDiscoveryOptions,
): DiscoveryCandidate[] {
  const existingLower = new Set(
    [...opts.existingFullNames].map((entry) => entry.toLowerCase()),
  );
  const ignoreLower = new Set(
    [...opts.ignoreRepos].map((entry) => entry.toLowerCase()),
  );
  const selfLower = opts.selfRepoFullName?.toLowerCase();
  const ownerLower = opts.owner.toLowerCase();

  const seen = new Set<string>();
  const candidates: DiscoveryCandidate[] = [];

  for (const repo of repos) {
    const fullName = repo.nameWithOwner.trim();
    if (!fullName) continue;

    const fullNameLower = fullName.toLowerCase();
    if (seen.has(fullNameLower)) continue;
    seen.add(fullNameLower);

    const parsed = parseRepoSlug(fullName);
    const repoOwner = (repo.owner ?? parsed?.owner ?? "").toLowerCase();
    const repoName = (repo.name ?? parsed?.name ?? "").toLowerCase();

    if (repo.isFork) continue;
    if (repo.isArchived) continue;
    if (repoName === "dotfiles") continue;
    if (repoOwner && repoName && repoOwner === repoName) continue;
    if (fullNameLower === `${ownerLower}/${ownerLower}`) continue;
    if (selfLower && fullNameLower === selfLower) continue;
    if (existingLower.has(fullNameLower)) continue;
    if (ignoreLower.has(fullNameLower)) continue;

    const description = repo.description?.trim() || null;
    const homepageUrl = repo.homepageUrl?.trim() || null;
    const latestReleaseTag = repo.latestReleaseTag?.trim() || null;
    const isPinned = Boolean(repo.isPinned);
    const hasRelease = Boolean(repo.hasRelease || latestReleaseTag);
    const hasHomepage = Boolean(homepageUrl);
    const hasDescription = Boolean(description);
    const stargazerCount = repo.stargazerCount ?? 0;

    const score =
      (isPinned ? 100 : 0) +
      (hasRelease ? 40 : 0) +
      (hasHomepage ? 25 : 0) +
      (hasDescription ? 15 : 0) +
      Math.min(stargazerCount, 50) * 2;

    candidates.push({
      fullName,
      url: repo.url,
      visibility: repo.isPrivate ? "PRIVATE" : "PUBLIC",
      description,
      homepageUrl,
      primaryLanguage: repo.primaryLanguage?.trim() || null,
      topics: [...new Set((repo.topics ?? []).map((t) => t.trim()).filter(Boolean))],
      stargazerCount,
      latestReleaseTag,
      pushedAt: repo.pushedAt ?? null,
      signals: {
        isPinned,
        hasRelease,
        hasHomepage,
        hasDescription,
        score,
      },
    });
  }

  candidates.sort((a, b) => {
    if (b.signals.score !== a.signals.score) {
      return b.signals.score - a.signals.score;
    }
    if (b.signals.isPinned !== a.signals.isPinned) {
      return Number(b.signals.isPinned) - Number(a.signals.isPinned);
    }
    if (b.signals.hasRelease !== a.signals.hasRelease) {
      return Number(b.signals.hasRelease) - Number(a.signals.hasRelease);
    }
    if (b.signals.hasHomepage !== a.signals.hasHomepage) {
      return Number(b.signals.hasHomepage) - Number(a.signals.hasHomepage);
    }
    if (b.signals.hasDescription !== a.signals.hasDescription) {
      return Number(b.signals.hasDescription) - Number(a.signals.hasDescription);
    }
    if (b.stargazerCount !== a.stargazerCount) {
      return b.stargazerCount - a.stargazerCount;
    }
    const timeA = a.pushedAt ? Date.parse(a.pushedAt) : 0;
    const timeB = b.pushedAt ? Date.parse(b.pushedAt) : 0;
    if (timeB !== timeA) return timeB - timeA;
    return a.fullName.localeCompare(b.fullName);
  });

  return candidates;
}

function cleanMajorVersion(spec: unknown): string | null {
  if (typeof spec !== "string") return null;
  const match = /(\d+)/.exec(spec);
  return match ? match[1] : null;
}

function cleanVersionSpec(spec: unknown): string | null {
  if (typeof spec !== "string") return null;
  const cleaned = spec.replace(/^[~^=<>!*\sv]+/, "").trim();
  const match = /^([0-9]+(?:\.[0-9]+){0,2})/.exec(cleaned);
  return match ? match[1] : cleaned || null;
}

function pushUnique(target: string[], value: string | null | undefined): void {
  const trimmed = value?.trim();
  if (!trimmed) return;
  if (!target.includes(trimmed)) {
    target.push(trimmed);
  }
}

function extractPackageJsonSignals(raw: string): string[] {
  let pkg: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return [];
    }
    pkg = parsed as Record<string, unknown>;
  } catch {
    return [];
  }

  const deps: Record<string, unknown> = {
    ...(pkg.devDependencies && typeof pkg.devDependencies === "object"
      ? (pkg.devDependencies as Record<string, unknown>)
      : {}),
    ...(pkg.dependencies && typeof pkg.dependencies === "object"
      ? (pkg.dependencies as Record<string, unknown>)
      : {}),
  };

  const signals: string[] = [];
  const hasKey = (name: string) => Object.prototype.hasOwnProperty.call(deps, name);
  const depNames = Object.keys(deps);

  if (hasKey("next")) {
    const major = cleanMajorVersion(deps.next);
    pushUnique(signals, major ? `Next.js ${major}` : "Next.js");
  }
  if (hasKey("react")) {
    const major = cleanMajorVersion(deps.react);
    pushUnique(signals, major ? `React ${major}` : "React");
  }
  if (hasKey("vue")) {
    const major = cleanMajorVersion(deps.vue);
    pushUnique(signals, major ? `Vue ${major}` : "Vue");
  }
  if (hasKey("svelte")) {
    const major = cleanMajorVersion(deps.svelte);
    pushUnique(signals, major ? `Svelte ${major}` : "Svelte");
  }
  if (hasKey("astro")) {
    const major = cleanMajorVersion(deps.astro);
    pushUnique(signals, major ? `Astro ${major}` : "Astro");
  }
  if (hasKey("typescript")) {
    const major = cleanMajorVersion(deps.typescript);
    pushUnique(signals, major ? `TypeScript ${major}` : "TypeScript");
  }
  if (hasKey("vite")) {
    const major = cleanMajorVersion(deps.vite);
    pushUnique(signals, major ? `Vite ${major}` : "Vite");
  }
  if (hasKey("express")) {
    const major = cleanMajorVersion(deps.express);
    pushUnique(signals, major ? `Express ${major}` : "Express");
  }
  if (hasKey("hono")) {
    pushUnique(signals, "Hono");
  }
  if (hasKey("prisma") || hasKey("@prisma/client")) {
    const major = cleanMajorVersion(deps["@prisma/client"] ?? deps.prisma);
    pushUnique(signals, major ? `Prisma ${major}` : "Prisma");
  }
  if (hasKey("drizzle-orm")) {
    pushUnique(signals, "Drizzle ORM");
  }
  if (hasKey("next-auth")) {
    const major = cleanMajorVersion(deps["next-auth"]);
    if (major && Number.parseInt(major, 10) >= 5) {
      pushUnique(signals, `Auth.js v${major}`);
    } else {
      pushUnique(signals, major ? `NextAuth v${major}` : "NextAuth");
    }
  } else if (hasKey("@auth/core")) {
    const major = cleanMajorVersion(deps["@auth/core"]);
    pushUnique(signals, major ? `Auth.js v${major}` : "Auth.js");
  }
  if (hasKey("tailwindcss")) {
    const major = cleanMajorVersion(deps.tailwindcss);
    pushUnique(signals, major ? `Tailwind CSS v${major}` : "Tailwind CSS");
  }
  if (hasKey("soketi") || hasKey("@soketi/soketi")) {
    pushUnique(signals, "Soketi");
  }
  if (hasKey("pusher") || hasKey("pusher-js")) {
    pushUnique(signals, "Pusher");
  }
  if (hasKey("socket.io") || hasKey("socket.io-client")) {
    pushUnique(signals, "Socket.IO");
  }
  if (hasKey("zod")) {
    const major = cleanMajorVersion(deps.zod);
    pushUnique(signals, major ? `Zod v${major}` : "Zod");
  }
  if (hasKey("gsap")) {
    pushUnique(signals, "GSAP");
  }
  if (hasKey("ogl")) {
    pushUnique(signals, "OGL");
  }
  if (hasKey("three")) {
    pushUnique(signals, "Three.js");
  }
  if (hasKey("motion")) {
    pushUnique(signals, "Motion");
  } else if (hasKey("framer-motion")) {
    pushUnique(signals, "Framer Motion");
  }
  if (
    hasKey("shadcn") ||
    hasKey("shadcn-ui") ||
    (hasKey("class-variance-authority") &&
      depNames.some((key) => key.startsWith("@radix-ui/")))
  ) {
    pushUnique(signals, "shadcn/ui");
  }
  if (hasKey("cloudinary") || hasKey("next-cloudinary")) {
    pushUnique(signals, "Cloudinary");
  }
  if (hasKey("@supabase/supabase-js")) {
    pushUnique(signals, "Supabase");
  }
  if (hasKey("firebase")) {
    pushUnique(signals, "Firebase");
  }
  if (hasKey("@google/genai") || hasKey("@google/generative-ai")) {
    pushUnique(signals, "Google Gemini");
  }
  if (hasKey("alpinejs")) {
    pushUnique(signals, "Alpine.js");
  }
  if (hasKey("pg")) {
    pushUnique(signals, "PostgreSQL");
  }
  if (hasKey("mysql2")) {
    pushUnique(signals, "MySQL");
  }
  if (hasKey("html5-qrcode") || hasKey("qr-scanner")) {
    pushUnique(signals, "QR Scanner");
  }

  return signals;
}

function formatGoModuleName(modPath: string): string {
  const withoutVersionSuffix = modPath.replace(/\/v\d+$/, "");
  const segments = withoutVersionSuffix.split("/").filter(Boolean);
  if (segments.length >= 2) {
    return `${segments[segments.length - 2]}/${segments[segments.length - 1]}`;
  }
  return withoutVersionSuffix;
}

function extractGoModSignals(raw: string): string[] {
  const signals: string[] = [];
  const lines = raw.split(/\r?\n/);
  let inRequireBlock = false;
  let directCount = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("//")) continue;

    if (!inRequireBlock) {
      const goVersionMatch = /^go\s+([0-9]+(?:\.[0-9]+(?:\.[0-9]+)?)?)/.exec(
        line,
      );
      if (goVersionMatch) {
        pushUnique(signals, `Go ${goVersionMatch[1]}`);
        continue;
      }
      if (/^require\s*\($/.test(line)) {
        inRequireBlock = true;
        continue;
      }
      const singleReq = /^require\s+(\S+)\s+(\S+)(.*)$/.exec(line);
      if (singleReq && !singleReq[3].includes("indirect") && directCount < 8) {
        const ver = cleanVersionSpec(singleReq[2]);
        pushUnique(
          signals,
          ver
            ? `${formatGoModuleName(singleReq[1])} ${ver}`
            : formatGoModuleName(singleReq[1]),
        );
        directCount += 1;
      }
    } else {
      if (line === ")") {
        inRequireBlock = false;
        continue;
      }
      if (line.includes("// indirect")) continue;
      const reqLine = /^(\S+)\s+(\S+)/.exec(line);
      if (reqLine && directCount < 8) {
        const ver = cleanVersionSpec(reqLine[2]);
        pushUnique(
          signals,
          ver
            ? `${formatGoModuleName(reqLine[1])} ${ver}`
            : formatGoModuleName(reqLine[1]),
        );
        directCount += 1;
      }
    }
  }

  return signals;
}

function extractCargoTomlSignals(raw: string): string[] {
  const signals: string[] = [];
  const lines = raw.split(/\r?\n/);
  let section = "";
  let depCount = 0;

  for (const rawLine of lines) {
    const uncommented = rawLine.split("#")[0].trim();
    if (!uncommented) continue;

    const sectionMatch = /^\[([^\]]+)\]$/.exec(uncommented);
    if (sectionMatch) {
      section = sectionMatch[1].trim();
      continue;
    }

    if (section === "package") {
      const editionMatch = /^edition\s*=\s*"([^"]+)"/.exec(uncommented);
      if (editionMatch) {
        pushUnique(signals, `Rust (edition ${editionMatch[1]})`);
      }
    } else if (section === "dependencies" && depCount < 8) {
      const depMatch = /^([A-Za-z0-9_-]+)\s*=\s*(.+)$/.exec(uncommented);
      if (depMatch) {
        const name = depMatch[1];
        const value = depMatch[2].trim();
        const strVer = /^"([^"]+)"/.exec(value)?.[1];
        const objVer = /version\s*=\s*"([^"]+)"/.exec(value)?.[1];
        const ver = cleanVersionSpec(strVer ?? objVer ?? null);
        pushUnique(signals, ver ? `${name} ${ver}` : name);
        depCount += 1;
      }
    }
  }

  return signals;
}

function extractPackageSwiftSignals(raw: string): string[] {
  const signals: string[] = [];

  const toolsMatch = /\/\/\s*swift-tools-version:\s*([0-9]+(?:\.[0-9]+)*)/.exec(
    raw,
  );
  if (toolsMatch) {
    pushUnique(signals, `Swift Tools ${toolsMatch[1]}`);
  }

  const platformsBlock = /platforms:\s*\[([^\]]+)\]/.exec(raw);
  if (platformsBlock) {
    const platformRegex = /\.(iOS|macOS|tvOS|watchOS|visionOS)\s*\(\s*\.v([0-9_]+)\s*\)/g;
    let match: RegExpExecArray | null;
    while ((match = platformRegex.exec(platformsBlock[1])) !== null) {
      const ver = match[2].replaceAll("_", ".");
      pushUnique(signals, `${match[1]} ${ver}+`);
    }
  }

  const depRegex = /\.package\s*\([^)]*?url:\s*"([^"]+)"/g;
  let depMatch: RegExpExecArray | null;
  let count = 0;
  while ((depMatch = depRegex.exec(raw)) !== null && count < 8) {
    const url = depMatch[1].replace(/\.git$/i, "").replace(/\/+$/, "");
    const parts = url.split("/");
    const pkgName = parts[parts.length - 1];
    if (pkgName) {
      pushUnique(signals, pkgName);
      count += 1;
    }
  }

  return signals;
}

function extractComposerJsonSignals(raw: string): string[] {
  let composer: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return [];
    }
    composer = parsed as Record<string, unknown>;
  } catch {
    return [];
  }

  const requireObj =
    composer.require && typeof composer.require === "object"
      ? (composer.require as Record<string, unknown>)
      : {};

  const signals: string[] = [];
  if (typeof requireObj.php === "string") {
    const ver = cleanVersionSpec(requireObj.php);
    pushUnique(signals, ver ? `PHP ${ver}` : "PHP");
  }
  if (typeof requireObj["laravel/framework"] === "string") {
    const major = cleanMajorVersion(requireObj["laravel/framework"]);
    pushUnique(signals, major ? `Laravel ${major}` : "Laravel");
  }

  let count = 0;
  for (const [pkg, spec] of Object.entries(requireObj)) {
    if (count >= 8) break;
    if (pkg === "php" || pkg === "laravel/framework" || pkg.startsWith("ext-")) {
      continue;
    }
    if (pkg === "smalot/pdfparser") {
      pushUnique(signals, "PDF Parser");
      count += 1;
      continue;
    }
    const lowerPkg = pkg.toLowerCase();
    if (
      lowerPkg.startsWith("gemini-api-php/") ||
      lowerPkg.startsWith("google-gemini-php/") ||
      lowerPkg === "google/generative-ai" ||
      lowerPkg.includes("gemini")
    ) {
      pushUnique(signals, "Google Gemini");
      count += 1;
      continue;
    }
    const ver = cleanMajorVersion(spec);
    const label = ver ? `${pkg} v${ver}` : pkg;
    pushUnique(signals, label);
    count += 1;
  }

  return signals;
}

const PRISMA_PROVIDER_LABELS: Record<string, string> = {
  postgresql: "PostgreSQL",
  postgres: "PostgreSQL",
  mysql: "MySQL",
  sqlite: "SQLite",
  mongodb: "MongoDB",
  sqlserver: "SQL Server",
  cockroachdb: "CockroachDB",
};

function extractPrismaSchemaSignals(raw: string): string[] {
  const signals: string[] = [];
  const datasourceRegex = /\bdatasource\s+\w+\s*\{([\s\S]*?)\}/g;
  let blockMatch: RegExpExecArray | null;
  while ((blockMatch = datasourceRegex.exec(raw)) !== null) {
    const providerMatch = /\bprovider\s*=\s*"([^"]+)"/.exec(blockMatch[1]);
    if (providerMatch) {
      const normalized = providerMatch[1].trim().toLowerCase();
      pushUnique(signals, PRISMA_PROVIDER_LABELS[normalized] ?? providerMatch[1]);
    }
  }
  return signals;
}

const COMPOSE_SERVICE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(?:postgres|postgresql)\b/i, label: "PostgreSQL" },
  { pattern: /\b(?:mysql|mariadb)\b/i, label: "MySQL" },
  { pattern: /\bredis\b/i, label: "Redis" },
  { pattern: /\bsoketi\b/i, label: "Soketi" },
  { pattern: /\bjudge0\b/i, label: "Judge0" },
  { pattern: /\b(?:mongo|mongodb)\b/i, label: "MongoDB" },
];

function extractDockerSignals(
  dockerfile?: string | null,
  dockerCompose?: string | null,
): string[] {
  const signals: string[] = [];
  if (dockerfile?.trim() || dockerCompose?.trim()) {
    pushUnique(signals, "Docker");
  }
  if (!dockerCompose?.trim()) return signals;

  const lines = dockerCompose.split(/\r?\n/);
  let inServices = false;
  let serviceIndent = -1;

  for (const rawLine of lines) {
    const uncommented = rawLine.split("#")[0];
    const trimmed = uncommented.trim();
    if (!trimmed) continue;

    const indent = uncommented.length - uncommented.trimStart().length;
    if (indent === 0) {
      inServices = /^services\s*:/.test(trimmed);
      serviceIndent = -1;
      continue;
    }

    if (!inServices) continue;

    const keyMatch = /^([A-Za-z0-9._-]+)\s*:/.exec(trimmed);
    if (keyMatch && (serviceIndent === -1 || indent === serviceIndent)) {
      serviceIndent = indent;
      for (const { pattern, label } of COMPOSE_SERVICE_PATTERNS) {
        if (pattern.test(keyMatch[1])) pushUnique(signals, label);
      }
      continue;
    }

    const imageMatch = /^image\s*:\s*(.+)$/i.exec(trimmed);
    if (imageMatch) {
      for (const { pattern, label } of COMPOSE_SERVICE_PATTERNS) {
        if (pattern.test(imageMatch[1])) pushUnique(signals, label);
      }
    }
  }

  return signals;
}

function extractPackageResolvedSignals(raw: string): string[] {
  let parsed: Record<string, unknown>;
  try {
    const json: unknown = JSON.parse(raw);
    if (!json || typeof json !== "object" || Array.isArray(json)) return [];
    parsed = json as Record<string, unknown>;
  } catch {
    return [];
  }

  const pinsV2 = Array.isArray(parsed.pins) ? parsed.pins : [];
  const legacyObj =
    parsed.object && typeof parsed.object === "object"
      ? (parsed.object as Record<string, unknown>)
      : null;
  const pinsV1 = legacyObj && Array.isArray(legacyObj.pins) ? legacyObj.pins : [];
  const pins = pinsV2.length > 0 ? pinsV2 : pinsV1;

  const signals: string[] = [];
  for (const pin of pins) {
    if (signals.length >= 10) break;
    if (!pin || typeof pin !== "object") continue;
    const record = pin as Record<string, unknown>;
    const rawUrl =
      typeof record.location === "string"
        ? record.location
        : typeof record.repositoryURL === "string"
          ? record.repositoryURL
          : "";

    let pkgLabel = "";
    if (rawUrl) {
      const cleanedUrl = rawUrl.replace(/\.git$/i, "").replace(/\/+$/, "");
      const parts = cleanedUrl.split("/");
      pkgLabel = parts[parts.length - 1] ?? "";
    }
    if (!pkgLabel) {
      if (typeof record.package === "string") {
        pkgLabel = record.package;
      } else if (typeof record.identity === "string") {
        pkgLabel = record.identity;
      }
    }
    pushUnique(signals, pkgLabel);
  }

  return signals;
}

/**
 * Scan Swift source snippets for `import <Module>` statements, ignoring comments.
 * Drops `Foundation` unless no other framework modules are present.
 */
export function extractSwiftImportSignals(sourceTexts: string[]): string[] {
  const modules: string[] = [];
  const importRegex =
    /^\s*(?:@(?:testable|_exported|preconcurrency|implementationOnly)\s+)?(?:(?:public|internal|package|fileprivate|private)\s+)?import\s+(?:(?:typealias|struct|class|enum|protocol|let|var|func)\s+)?([A-Za-z_][A-Za-z0-9_]*)(?:\.[A-Za-z_][A-Za-z0-9_]*)*\b/;

  for (const source of sourceTexts) {
    const withoutBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const rawLine of withoutBlockComments.split(/\r?\n/)) {
      const line = rawLine.split("//")[0];
      const match = importRegex.exec(line);
      if (match) {
        pushUnique(modules, match[1]);
      }
    }
  }

  const nonFoundation = modules.filter((mod) => mod !== "Foundation");
  return nonFoundation.length > 0 ? nonFoundation : modules;
}

function extractTomlArrayBody(section: string, key: string): string | null {
  const keyMatch = new RegExp(`^${key}\\s*=\\s*\\[`, "m").exec(section);
  if (!keyMatch) return null;

  const start = keyMatch.index + keyMatch[0].length;
  let depth = 1;
  let quote: string | null = null;

  for (let i = start; i < section.length; i += 1) {
    const ch = section[i];
    if (quote) {
      if (ch === "\\" && quote === '"') {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === "[") {
      depth += 1;
    } else if (ch === "]") {
      depth -= 1;
      if (depth === 0) {
        return section.slice(start, i);
      }
    }
  }

  return null;
}

function extractPyprojectTomlSignals(raw: string): string[] {
  const signals: string[] = [];
  const reqPythonMatch = /requires-python\s*=\s*"([^"]+)"/.exec(raw);
  const poetryPythonMatch = /^\s*python\s*=\s*"([^"]+)"/m.exec(raw);
  const pySpec = reqPythonMatch?.[1] ?? poetryPythonMatch?.[1];
  if (pySpec) {
    const cleaned = cleanVersionSpec(pySpec);
    pushUnique(signals, cleaned ? `Python ${cleaned}` : "Python");
  }

  let depCount = 0;
  const projectSection = /\[project\]([\s\S]*?)(?=\n\[|$)/.exec(raw)?.[1];
  const projectDepsBody = projectSection
    ? extractTomlArrayBody(projectSection, "dependencies")
    : null;
  if (projectDepsBody) {
    const quotedRegex = /"([^"]+)"|'([^']+)'/g;
    let match: RegExpExecArray | null;
    while ((match = quotedRegex.exec(projectDepsBody)) !== null && depCount < 8) {
      const entry = (match[1] ?? match[2] ?? "").trim();
      const pkgName = /^([A-Za-z0-9._-]+)/.exec(entry)?.[1];
      if (pkgName) {
        pushUnique(signals, pkgName);
        depCount += 1;
      }
    }
  }

  const poetrySection = /\[tool\.poetry\.dependencies\]([\s\S]*?)(?=\n\[|$)/.exec(
    raw,
  );
  if (poetrySection) {
    for (const rawLine of poetrySection[1].split(/\r?\n/)) {
      if (depCount >= 8) break;
      const line = rawLine.split("#")[0].trim();
      if (!line) continue;
      const depMatch = /^([A-Za-z0-9._-]+)\s*=/.exec(line);
      if (depMatch && depMatch[1].toLowerCase() !== "python") {
        pushUnique(signals, depMatch[1]);
        depCount += 1;
      }
    }
  }

  return signals;
}

const UNITY_PACKAGE_LABELS: Record<string, string> = {
  "com.unity.render-pipelines.universal": "URP",
  "com.unity.render-pipelines.high-definition": "HDRP",
  "com.unity.inputsystem": "Unity Input System",
  "com.unity.test-framework": "Unity Test Framework",
  "com.unity.cinemachine": "Cinemachine",
  "com.unity.netcode.gameobjects": "Netcode",
  "com.unity.addressables": "Addressables",
  "com.unity.timeline": "Timeline",
};

function extractUnitySignals(
  manifestJson?: string | null,
  projectVersionTxt?: string | null,
): string[] {
  const signals: string[] = [];

  if (projectVersionTxt) {
    const verMatch = /m_EditorVersion:\s*([^\s]+)/.exec(projectVersionTxt);
    if (verMatch) {
      pushUnique(signals, `Unity ${verMatch[1]}`);
    }
  }

  if (manifestJson) {
    try {
      const parsed: unknown = JSON.parse(manifestJson);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const deps = (parsed as Record<string, unknown>).dependencies;
        if (deps && typeof deps === "object" && !Array.isArray(deps)) {
          for (const key of Object.keys(deps as Record<string, unknown>)) {
            const label = UNITY_PACKAGE_LABELS[key];
            if (label) pushUnique(signals, label);
          }
        }
      }
    } catch {
      // Ignore malformed manifest JSON
    }
  }

  return signals;
}

function extractGodotSignals(raw: string): string[] {
  const signals: string[] = [];

  const configVerMatch = /^config_version\s*=\s*(\d+)/m.exec(raw);
  if (configVerMatch) {
    pushUnique(signals, `Godot (config v${configVerMatch[1]})`);
  } else {
    pushUnique(signals, "Godot");
  }

  const featuresMatch = /config\/features\s*=\s*PackedStringArray\(([^)]+)\)/.exec(
    raw,
  );
  const features = featuresMatch
    ? featuresMatch[1]
        .split(",")
        .map((item) => item.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean)
    : [];

  const godotVer = features.find((item) => /^\d+\.\d+/.test(item));
  if (godotVer) {
    pushUnique(signals, `Godot ${godotVer}`);
  }

  const isCSharp =
    features.some((item) => item === "C#" || item.toLowerCase() === "dotnet") ||
    /^\[dotnet\]/m.test(raw);
  pushUnique(signals, isCSharp ? "C#" : "GDScript");

  return signals;
}

/**
 * Extract concise, deduplicated framework/version signals from bounded manifest blobs.
 * Never reads lockfiles.
 */
export function extractStackSignals(manifests: RepoManifestBlobs): string[] {
  const signals: string[] = [];

  if (manifests.packageJson) {
    for (const s of extractPackageJsonSignals(manifests.packageJson)) {
      pushUnique(signals, s);
    }
  }
  if (manifests.goMod) {
    for (const s of extractGoModSignals(manifests.goMod)) {
      pushUnique(signals, s);
    }
  }
  if (manifests.cargoToml) {
    for (const s of extractCargoTomlSignals(manifests.cargoToml)) {
      pushUnique(signals, s);
    }
  }
  if (manifests.packageSwift) {
    for (const s of extractPackageSwiftSignals(manifests.packageSwift)) {
      pushUnique(signals, s);
    }
  }
  if (manifests.packageResolved) {
    for (const s of extractPackageResolvedSignals(manifests.packageResolved)) {
      pushUnique(signals, s);
    }
  }
  if (manifests.composerJson) {
    for (const s of extractComposerJsonSignals(manifests.composerJson)) {
      pushUnique(signals, s);
    }
  }
  if (manifests.pyprojectToml) {
    for (const s of extractPyprojectTomlSignals(manifests.pyprojectToml)) {
      pushUnique(signals, s);
    }
  }
  if (manifests.prismaSchema) {
    for (const s of extractPrismaSchemaSignals(manifests.prismaSchema)) {
      pushUnique(signals, s);
    }
  }
  if (manifests.dockerfile || manifests.dockerCompose) {
    for (const s of extractDockerSignals(
      manifests.dockerfile,
      manifests.dockerCompose,
    )) {
      pushUnique(signals, s);
    }
  }
  if (manifests.unityManifestJson || manifests.unityProjectVersionTxt) {
    for (const s of extractUnitySignals(
      manifests.unityManifestJson,
      manifests.unityProjectVersionTxt,
    )) {
      pushUnique(signals, s);
    }
  }
  if (manifests.projectGodot) {
    for (const s of extractGodotSignals(manifests.projectGodot)) {
      pushUnique(signals, s);
    }
  }

  return signals;
}

/**
 * Strip HTML comments/tags, badge/image markdown, and excess whitespace from a README,
 * returning a summary strictly bounded to maxChars.
 */
export function summarizeReadme(
  raw: string,
  maxChars = DEFAULT_README_MAX_CHARS,
): string {
  if (!raw || maxChars <= 0) return "";

  let text = raw
    // Strip HTML comments
    .replace(/<!--[\s\S]*?-->/g, " ")
    // Strip linked badge/image markdown: [![alt](img)](link)
    .replace(/\[\s*!\[[^\]]*\]\([^)]*\)\s*\]\([^)]*\)/g, " ")
    // Strip standalone image/badge markdown: ![alt](img)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    // Convert block HTML closers and breaks into newlines for readability
    .replace(/<\s*(?:br|\/p|\/div|\/h[1-6]|\/li|\/tr)\s*\/?>/gi, "\n")
    // Strip remaining HTML tags
    .replace(/<[^>]+>/g, " ")
    // Normalize line endings
    .replace(/\r\n?/g, "\n")
    // Collapse horizontal whitespace per line
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    // Collapse 3+ newlines into 2
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (text.length <= maxChars) return text;
  if (maxChars === 1) return "…";

  const slice = text.slice(0, maxChars - 1);
  const lastSpace = Math.max(slice.lastIndexOf(" "), slice.lastIndexOf("\n"));
  const cut = lastSpace > maxChars * 0.6 ? slice.slice(0, lastSpace) : slice;
  text = `${cut.trimEnd()}…`;
  return text;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsToken(haystack: string, needle: string): boolean {
  if (!needle) return false;
  const pattern = new RegExp(
    `(?:^|[^a-z0-9])${escapeRegExp(needle)}(?:$|[^a-z0-9])`,
    "i",
  );
  return pattern.test(haystack);
}

function splitNameAndMajor(raw: string): { base: string; major: string | null } {
  const withoutParens = raw.replace(/\s*\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const lower = withoutParens.toLowerCase();
  const match = /^(.*?)\s+v?(\d+)(?:\.\d+)*(?:\s+[a-z0-9]+)?$/i.exec(lower);
  if (match && match[1].trim().length >= 2) {
    return { base: match[1].trim(), major: match[2] };
  }
  return { base: lower, major: null };
}

function versionsCompatible(
  tagBase: string,
  tagMajor: string | null,
  signalMajor: string | null,
): boolean {
  if (!tagMajor || !signalMajor) return true;
  if (tagMajor === signalMajor) return true;
  if (tagBase === "unity" && tagMajor === "6" && signalMajor === "6000") {
    return true;
  }
  if (tagBase === "unity" && tagMajor === "6000" && signalMajor === "6") {
    return true;
  }
  return false;
}

function tagMatchesStructuredItem(tag: string, item: string): boolean {
  const tagLower = tag.trim().toLowerCase();
  const itemLower = item.trim().toLowerCase();
  if (!tagLower || !itemLower) return false;
  if (tagLower === itemLower) return true;

  const { base: tagBase, major: tagMajor } = splitNameAndMajor(tag);
  const { base: itemBase, major: itemMajor } = splitNameAndMajor(item);

  if (tagBase === itemBase) {
    return versionsCompatible(tagBase, tagMajor, itemMajor);
  }

  // Handle descriptive prefix around acronyms like "2D Universal Render Pipeline (URP)" -> "URP"
  const parenAcronyms = [...tag.matchAll(/\(([A-Z0-9]{2,10})\)/g)].map((m) =>
    m[1].toLowerCase(),
  );
  if (parenAcronyms.some((acronym) => acronym === itemBase || acronym === itemLower)) {
    return true;
  }

  // Handle "NextAuth v4" matching "NextAuth", or "Unity WebGL" matching "Unity 6000.x"
  if (
    itemBase.startsWith(`${tagBase} `) &&
    versionsCompatible(tagBase, tagMajor, itemMajor)
  ) {
    return true;
  }

  return false;
}

function tagMatchesTextCorpus(tag: string, corpus: string): boolean {
  if (!corpus) return false;
  const tagLower = tag.trim().toLowerCase();
  if (containsToken(corpus, tagLower)) return true;

  const withoutParens = tag.replace(/\s*\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  if (withoutParens.toLowerCase() !== tagLower && containsToken(corpus, withoutParens)) {
    return true;
  }

  const parenAcronyms = [...tag.matchAll(/\(([A-Z0-9]{2,10})\)/g)].map((m) => m[1]);
  if (parenAcronyms.some((acronym) => containsToken(corpus, acronym))) {
    return true;
  }

  const { base, major } = splitNameAndMajor(tag);
  // If tag carries a version, only match unversioned name in text when no conflicting version appears
  if (major && base.length >= 2 && containsToken(corpus, base)) {
    const conflictingRegex = new RegExp(
      `(?:^|[^a-z0-9])${escapeRegExp(base)}\\s+v?(\\d+)(?:\\.\\d+)*(?:$|[^a-z0-9])`,
      "gi",
    );
    const seenMajors = [...corpus.matchAll(conflictingRegex)].map((m) => m[1]);
    if (seenMajors.length === 0) return true;
    return seenMajors.some((foundMajor) => versionsCompatible(base, major, foundMajor));
  }

  return false;
}

/**
 * Compare existing techStack tags against structured signals, languages, README, and description.
 * Reports evidence strength, verified vs. unverified tags, and actionable gaps.
 */
export function auditProjectEvidence(
  currentTechStack: string[],
  evidence: EvidenceAuditInput,
): EvidenceAuditResult {
  const structuredItems = [...evidence.stackSignals, ...evidence.languages];
  const textCorpus = [evidence.description ?? "", evidence.readmeSummary]
    .filter(Boolean)
    .join("\n");

  const verifiedTags: string[] = [];
  const unverifiedTags: string[] = [];
  const noiseTags: string[] = [];

  for (const tag of currentTechStack) {
    if (NOISE_TECH_TAGS.has(tag.trim().toLowerCase())) {
      noiseTags.push(tag);
    }

    const matchedStructured = structuredItems.some((item) =>
      tagMatchesStructuredItem(tag, item),
    );
    const matchedText =
      !matchedStructured && tagMatchesTextCorpus(tag, textCorpus);

    if (matchedStructured || matchedText) {
      verifiedTags.push(tag);
    } else {
      unverifiedTags.push(tag);
    }
  }

  const gaps: string[] = [];
  const hasThinReadme = evidence.readmeSummary.trim().length < 120;
  const hasNoSignals = evidence.stackSignals.length === 0;

  if (evidence.hasFetchError) {
    gaps.push("Repository failed to fetch remotely");
  }
  if (evidence.isUnlinked && !evidence.hasLocalScan && !evidence.localRepoUnavailable) {
    gaps.push("Project has no GitHub URL and no --local scan was provided");
  }
  if (hasNoSignals && !evidence.localRepoUnavailable) {
    gaps.push(
      "No manifest signals detected (common for Xcode/nested repos)",
    );
  }
  if (hasThinReadme && !evidence.localRepoUnavailable) {
    gaps.push("README is missing or very short");
  }
  if (unverifiedTags.length > 0 && !evidence.localRepoUnavailable) {
    gaps.push(
      `${unverifiedTags.length} existing techStack tag${unverifiedTags.length === 1 ? "" : "s"} unverified in fetched files`,
    );
  }
  if (noiseTags.length > 0) {
    gaps.push(
      `${noiseTags.length} tag${noiseTags.length === 1 ? "" : "s"} flagged by noise policy: ${noiseTags.join(", ")}`,
    );
  }

  let evidenceLevel: "HIGH" | "PARTIAL" | "LOW";
  if (
    evidence.hasFetchError ||
    (evidence.isUnlinked && !evidence.hasLocalScan) ||
    (hasThinReadme && hasNoSignals)
  ) {
    evidenceLevel = "LOW";
  } else if (unverifiedTags.length > 0 || hasNoSignals || hasThinReadme) {
    evidenceLevel = "PARTIAL";
  } else {
    evidenceLevel = "HIGH";
  }

  return {
    evidenceLevel,
    verifiedTags,
    unverifiedTags,
    noiseTags,
    gaps,
  };
}

function shouldSkipLocalFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  if (lower === ".env" || lower.startsWith(".env.")) return true;
  if (LOCKFILE_NAMES.has(lower)) return true;
  for (const ext of SECRET_FILE_EXTENSIONS) {
    if (lower.endsWith(ext)) return true;
  }
  return false;
}

function readBoundedLocalFile(filePath: string): string | null {
  try {
    const stat = statSync(filePath);
    if (!stat.isFile() || stat.size > MAX_BLOB_BYTES) return null;
    return readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

function isNoisyDocPath(relPosix: string): boolean {
  const lower = `/${relPosix.toLowerCase()}`;
  return NOISY_DOC_SEGMENTS.some((segment) => lower.includes(segment));
}

function extractLaravelDatabaseSignals(raw: string): string[] {
  const signals: string[] = [];
  const driverRegex = /['"]driver['"]\s*=>\s*['"](mysql|mariadb|pgsql|postgresql|sqlite|sqlsrv)['"]/gi;
  let match: RegExpExecArray | null;
  while ((match = driverRegex.exec(raw)) !== null) {
    const driver = match[1].toLowerCase();
    if (driver === "mysql" || driver === "mariadb") pushUnique(signals, "MySQL");
    else if (driver === "pgsql" || driver === "postgresql") pushUnique(signals, "PostgreSQL");
    else if (driver === "sqlite") pushUnique(signals, "SQLite");
    else if (driver === "sqlsrv") pushUnique(signals, "SQL Server");
  }
  return signals;
}

/**
 * Safely inspect a local repository directory up to depth 4 to extract manifest signals,
 * README summary, Swift imports/patterns, Laravel DB drivers, realtime config, and Unity
 * script usage while skipping lockfiles, secrets, build dirs, and noisy reference docs.
 */
export function scanLocalProjectDir(dirPath: string): LocalScanResult {
  const empty: LocalScanResult = {
    localScanned: true,
    stackSignals: [],
    languages: [],
    readmeSummary: "",
    manifestsFound: [],
    swiftFilesScanned: 0,
  };

  if (!existsSync(dirPath)) {
    return { ...empty, error: "Local directory does not exist" };
  }

  let rootStat;
  try {
    rootStat = statSync(dirPath);
  } catch {
    return { ...empty, error: "Unable to access local directory" };
  }
  if (!rootStat.isDirectory()) {
    return { ...empty, error: "Local path is not a directory" };
  }

  const stackSignals: string[] = [];
  const languages: string[] = [];
  const manifestsFound: string[] = [];
  const swiftHeaders: string[] = [];
  const sourceSignals: string[] = [];
  let csFilesScanned = 0;
  let tsSourceScanned = 0;
  let unityTimelineUsed = false;
  let hasUnityManifest = false;
  let rootReadme: string | null = null;
  let nestedReadme: { depth: number; text: string } | null = null;

  const walk = (currentDir: string, depth: number): void => {
    if (depth > LOCAL_SCAN_MAX_DEPTH) return;
    let entries;
    try {
      entries = readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      const relPosix = path.relative(dirPath, fullPath).split(path.sep).join("/");
      const lowerName = entry.name.toLowerCase();
      const lowerRel = relPosix.toLowerCase();

      if (entry.isDirectory()) {
        if (LOCAL_SKIP_DIRS.has(lowerName)) continue;
        walk(fullPath, depth + 1);
        continue;
      }

      if (!entry.isFile() || shouldSkipLocalFile(entry.name)) continue;

      if (lowerName === "readme.md") {
        if (depth > 0 && isNoisyDocPath(relPosix)) continue;
        const text = readBoundedLocalFile(fullPath);
        if (text) {
          if (depth === 0 && !rootReadme) {
            rootReadme = text;
            pushUnique(manifestsFound, relPosix);
          } else if (depth > 0 && (!nestedReadme || depth < nestedReadme.depth)) {
            nestedReadme = { depth, text };
            pushUnique(manifestsFound, relPosix);
          }
        }
        continue;
      }

      if (lowerName.endsWith(".swift")) {
        const content = readBoundedLocalFile(fullPath);
        if (content) {
          if (swiftHeaders.length < MAX_SWIFT_FILES) {
            swiftHeaders.push(
              content.split(/\r?\n/).slice(0, MAX_SWIFT_HEADER_LINES).join("\n"),
            );
            pushUnique(languages, "Swift");
          }
          if (/generativelanguage\.googleapis\.com|\bgemini-\d/i.test(content)) {
            pushUnique(sourceSignals, "Google Gemini");
          }
          if (/\b(?:URLSessionWebSocketTask|WebSocket)\b/.test(content)) {
            pushUnique(sourceSignals, "WebSockets");
          }
        }
        continue;
      }

      if (
        lowerName.endsWith(".cs") &&
        (lowerRel.includes("assets/scripts/") || lowerRel.includes("assets/script/")) &&
        csFilesScanned < MAX_SOURCE_SCAN_FILES
      ) {
        const content = readBoundedLocalFile(fullPath);
        if (content) {
          csFilesScanned += 1;
          pushUnique(languages, "C#");
          if (/\b(?:PlayableDirector|TimelineAsset|UnityEngine\.Timeline)\b/.test(content)) {
            unityTimelineUsed = true;
          }
          if (/\b(?:HapticFeedbackManager|CHHapticEngine|CoreHaptics)\b/.test(content)) {
            pushUnique(sourceSignals, "Core Haptics");
          }
          if (/\bisometric\b/i.test(content)) {
            pushUnique(sourceSignals, "Isometric Grid Engine");
          }
        }
        continue;
      }

      if (
        (lowerName.endsWith(".ts") || lowerName.endsWith(".tsx") || lowerName.endsWith(".js")) &&
        /(?:pusher|soketi|realtime|ws)\.(?:ts|tsx|js)$/i.test(lowerName) &&
        tsSourceScanned < MAX_SOURCE_SCAN_FILES
      ) {
        const content = readBoundedLocalFile(fullPath);
        if (content) {
          tsSourceScanned += 1;
          if (/\b(?:NEXT_PUBLIC_SOKETI_HOST|SOKETI_HOST)\b/.test(content)) {
            pushUnique(sourceSignals, "Soketi");
          }
        }
        continue;
      }

      let matchedManifest = false;
      const manifests: RepoManifestBlobs = {};

      if (lowerName === "package.json") {
        manifests.packageJson = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.packageJson);
      } else if (lowerName === "go.mod") {
        manifests.goMod = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.goMod);
        if (matchedManifest) pushUnique(languages, "Go");
      } else if (lowerName === "cargo.toml") {
        manifests.cargoToml = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.cargoToml);
        if (matchedManifest) pushUnique(languages, "Rust");
      } else if (lowerName === "package.swift") {
        manifests.packageSwift = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.packageSwift);
        if (matchedManifest) pushUnique(languages, "Swift");
      } else if (lowerName === "package.resolved") {
        manifests.packageResolved = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.packageResolved);
      } else if (lowerName === "composer.json") {
        manifests.composerJson = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.composerJson);
        if (matchedManifest) pushUnique(languages, "PHP");
      } else if (lowerRel.endsWith("config/database.php")) {
        const dbConfig = readBoundedLocalFile(fullPath);
        if (dbConfig) {
          matchedManifest = true;
          for (const sig of extractLaravelDatabaseSignals(dbConfig)) {
            pushUnique(sourceSignals, sig);
          }
        }
      } else if (lowerName === "pyproject.toml") {
        manifests.pyprojectToml = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.pyprojectToml);
        if (matchedManifest) pushUnique(languages, "Python");
      } else if (lowerRel.endsWith("prisma/schema.prisma")) {
        manifests.prismaSchema = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.prismaSchema);
      } else if (lowerName === "dockerfile") {
        manifests.dockerfile = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.dockerfile);
      } else if (
        lowerName === "docker-compose.yml" ||
        lowerName === "compose.yml"
      ) {
        manifests.dockerCompose = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.dockerCompose);
      } else if (lowerRel.endsWith("packages/manifest.json")) {
        manifests.unityManifestJson = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.unityManifestJson);
        if (matchedManifest) {
          hasUnityManifest = true;
          pushUnique(languages, "C#");
        }
      } else if (lowerRel.endsWith("projectsettings/projectversion.txt")) {
        manifests.unityProjectVersionTxt = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.unityProjectVersionTxt);
        if (matchedManifest) pushUnique(languages, "C#");
      } else if (lowerName === "project.godot") {
        manifests.projectGodot = readBoundedLocalFile(fullPath);
        matchedManifest = Boolean(manifests.projectGodot);
      }

      if (matchedManifest) {
        pushUnique(manifestsFound, relPosix);
        for (const sig of extractStackSignals(manifests)) {
          pushUnique(stackSignals, sig);
          if (sig.startsWith("TypeScript")) pushUnique(languages, "TypeScript");
          if (sig === "C#") pushUnique(languages, "C#");
          if (sig === "GDScript") pushUnique(languages, "GDScript");
        }
      }
    }
  };

  walk(dirPath, 0);

  if (swiftHeaders.length > 0) {
    for (const mod of extractSwiftImportSignals(swiftHeaders)) {
      pushUnique(stackSignals, mod);
    }
  }

  for (const sig of sourceSignals) {
    pushUnique(stackSignals, sig);
  }

  const filteredSignals =
    hasUnityManifest && !unityTimelineUsed
      ? stackSignals.filter((sig) => sig !== "Timeline")
      : stackSignals;

  return {
    localScanned: true,
    stackSignals: filteredSignals,
    languages,
    readmeSummary: summarizeReadme(
      rootReadme ?? (nestedReadme as { depth: number; text: string } | null)?.text ?? "",
      DEFAULT_README_MAX_CHARS,
    ),
    manifestsFound,
    swiftFilesScanned: swiftHeaders.length,
  };
}

function readConfig(): SyncConfig {
  const raw = readFileSync(CONFIG_PATH, "utf8");
  const parsed = JSON.parse(raw) as Partial<SyncConfig>;
  return {
    owner: parsed.owner?.trim() || "Verzional",
    orgs: Array.isArray(parsed.orgs)
      ? parsed.orgs.map((o) => String(o).trim()).filter(Boolean)
      : [],
    curatedTopic: parsed.curatedTopic?.trim() || "portfolio",
    ignoreRepos: Array.isArray(parsed.ignoreRepos)
      ? parsed.ignoreRepos.map((r) => String(r).trim()).filter(Boolean)
      : [],
    retiredHomepageProjects: Array.isArray(parsed.retiredHomepageProjects)
      ? parsed.retiredHomepageProjects.map((r) => String(r).trim().toLowerCase()).filter(Boolean)
      : [],
    noLocalRepoProjects: Array.isArray(parsed.noLocalRepoProjects)
      ? parsed.noLocalRepoProjects.map((r) => String(r).trim().toLowerCase()).filter(Boolean)
      : [],
  };
}

function parseLocalArg(raw: string): LocalTargetSpec | null {
  const eqIndex = raw.indexOf("=");
  if (eqIndex <= 0 || eqIndex === raw.length - 1) return null;
  const target = raw.slice(0, eqIndex).trim();
  const dir = raw.slice(eqIndex + 1).trim();
  if (!target || !dir) return null;
  return { target, dir };
}

function parseCliArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    discover: false,
    onlyAdded: false,
    onlyExisting: false,
    noTopic: false,
    includePrivate: false,
    addRepos: [],
    localTargets: [],
    limit: DEFAULT_LIMIT,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--discover") {
      options.discover = true;
    } else if (arg === "--only-added") {
      options.onlyAdded = true;
    } else if (arg === "--only-existing") {
      options.onlyExisting = true;
    } else if (arg === "--no-topic") {
      options.noTopic = true;
    } else if (arg === "--include-private") {
      options.includePrivate = true;
    } else if (arg === "--add" && argv[i + 1]) {
      options.addRepos.push(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith("--add=")) {
      options.addRepos.push(arg.slice("--add=".length));
    } else if (arg === "--local" && argv[i + 1]) {
      const parsed = parseLocalArg(argv[i + 1]);
      if (parsed) options.localTargets.push(parsed);
      i += 1;
    } else if (arg.startsWith("--local=")) {
      const parsed = parseLocalArg(arg.slice("--local=".length));
      if (parsed) options.localTargets.push(parsed);
    } else if (arg === "--owner" && argv[i + 1]) {
      options.ownerOverride = argv[i + 1].trim();
      i += 1;
    } else if (arg.startsWith("--owner=")) {
      options.ownerOverride = arg.slice("--owner=".length).trim();
    } else if (arg === "--orgs" && argv[i + 1]) {
      options.orgsOverride = argv[i + 1]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      i += 1;
    } else if (arg.startsWith("--orgs=")) {
      options.orgsOverride = arg
        .slice("--orgs=".length)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === "--topic" && argv[i + 1]) {
      options.topicOverride = argv[i + 1].trim();
      i += 1;
    } else if (arg.startsWith("--topic=")) {
      options.topicOverride = arg.slice("--topic=".length).trim();
    } else if (arg === "--limit" && argv[i + 1]) {
      const n = Number.parseInt(argv[i + 1], 10);
      if (Number.isFinite(n) && n > 0) options.limit = n;
      i += 1;
    } else if (arg.startsWith("--limit=")) {
      const n = Number.parseInt(arg.slice("--limit=".length), 10);
      if (Number.isFinite(n) && n > 0) options.limit = n;
    }
  }

  return options;
}

function runGh(args: string[]): string {
  return execFileSync("gh", args, {
    encoding: "utf8",
    maxBuffer: MAX_EXEC_BUFFER,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function ensureGhAuthenticated(): void {
  try {
    execFileSync("gh", ["auth", "status"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    console.error(
      "Error: GitHub CLI is not authenticated. Run `gh auth login` and retry.",
    );
    process.exit(1);
  }
}

function detectSelfRepoFullName(): string | undefined {
  try {
    const remoteUrl = execFileSync("git", ["remote", "get-url", "origin"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return parseGithubRepoUrl(remoteUrl)?.fullName;
  } catch {
    return undefined;
  }
}

function fetchPinnedRepoNames(owner: string): Set<string> {
  const query = `
    query($login: String!) {
      user(login: $login) {
        pinnedItems(first: 6, types: REPOSITORY) {
          nodes {
            ... on Repository {
              nameWithOwner
            }
          }
        }
      }
    }
  `;

  try {
    const stdout = runGh([
      "api",
      "graphql",
      "--cache",
      "15m",
      "-f",
      `query=${query}`,
      "-f",
      `login=${owner}`,
    ]);
    const json = JSON.parse(stdout) as {
      data?: {
        user?: {
          pinnedItems?: {
            nodes?: Array<{ nameWithOwner?: string } | null>;
          };
        };
      };
    };
    const nodes = json.data?.user?.pinnedItems?.nodes ?? [];
    return new Set(
      nodes
        .map((n) => n?.nameWithOwner?.toLowerCase())
        .filter((n): n is string => Boolean(n)),
    );
  } catch {
    return new Set();
  }
}

function fetchReposForAccount(
  account: string,
  limit: number,
  includePrivate: boolean,
): { repos: GhRepoListItem[]; error?: string } {
  const args = [
    "repo",
    "list",
    account,
    "--limit",
    String(limit),
    "--json",
    "nameWithOwner,name,owner,description,url,homepageUrl,isFork,isArchived,isPrivate,pushedAt,stargazerCount,repositoryTopics,primaryLanguage,latestRelease",
  ];
  if (!includePrivate) {
    args.push("--visibility", "public");
  }

  try {
    const stdout = runGh(args);
    const parsed = JSON.parse(stdout) as GhRepoListItem[];
    return { repos: Array.isArray(parsed) ? parsed : [] };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { repos: [], error: message };
  }
}

function findCuratedTopicRepos(
  accounts: string[],
  topic: string,
  limit: number,
  includePrivate: boolean,
  ignoreLower: Set<string>,
  existingLower: Set<string>,
): { repos: ParsedGithubRepo[]; errors: RepoErrorEntry[] } {
  const found: ParsedGithubRepo[] = [];
  const seen = new Set<string>();
  const errors: RepoErrorEntry[] = [];

  for (const account of accounts) {
    try {
      const stdout = runGh([
        "search",
        "repos",
        "--owner",
        account,
        "--topic",
        topic,
        "--limit",
        String(limit),
        "--json",
        "fullName,isPrivate,visibility",
      ]);
      const items = JSON.parse(stdout) as GhSearchRepoItem[];
      for (const item of Array.isArray(items) ? items : []) {
        const isPrivate =
          Boolean(item.isPrivate) ||
          item.visibility?.toUpperCase() === "PRIVATE";
        if (isPrivate && !includePrivate) continue;
        const parsed = parseRepoSlug(item.fullName);
        if (!parsed) continue;
        const key = parsed.fullName.toLowerCase();
        if (seen.has(key) || ignoreLower.has(key) || existingLower.has(key)) {
          continue;
        }
        seen.add(key);
        found.push(parsed);
      }
    } catch (err) {
      errors.push({
        repo: `${account} (topic:${topic})`,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { repos: found, errors };
}

function safeBlobText(blob: GraphqlBlob | null | undefined): string | null {
  if (!blob || blob.isBinary) return null;
  if (typeof blob.byteSize === "number" && blob.byteSize > MAX_BLOB_BYTES) {
    return null;
  }
  return typeof blob.text === "string" ? blob.text : null;
}

function buildBatchGraphqlQuery(repos: ParsedGithubRepo[]): string {
  const repoSelections = repos
    .map((repo, idx) => {
      const alias = `r${idx}`;
      const ownerJson = JSON.stringify(repo.owner);
      const nameJson = JSON.stringify(repo.name);
      return `
  ${alias}: repository(owner: ${ownerJson}, name: ${nameJson}) {
    nameWithOwner
    description
    url
    homepageUrl
    isPrivate
    isArchived
    pushedAt
    stargazerCount
    repositoryTopics(first: 12) {
      nodes {
        topic { name }
      }
    }
    languages(first: 8, orderBy: { field: SIZE, direction: DESC }) {
      edges {
        size
        node { name }
      }
    }
    latestRelease {
      tagName
      url
      publishedAt
    }
    rootTree: object(expression: "HEAD:") {
      ... on Tree {
        entries { name }
      }
    }
    readmeUpper: object(expression: "HEAD:README.md") {
      ... on Blob { byteSize isBinary text }
    }
    readmeLower: object(expression: "HEAD:readme.md") {
      ... on Blob { byteSize isBinary text }
    }
    packageJson: object(expression: "HEAD:package.json") {
      ... on Blob { byteSize isBinary text }
    }
    goMod: object(expression: "HEAD:go.mod") {
      ... on Blob { byteSize isBinary text }
    }
    cargoToml: object(expression: "HEAD:Cargo.toml") {
      ... on Blob { byteSize isBinary text }
    }
    packageSwift: object(expression: "HEAD:Package.swift") {
      ... on Blob { byteSize isBinary text }
    }
    packageResolved: object(expression: "HEAD:Package.resolved") {
      ... on Blob { byteSize isBinary text }
    }
    composerJson: object(expression: "HEAD:composer.json") {
      ... on Blob { byteSize isBinary text }
    }
    pyprojectToml: object(expression: "HEAD:pyproject.toml") {
      ... on Blob { byteSize isBinary text }
    }
    prismaSchema: object(expression: "HEAD:prisma/schema.prisma") {
      ... on Blob { byteSize isBinary text }
    }
    dockerfile: object(expression: "HEAD:Dockerfile") {
      ... on Blob { byteSize isBinary text }
    }
    dockerComposeYml: object(expression: "HEAD:docker-compose.yml") {
      ... on Blob { byteSize isBinary text }
    }
    composeYml: object(expression: "HEAD:compose.yml") {
      ... on Blob { byteSize isBinary text }
    }
    unityManifestJson: object(expression: "HEAD:Packages/manifest.json") {
      ... on Blob { byteSize isBinary text }
    }
    unityProjectVersionTxt: object(expression: "HEAD:ProjectSettings/ProjectVersion.txt") {
      ... on Blob { byteSize isBinary text }
    }
    projectGodot: object(expression: "HEAD:project.godot") {
      ... on Blob { byteSize isBinary text }
    }
  }`;
    })
    .join("\n");

  return `query {\n${repoSelections}\n}`;
}

function toEnrichedSnapshot(node: GraphqlRepoNode): EnrichedRepoSnapshot {
  const topics = (node.repositoryTopics?.nodes ?? [])
    .map((entry) => entry?.topic?.name?.trim())
    .filter((t): t is string => Boolean(t));

  const languages = (node.languages?.edges ?? [])
    .map((edge) => edge?.node?.name?.trim())
    .filter((l): l is string => Boolean(l));

  const rootEntries = (node.rootTree?.entries ?? [])
    .map((entry) => entry?.name?.trim())
    .filter((name): name is string => Boolean(name))
    .slice(0, 40);

  const manifests: RepoManifestBlobs = {
    packageJson: safeBlobText(node.packageJson),
    goMod: safeBlobText(node.goMod),
    cargoToml: safeBlobText(node.cargoToml),
    packageSwift: safeBlobText(node.packageSwift),
    packageResolved: safeBlobText(node.packageResolved),
    composerJson: safeBlobText(node.composerJson),
    pyprojectToml: safeBlobText(node.pyprojectToml),
    prismaSchema: safeBlobText(node.prismaSchema),
    dockerfile: safeBlobText(node.dockerfile),
    dockerCompose:
      safeBlobText(node.dockerComposeYml) ?? safeBlobText(node.composeYml),
    unityManifestJson: safeBlobText(node.unityManifestJson),
    unityProjectVersionTxt: safeBlobText(node.unityProjectVersionTxt),
    projectGodot: safeBlobText(node.projectGodot),
  };

  const readmeRaw =
    safeBlobText(node.readmeUpper) ?? safeBlobText(node.readmeLower) ?? "";

  return {
    fullName: node.nameWithOwner,
    url: node.url,
    visibility: node.isPrivate ? "PRIVATE" : "PUBLIC",
    isArchived: Boolean(node.isArchived),
    description: node.description?.trim() || null,
    homepageUrl: node.homepageUrl?.trim() || null,
    pushedAt: node.pushedAt ?? null,
    stargazerCount: node.stargazerCount ?? 0,
    topics,
    languages,
    latestRelease: node.latestRelease
      ? {
          tagName: node.latestRelease.tagName,
          url: node.latestRelease.url,
          publishedAt: node.latestRelease.publishedAt ?? null,
        }
      : null,
    rootEntries,
    stackSignals: extractStackSignals(manifests),
    readmeSummary: summarizeReadme(readmeRaw, DEFAULT_README_MAX_CHARS),
  };
}

function enrichReposInBatches(targets: ParsedGithubRepo[]): {
  snapshots: Map<string, EnrichedRepoSnapshot>;
  fetchErrors: Map<string, string>;
} {
  const snapshots = new Map<string, EnrichedRepoSnapshot>();
  const fetchErrors = new Map<string, string>();

  for (let i = 0; i < targets.length; i += GRAPHQL_BATCH_SIZE) {
    const chunk = targets.slice(i, i + GRAPHQL_BATCH_SIZE);
    const query = buildBatchGraphqlQuery(chunk);

    let rawJson = "";
    let commandError: unknown = null;
    try {
      rawJson = runGh([
        "api",
        "graphql",
        "--cache",
        "15m",
        "-f",
        `query=${query}`,
      ]);
    } catch (err) {
      commandError = err;
      const maybeStdout =
        err && typeof err === "object" && "stdout" in err
          ? (err as { stdout?: unknown }).stdout
          : undefined;
      if (typeof maybeStdout === "string") {
        rawJson = maybeStdout;
      } else if (Buffer.isBuffer(maybeStdout)) {
        rawJson = maybeStdout.toString("utf8");
      }
    }

    if (!rawJson.trim()) {
      const msg =
        commandError instanceof Error
          ? commandError.message
          : "Empty response from gh api graphql";
      for (const repo of chunk) {
        fetchErrors.set(repo.fullName.toLowerCase(), msg);
      }
      continue;
    }

    let parsed: {
      data?: Record<string, GraphqlRepoNode | null>;
      errors?: Array<{ path?: Array<string | number>; message?: string }>;
    };
    try {
      parsed = JSON.parse(rawJson) as typeof parsed;
    } catch {
      const msg =
        commandError instanceof Error
          ? commandError.message
          : "Failed to parse GraphQL JSON response";
      for (const repo of chunk) {
        fetchErrors.set(repo.fullName.toLowerCase(), msg);
      }
      continue;
    }

    const errorsByAlias = new Map<string, string>();
    for (const gqlErr of parsed.errors ?? []) {
      const alias = gqlErr.path?.[0];
      if (typeof alias === "string" && gqlErr.message) {
        errorsByAlias.set(alias, gqlErr.message);
      }
    }

    chunk.forEach((repo, idx) => {
      const alias = `r${idx}`;
      const key = repo.fullName.toLowerCase();
      const node = parsed.data?.[alias];
      if (!node) {
        fetchErrors.set(
          key,
          errorsByAlias.get(alias) ?? "Repository not found or inaccessible",
        );
        return;
      }
      snapshots.set(key, toEnrichedSnapshot(node));
    });
  }

  return { snapshots, fetchErrors };
}

function checkExistingImages(project: Project): {
  declaredCount: number;
  missingImages: string[];
} {
  const missingImages: string[] = [];
  for (const imgPath of project.images) {
    const relative = imgPath.replace(/^\/+/, "");
    const absPath = path.join(PUBLIC_DIR, relative);
    if (!existsSync(absPath)) {
      missingImages.push(imgPath);
    }
  }
  return {
    declaredCount: project.images.length,
    missingImages,
  };
}

function toProjectSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function checkCandidateImageDir(repoName: string): {
  slug: string;
  assetDir: string;
  exists: boolean;
  files: string[];
} {
  const slug = toProjectSlug(repoName);
  const absDir = path.join(PROJECT_IMAGES_DIR, slug);
  const assetDir = `public/images/projects/${slug}/`;
  if (!existsSync(absDir)) {
    return { slug, assetDir, exists: false, files: [] };
  }
  try {
    if (!statSync(absDir).isDirectory()) {
      return { slug, assetDir, exists: false, files: [] };
    }
    const files = readdirSync(absDir)
      .filter((name) => !name.startsWith("."))
      .sort();
    return { slug, assetDir, exists: true, files };
  } catch {
    return { slug, assetDir, exists: false, files: [] };
  }
}

function main(): void {
  const opts = parseCliArgs(process.argv.slice(2));
  ensureGhAuthenticated();

  const config = readConfig();
  const owner = opts.ownerOverride || config.owner;
  const orgs = opts.orgsOverride ?? config.orgs;
  const curatedTopic = opts.topicOverride ?? config.curatedTopic;
  const accounts = [owner, ...orgs.filter((org) => org.toLowerCase() !== owner.toLowerCase())];
  const ignoreLower = new Set(config.ignoreRepos.map((r) => r.toLowerCase()));
  const selfRepoFullName = detectSelfRepoFullName();

  const linkedExisting: Array<{ project: Project; parsed: ParsedGithubRepo }> = [];
  const unlinkedExisting: Project[] = [];
  const existingFullNames = new Set<string>();

  for (const project of projectsData) {
    const parsed = project.githubUrl ? parseGithubRepoUrl(project.githubUrl) : null;
    if (parsed) {
      linkedExisting.push({ project, parsed });
      existingFullNames.add(parsed.fullName);
    } else {
      unlinkedExisting.push(project);
    }
  }

  const existingLower = new Set(
    [...existingFullNames].map((entry) => entry.toLowerCase()),
  );

  if (opts.discover) {
    const pinnedSet = fetchPinnedRepoNames(owner);
    const collected: DiscoveryRepoInput[] = [];
    const errors: RepoErrorEntry[] = [];

    for (const account of accounts) {
      const { repos, error } = fetchReposForAccount(
        account,
        opts.limit,
        opts.includePrivate,
      );
      if (error) {
        errors.push({ repo: account, error });
        continue;
      }
      for (const repo of repos) {
        const nameWithOwner = repo.nameWithOwner;
        collected.push({
          nameWithOwner,
          owner: repo.owner?.login,
          name: repo.name,
          description: repo.description,
          url: repo.url,
          homepageUrl: repo.homepageUrl,
          isFork: repo.isFork,
          isArchived: repo.isArchived,
          isPrivate: repo.isPrivate,
          isPinned: pinnedSet.has(nameWithOwner.toLowerCase()),
          pushedAt: repo.pushedAt,
          stargazerCount: repo.stargazerCount,
          topics: (repo.repositoryTopics ?? [])
            .map((t) => t?.name ?? "")
            .filter(Boolean),
          primaryLanguage: repo.primaryLanguage?.name ?? null,
          latestReleaseTag: repo.latestRelease?.tagName ?? null,
          hasRelease: Boolean(repo.latestRelease?.tagName),
        });
      }
    }

    const candidates = filterDiscoveryCandidates(collected, {
      existingFullNames,
      ignoreRepos: ignoreLower,
      selfRepoFullName,
      owner,
    });

    const uniqueRawCount = new Set(
      collected.map((r) => r.nameWithOwner.toLowerCase()),
    ).size;

    const payload = {
      mode: "discover" as const,
      generatedAt: new Date().toISOString(),
      owner,
      orgs,
      selfRepo: selfRepoFullName ?? null,
      ignoredCount: Math.max(0, uniqueRawCount - candidates.length),
      candidates,
      ...(errors.length > 0 ? { errors } : {}),
    };

    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  // Curated deep-sync mode
  const targetMap = new Map<string, ParsedGithubRepo>();
  const addedLower = new Set<string>();
  const topicLower = new Set<string>();
  const errors: RepoErrorEntry[] = [];

  if (!opts.onlyAdded) {
    for (const item of linkedExisting) {
      targetMap.set(item.parsed.fullName.toLowerCase(), item.parsed);
    }
  }

  for (const rawAdd of opts.addRepos) {
    const parsed = parseRepoSlug(rawAdd) ?? parseGithubRepoUrl(rawAdd);
    if (!parsed) {
      errors.push({
        repo: rawAdd,
        error: "Invalid --add target; expected owner/name or GitHub repo URL",
      });
      continue;
    }
    const key = parsed.fullName.toLowerCase();
    targetMap.set(key, parsed);
    if (!existingLower.has(key)) {
      addedLower.add(key);
    }
  }

  if (!opts.onlyAdded && !opts.onlyExisting && !opts.noTopic && curatedTopic) {
    const topicResult = findCuratedTopicRepos(
      accounts,
      curatedTopic,
      opts.limit,
      opts.includePrivate,
      ignoreLower,
      existingLower,
    );
    errors.push(...topicResult.errors);
    for (const repo of topicResult.repos) {
      const key = repo.fullName.toLowerCase();
      if (!targetMap.has(key)) {
        targetMap.set(key, repo);
        topicLower.add(key);
      }
    }
  }

  const targets = [...targetMap.values()];
  const { snapshots, fetchErrors } = enrichReposInBatches(targets);

  for (const [repoKey, message] of fetchErrors.entries()) {
    errors.push({ repo: repoKey, error: message });
  }

  const localScansByTarget = new Map<string, LocalScanResult>();
  for (const spec of opts.localTargets) {
    const scanResult = scanLocalProjectDir(path.resolve(spec.dir));
    if (scanResult.error) {
      errors.push({ repo: spec.target, error: `local scan failed: ${scanResult.error}` });
      continue;
    }
    localScansByTarget.set(spec.target.toLowerCase(), scanResult);
  }

  const findLocalScanForProject = (
    project: Project,
    parsedRepo?: ParsedGithubRepo | null,
  ): LocalScanResult | null => {
    const candidates = [
      project.id.toLowerCase(),
      project.title.toLowerCase(),
      toProjectSlug(project.title),
      parsedRepo?.fullName.toLowerCase(),
      parsedRepo?.name.toLowerCase(),
    ].filter((value): value is string => Boolean(value));

    for (const candidate of candidates) {
      const hit = localScansByTarget.get(candidate);
      if (hit) return hit;
    }
    return null;
  };

  const findLocalScanForRepo = (repo: ParsedGithubRepo): LocalScanResult | null => {
    return (
      localScansByTarget.get(repo.fullName.toLowerCase()) ??
      localScansByTarget.get(repo.name.toLowerCase()) ??
      localScansByTarget.get(toProjectSlug(repo.name)) ??
      null
    );
  };

  const mergeLocalIntoSnapshot = (
    snapshot: EnrichedRepoSnapshot | null,
    local: LocalScanResult | null,
  ) => {
    if (!snapshot && !local) return null;
    if (!local) return snapshot;
    if (!snapshot) {
      return {
        localScanned: true,
        manifestsFound: local.manifestsFound,
        swiftFilesScanned: local.swiftFilesScanned,
        stackSignals: local.stackSignals,
        languages: local.languages,
        readmeSummary: local.readmeSummary,
      };
    }

    const mergedSignals: string[] = [];
    for (const sig of [...snapshot.stackSignals, ...local.stackSignals]) {
      pushUnique(mergedSignals, sig);
    }
    const mergedLanguages: string[] = [];
    for (const lang of [...snapshot.languages, ...local.languages]) {
      pushUnique(mergedLanguages, lang);
    }

    const readmeSummary =
      local.readmeSummary.length >= 120
        ? local.readmeSummary
        : snapshot.readmeSummary || local.readmeSummary;

    return {
      ...snapshot,
      localScanned: true,
      manifestsFound: local.manifestsFound,
      swiftFilesScanned: local.swiftFilesScanned,
      stackSignals: mergedSignals,
      languages: mergedLanguages,
      readmeSummary,
    };
  };

  const retiredHomepageSet = new Set(config.retiredHomepageProjects);
  const noLocalRepoSet = new Set(config.noLocalRepoProjects);

  const matchesConfigProject = (
    set: Set<string>,
    project: Project,
    parsedRepo?: ParsedGithubRepo | null,
  ): boolean => {
    const keys = [
      project.id.toLowerCase(),
      project.title.toLowerCase(),
      toProjectSlug(project.title),
      parsedRepo?.fullName.toLowerCase(),
      parsedRepo?.name.toLowerCase(),
    ].filter((value): value is string => Boolean(value));
    return keys.some((key) => set.has(key));
  };

  const existingProjects = opts.onlyAdded
    ? []
    : linkedExisting.map(({ project, parsed }) => {
        const key = parsed.fullName.toLowerCase();
        const remoteSnapshot = snapshots.get(key) ?? null;
        const localScan = findLocalScanForProject(project, parsed);
        const mergedRepo = mergeLocalIntoSnapshot(remoteSnapshot, localScan);
        const fetchError = fetchErrors.get(key) ?? null;
        const assets = checkExistingImages(project);
        const liveUrlStatus = matchesConfigProject(retiredHomepageSet, project, parsed)
          ? ("retired" as const)
          : null;

        const evidenceAudit = auditProjectEvidence(project.techStack, {
          stackSignals: mergedRepo?.stackSignals ?? [],
          languages: mergedRepo?.languages ?? [],
          readmeSummary: mergedRepo?.readmeSummary ?? "",
          description: remoteSnapshot?.description ?? null,
          hasLocalScan: Boolean(localScan),
          hasFetchError: Boolean(fetchError && !localScan),
        });

        return {
          id: project.id,
          title: project.title,
          categories: project.categories,
          layout: project.layout ?? null,
          currentLiveUrl: project.liveUrl ?? null,
          ...(liveUrlStatus ? { liveUrlStatus } : {}),
          currentGithubUrl: project.githubUrl ?? null,
          currentTechStack: project.techStack,
          currentDesc: project.desc,
          assets,
          repo: mergedRepo,
          evidenceAudit,
          ...(fetchError ? { fetchError } : {}),
        };
      });

  const unlinkedProjects = opts.onlyAdded
    ? []
    : unlinkedExisting.map((project) => {
        const localScan = findLocalScanForProject(project, null);
        const localRepoUnavailable = matchesConfigProject(noLocalRepoSet, project, null);
        const evidenceAudit = auditProjectEvidence(project.techStack, {
          stackSignals: localScan?.stackSignals ?? [],
          languages: localScan?.languages ?? [],
          readmeSummary: localScan?.readmeSummary ?? "",
          description: null,
          hasLocalScan: Boolean(localScan),
          isUnlinked: true,
          localRepoUnavailable,
        });

        return {
          id: project.id,
          title: project.title,
          categories: project.categories,
          currentLiveUrl: project.liveUrl ?? null,
          ...(localRepoUnavailable ? { localRepoUnavailable: true } : {}),
          currentTechStack: project.techStack,
          currentDesc: project.desc,
          assets: checkExistingImages(project),
          repo: localScan
            ? {
                localScanned: true,
                manifestsFound: localScan.manifestsFound,
                swiftFilesScanned: localScan.swiftFilesScanned,
                stackSignals: localScan.stackSignals,
                languages: localScan.languages,
                readmeSummary: localScan.readmeSummary,
              }
            : null,
          evidenceAudit,
        };
      });

  const newCuratedRepos = targets
    .filter((repo) => {
      const key = repo.fullName.toLowerCase();
      return addedLower.has(key) || topicLower.has(key);
    })
    .map((repo) => {
      const key = repo.fullName.toLowerCase();
      const remoteSnapshot = snapshots.get(key) ?? null;
      const localScan = findLocalScanForRepo(repo);
      const mergedRepo = mergeLocalIntoSnapshot(remoteSnapshot, localScan);
      const fetchError = fetchErrors.get(key) ?? null;
      const source = addedLower.has(key) ? "add" : "topic";

      const audit = auditProjectEvidence([], {
        stackSignals: mergedRepo?.stackSignals ?? [],
        languages: mergedRepo?.languages ?? [],
        readmeSummary: mergedRepo?.readmeSummary ?? "",
        description: remoteSnapshot?.description ?? null,
        hasLocalScan: Boolean(localScan),
        hasFetchError: Boolean(fetchError && !localScan),
      });

      return {
        fullName: repo.fullName,
        source,
        assets: checkCandidateImageDir(repo.name),
        repo: mergedRepo,
        evidenceLevel: audit.evidenceLevel,
        gaps: audit.gaps,
        ...(fetchError ? { fetchError } : {}),
      };
    });

  const payload = {
    mode: "sync" as const,
    generatedAt: new Date().toISOString(),
    curatedTopic:
      opts.onlyAdded || opts.onlyExisting || opts.noTopic ? null : curatedTopic,
    existingProjects,
    unlinkedProjects,
    newCuratedRepos,
    errors,
  };

  console.log(JSON.stringify(payload, null, 2));
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  main();
}
