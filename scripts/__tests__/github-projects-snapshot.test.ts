import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import {
  auditProjectEvidence,
  extractStackSignals,
  extractSwiftImportSignals,
  filterDiscoveryCandidates,
  parseGithubRepoUrl,
  scanLocalProjectDir,
  summarizeReadme,
  type DiscoveryRepoInput,
} from "../github-projects-snapshot";

describe("parseGithubRepoUrl", () => {
  it("parses personal, org, .git, trailing slash, and SSH GitHub URLs", () => {
    assert.deepEqual(
      parseGithubRepoUrl("https://github.com/Verzional/C-Think"),
      { owner: "Verzional", name: "C-Think", fullName: "Verzional/C-Think" },
    );
    assert.deepEqual(
      parseGithubRepoUrl("https://github.com/IMT-SU-25-26/13th-NPLC-CP.git"),
      {
        owner: "IMT-SU-25-26",
        name: "13th-NPLC-CP",
        fullName: "IMT-SU-25-26/13th-NPLC-CP",
      },
    );
    assert.deepEqual(
      parseGithubRepoUrl("http://www.github.com/M7-C5/alcove/"),
      { owner: "M7-C5", name: "alcove", fullName: "M7-C5/alcove" },
    );
    assert.deepEqual(
      parseGithubRepoUrl("git@github.com:Verzional/Portfolio.git"),
      { owner: "Verzional", name: "Portfolio", fullName: "Verzional/Portfolio" },
    );
  });

  it("returns null for non-GitHub hosts, sub-paths, and invalid strings", () => {
    assert.equal(parseGithubRepoUrl("https://verzional.itch.io/count-downcula"), null);
    assert.equal(parseGithubRepoUrl("https://testflight.apple.com/join/aRNgbs5r"), null);
    assert.equal(parseGithubRepoUrl("https://gitlab.com/Verzional/demo"), null);
    assert.equal(parseGithubRepoUrl("https://github.com/Verzional"), null);
    assert.equal(
      parseGithubRepoUrl("https://github.com/Verzional/agy-statusline/releases"),
      null,
    );
    assert.equal(parseGithubRepoUrl(""), null);
    assert.equal(parseGithubRepoUrl("not-a-url"), null);
  });
});

describe("filterDiscoveryCandidates", () => {
  const baseRepos: DiscoveryRepoInput[] = [
    {
      nameWithOwner: "Verzional/bare-repo",
      url: "https://github.com/Verzional/bare-repo",
      pushedAt: "2026-01-01T00:00:00Z",
    },
    {
      nameWithOwner: "Verzional/released-homepage",
      url: "https://github.com/Verzional/released-homepage",
      description: "Shipped tool with releases and site",
      homepageUrl: "https://tool.example.com",
      latestReleaseTag: "v1.2.0",
      hasRelease: true,
      stargazerCount: 3,
      pushedAt: "2026-06-01T00:00:00Z",
    },
    {
      nameWithOwner: "Verzional/pinned-gem",
      url: "https://github.com/Verzional/pinned-gem",
      description: "Flagship pinned project",
      isPinned: true,
      stargazerCount: 1,
      pushedAt: "2026-05-01T00:00:00Z",
    },
    {
      nameWithOwner: "Verzional/forked-lib",
      url: "https://github.com/Verzional/forked-lib",
      isFork: true,
    },
    {
      nameWithOwner: "Verzional/old-archived",
      url: "https://github.com/Verzional/old-archived",
      isArchived: true,
    },
    {
      nameWithOwner: "Verzional/Verzional",
      url: "https://github.com/Verzional/Verzional",
    },
    {
      nameWithOwner: "Verzional/dotfiles",
      url: "https://github.com/Verzional/dotfiles",
    },
    {
      nameWithOwner: "Verzional/Portfolio",
      url: "https://github.com/Verzional/Portfolio",
    },
    {
      nameWithOwner: "Verzional/C-Think",
      url: "https://github.com/Verzional/C-Think",
    },
    {
      nameWithOwner: "IMT-SU-25-26/Internal-Scratch",
      url: "https://github.com/IMT-SU-25-26/Internal-Scratch",
    },
  ];

  it("excludes forks, archived, profile, dotfiles, self, existing, and case-insensitive ignored repos", () => {
    const ranked = filterDiscoveryCandidates(baseRepos, {
      existingFullNames: new Set(["verzional/c-think"]),
      ignoreRepos: new Set(["imt-su-25-26/internal-scratch"]),
      selfRepoFullName: "Verzional/Portfolio",
      owner: "Verzional",
    });

    assert.deepEqual(
      ranked.map((r) => r.fullName),
      ["Verzional/pinned-gem", "Verzional/released-homepage", "Verzional/bare-repo"],
    );
    assert.ok(ranked[0].signals.isPinned);
    assert.ok(ranked[1].signals.hasRelease);
    assert.ok(ranked[1].signals.hasHomepage);
    assert.ok(ranked[0].signals.score > ranked[2].signals.score);
    assert.ok(ranked[1].signals.score > ranked[2].signals.score);
  });

  it("breaks score ties by pushedAt descending", () => {
    const ranked = filterDiscoveryCandidates(
      [
        {
          nameWithOwner: "Verzional/older",
          url: "https://github.com/Verzional/older",
          description: "Same score",
          pushedAt: "2025-01-01T00:00:00Z",
        },
        {
          nameWithOwner: "Verzional/newer",
          url: "https://github.com/Verzional/newer",
          description: "Same score",
          pushedAt: "2026-10-01T00:00:00Z",
        },
      ],
      {
        existingFullNames: new Set(),
        ignoreRepos: new Set(),
        owner: "Verzional",
      },
    );

    assert.deepEqual(
      ranked.map((r) => r.fullName),
      ["Verzional/newer", "Verzional/older"],
    );
  });
});

describe("extractStackSignals", () => {
  it("extracts Next.js / TypeScript signals from package.json", () => {
    const signals = extractStackSignals({
      packageJson: JSON.stringify({
        dependencies: {
          next: "^16.2.9",
          react: "19.2.4",
          "@prisma/client": "^6.1.0",
          "next-auth": "^5.0.0-beta.25",
          "pusher-js": "^8.4.0",
          zod: "^3.23.8",
          gsap: "^3.12.5",
          ogl: "^1.0.11",
          cloudinary: "^2.5.0",
          "class-variance-authority": "^0.7.0",
          "@radix-ui/react-dialog": "^1.1.0",
        },
        devDependencies: {
          typescript: "^5.7.0",
          tailwindcss: "^4.0.0",
          prisma: "^6.1.0",
          "@soketi/soketi": "^1.6.1",
        },
      }),
    });

    for (const expected of [
      "Next.js 16",
      "React 19",
      "TypeScript 5",
      "Prisma 6",
      "Auth.js v5",
      "Tailwind CSS v4",
      "Soketi",
      "Pusher",
      "Zod v3",
      "GSAP",
      "OGL",
      "shadcn/ui",
      "Cloudinary",
    ]) {
      assert.ok(signals.includes(expected), `Expected signal "${expected}" in ${JSON.stringify(signals)}`);
    }
  });

  it("extracts Go signals excluding indirect modules", () => {
    const signals = extractStackSignals({
      goMod: `
module github.com/Verzional/agy-statusline

go 1.22.4

require (
\tgithub.com/charmbracelet/lipgloss v0.13.0
\tgolang.org/x/term v0.25.0 // indirect
)

require github.com/spf13/cobra v1.8.1
`,
    });

    assert.ok(signals.includes("Go 1.22.4"));
    assert.ok(signals.includes("charmbracelet/lipgloss 0.13.0"));
    assert.ok(signals.includes("spf13/cobra 1.8.1"));
    assert.ok(!signals.some((s) => s.includes("term")));
  });

  it("extracts Rust signals from Cargo.toml", () => {
    const signals = extractStackSignals({
      cargoToml: `
[package]
name = "demo"
edition = "2021"

[dependencies]
tokio = { version = "1.40.0", features = ["full"] }
serde = "1.0"

[dev-dependencies]
criterion = "0.5"
`,
    });

    assert.ok(signals.includes("Rust (edition 2021)"));
    assert.ok(signals.includes("tokio 1.40.0"));
    assert.ok(signals.includes("serde 1.0"));
    assert.ok(!signals.some((s) => s.includes("criterion")));
  });

  it("extracts SwiftPM signals from Package.swift", () => {
    const signals = extractStackSignals({
      packageSwift: `// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "CryptoNotch",
    platforms: [.macOS(.v14), .iOS(.v17)],
    dependencies: [
        .package(url: "https://github.com/sparkle-project/Sparkle.git", from: "2.6.0")
    ]
)`,
    });

    assert.ok(signals.includes("Swift Tools 6.0"));
    assert.ok(signals.includes("macOS 14+"));
    assert.ok(signals.includes("iOS 17+"));
    assert.ok(signals.includes("Sparkle"));
  });

  it("extracts Laravel signals from composer.json", () => {
    const signals = extractStackSignals({
      composerJson: JSON.stringify({
        require: {
          php: "^8.2",
          "ext-json": "*",
          "laravel/framework": "^12.0",
          "smalot/pdfparser": "^2.11",
          "google-gemini-php/client": "^1.0",
        },
      }),
    });

    assert.ok(signals.includes("PHP 8.2"));
    assert.ok(signals.includes("Laravel 12"));
    assert.ok(signals.includes("PDF Parser"));
    assert.ok(signals.includes("Google Gemini"));
    assert.ok(!signals.some((s) => s.includes("ext-json")));
  });

  it("extracts Prisma, Docker, Compose, Package.resolved, and expanded package.json signals", () => {
    const signals = extractStackSignals({
      packageJson: JSON.stringify({
        dependencies: {
          "@google/genai": "^0.7.0",
          alpinejs: "^3.14.0",
          pg: "^8.13.0",
          mysql2: "^3.11.0",
          "html5-qrcode": "^2.3.8",
        },
      }),
      prismaSchema: `
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
`,
      dockerfile: "FROM node:22-alpine\n",
      dockerCompose: `
services:
  cache:
    image: redis:7-alpine
  soketi:
    image: quay.io/soketi/soketi:latest
  judge0:
    image: judge0/judge0:1.13.1
  # mysql should be ignored in comment
`,
      packageResolved: JSON.stringify({
        version: 2,
        pins: [
          {
            identity: "sparkle",
            location: "https://github.com/sparkle-project/Sparkle.git",
            state: { version: "2.6.4" },
          },
          {
            identity: "alamofire",
            location: "https://github.com/Alamofire/Alamofire",
            state: { version: "5.9.1" },
          },
        ],
      }),
    });

    for (const expected of [
      "Google Gemini",
      "Alpine.js",
      "PostgreSQL",
      "MySQL",
      "QR Scanner",
      "Docker",
      "Redis",
      "Soketi",
      "Judge0",
      "Sparkle",
      "Alamofire",
    ]) {
      assert.ok(
        signals.includes(expected),
        `Expected signal "${expected}" in ${JSON.stringify(signals)}`,
      );
    }
  });

  it("extracts Python signals from pyproject.toml", () => {
    const signals = extractStackSignals({
      pyprojectToml: `
[project]
name = "svc"
requires-python = ">=3.12"
dependencies = [
  "fastapi>=0.115",
  "pydantic[email]>=2.9",
]
`,
    });

    assert.ok(signals.includes("Python 3.12"));
    assert.ok(signals.includes("fastapi"));
    assert.ok(signals.includes("pydantic"));
  });

  it("extracts Unity signals from ProjectVersion.txt and manifest.json", () => {
    const signals = extractStackSignals({
      unityProjectVersionTxt: "m_EditorVersion: 6000.0.23f1\n",
      unityManifestJson: JSON.stringify({
        dependencies: {
          "com.unity.render-pipelines.universal": "17.0.3",
          "com.unity.inputsystem": "1.11.2",
          "com.unity.test-framework": "1.4.5",
        },
      }),
    });

    assert.deepEqual(signals, [
      "Unity 6000.0.23f1",
      "URP",
      "Unity Input System",
      "Unity Test Framework",
    ]);
  });

  it("extracts Godot version and scripting language signals", () => {
    const gdSignals = extractStackSignals({
      projectGodot: `
config_version=5

[application]
config/features=PackedStringArray("4.3", "Forward Plus")
`,
    });
    assert.ok(gdSignals.includes("Godot (config v5)"));
    assert.ok(gdSignals.includes("Godot 4.3"));
    assert.ok(gdSignals.includes("GDScript"));

    const csSignals = extractStackSignals({
      projectGodot: `
config_version=5

[application]
config/features=PackedStringArray("4.3", "C#")
`,
    });
    assert.ok(csSignals.includes("C#"));
    assert.ok(!csSignals.includes("GDScript"));
  });
});

describe("summarizeReadme", () => {
  it("strips HTML comments, tags, shield/badge markdown, and excess whitespace", () => {
    const raw = `
<!-- secret internal comment -->
# My Project

[![Build](https://github.com/org/repo/actions/workflows/ci.yml/badge.svg)](https://github.com/org/repo/actions)
![License](https://img.shields.io/badge/license-MIT-blue.svg)

<p align="center"><b>Fast</b>   CLI    utility.</p>


Line two here.
`;
    const summary = summarizeReadme(raw);
    assert.ok(!summary.includes("secret internal comment"));
    assert.ok(!summary.includes("shields.io"));
    assert.ok(!summary.includes("badge.svg"));
    assert.ok(!summary.includes("<p"));
    assert.ok(summary.includes("# My Project"));
    assert.ok(summary.includes("Fast CLI utility."));
    assert.ok(summary.includes("Line two here."));
    assert.ok(!summary.includes("\n\n\n"));
  });

  it("truncates output strictly within maxChars", () => {
    const longText = Array.from({ length: 200 }, (_, i) => `word${i}`).join(" ");
    const summary = summarizeReadme(longText, 120);
    assert.ok(summary.length <= 120);
    assert.ok(summary.endsWith("…"));
  });
});

describe("extractSwiftImportSignals", () => {
  it("extracts Apple and third-party modules while ignoring comments and Foundation noise", () => {
    const signals = extractSwiftImportSignals([
      `
// import FakeCommentedModule
/*
import AnotherIgnoredModule
*/
import Foundation
import SwiftUI
@testable import RealityKit
import struct ARKit.ARAnchor
import Sparkle
`,
      `
public import SwiftData
import AVFoundation // trailing comment
import Combine
`,
    ]);

    assert.deepEqual(signals, [
      "SwiftUI",
      "RealityKit",
      "ARKit",
      "Sparkle",
      "SwiftData",
      "AVFoundation",
      "Combine",
    ]);
    assert.ok(!signals.includes("Foundation"));
    assert.ok(!signals.includes("FakeCommentedModule"));
    assert.ok(!signals.includes("AnotherIgnoredModule"));
  });

  it("keeps Foundation if no other module is imported", () => {
    assert.deepEqual(extractSwiftImportSignals(["import Foundation\n"]), [
      "Foundation",
    ]);
  });
});

describe("auditProjectEvidence", () => {
  it("returns HIGH when signals and README are present and all tags verify", () => {
    const longReadme =
      "A web app for running coding contests with sandboxed evaluation, Docker workers, and live leaderboards updated via WebSockets. ".repeat(
        2,
      );
    const result = auditProjectEvidence(
      ["Next.js 15 (App Router)", "TypeScript", "PostgreSQL", "NextAuth v4", "Docker"],
      {
        stackSignals: ["Next.js 15", "TypeScript 5", "PostgreSQL", "NextAuth", "Docker"],
        languages: ["TypeScript"],
        readmeSummary: longReadme,
        description: "Contest platform",
      },
    );

    assert.equal(result.evidenceLevel, "HIGH");
    assert.equal(result.unverifiedTags.length, 0);
    assert.equal(result.verifiedTags.length, 5);
    assert.equal(result.gaps.length, 0);
  });

  it("returns PARTIAL and flags unverified tags or conflicting major versions", () => {
    const longReadme =
      "An internal web portal with schedules, achievements, and role-based editing tools for student committees. ".repeat(
        2,
      );
    const result = auditProjectEvidence(
      ["Next.js 15 (App Router)", "MysteryLib"],
      {
        stackSignals: ["Next.js 16"],
        languages: ["TypeScript"],
        readmeSummary: longReadme,
        description: null,
      },
    );

    assert.equal(result.evidenceLevel, "PARTIAL");
    assert.deepEqual(result.unverifiedTags, ["Next.js 15 (App Router)", "MysteryLib"]);
    assert.ok(result.gaps.some((g) => g.includes("2 existing techStack tags unverified")));
  });

  it("returns LOW when unlinked without local scan or when both signals and README are missing", () => {
    const unlinked = auditProjectEvidence(["Unity 6", "C#"], {
      stackSignals: [],
      languages: [],
      readmeSummary: "",
      description: null,
      isUnlinked: true,
      hasLocalScan: false,
    });
    assert.equal(unlinked.evidenceLevel, "LOW");
    assert.ok(unlinked.gaps.some((g) => g.includes("no --local scan")));

    const emptyRemote = auditProjectEvidence(["Swift"], {
      stackSignals: [],
      languages: ["Swift"],
      readmeSummary: "Short",
      description: null,
    });
    assert.equal(emptyRemote.evidenceLevel, "LOW");
    assert.ok(emptyRemote.gaps.some((g) => g.includes("No manifest signals")));
    assert.ok(emptyRemote.gaps.some((g) => g.includes("README is missing")));
  });

  it("flags noise-policy tags and suppresses local-scan gaps when localRepoUnavailable is true", () => {
    const noisy = auditProjectEvidence(
      ["Swift 6", "SwiftUI", "ImageIO", "AVFoundation", "Unity Test Framework"],
      {
        stackSignals: ["SwiftUI", "Unity Test Framework"],
        languages: ["Swift"],
        readmeSummary: "A rich enough README description that explains what the app does and every single major feature for reviewers and engineers alike.",
        description: null,
      },
    );
    assert.deepEqual(noisy.noiseTags, [
      "ImageIO",
      "AVFoundation",
      "Unity Test Framework",
    ]);
    assert.ok(noisy.gaps.some((g) => g.includes("flagged by noise policy")));

    const unavailable = auditProjectEvidence(["Unity WebGL", "C#"], {
      stackSignals: [],
      languages: [],
      readmeSummary: "",
      description: null,
      isUnlinked: true,
      localRepoUnavailable: true,
    });
    assert.equal(unavailable.evidenceLevel, "LOW");
    assert.equal(unavailable.gaps.length, 0);
  });
});

describe("scanLocalProjectDir", () => {
  const tempRoot = mkdtempSync(path.join(tmpdir(), "portfolio-sync-test-"));

  after(() => {
    rmSync(tempRoot, { recursive: true, force: true });
  });

  it("scans nested manifests and Swift imports while ignoring lockfiles, .env, build dirs, and .pbxproj", () => {
    const iosDir = path.join(tempRoot, "App", "Sources");
    const prismaDir = path.join(tempRoot, "web", "prisma");
    const nodeModulesDir = path.join(tempRoot, "web", "node_modules", "fake");
    const xcodeProjDir = path.join(tempRoot, "App.xcodeproj");
    mkdirSync(iosDir, { recursive: true });
    mkdirSync(prismaDir, { recursive: true });
    mkdirSync(nodeModulesDir, { recursive: true });
    mkdirSync(xcodeProjDir, { recursive: true });

    writeFileSync(
      path.join(tempRoot, "README.md"),
      "# Sample Local App\n\nA local fixture project used to verify safe scanning of manifests and Swift imports with enough detail to exceed threshold.\n",
    );
    writeFileSync(
      path.join(tempRoot, "web", "package.json"),
      JSON.stringify({ dependencies: { next: "^16.0.0", "@google/genai": "^0.7.0" } }),
    );
    writeFileSync(
      path.join(prismaDir, "schema.prisma"),
      'datasource db {\n  provider = "postgresql"\n}\n',
    );
    writeFileSync(
      path.join(iosDir, "ContentView.swift"),
      "import Foundation\nimport SwiftUI\nimport RoomPlan\n",
    );

    // Ignored sensitive/lockfile/build files
    writeFileSync(path.join(tempRoot, ".env.local"), "SECRET=should-never-read\n");
    writeFileSync(path.join(tempRoot, "web", "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n");
    writeFileSync(
      path.join(xcodeProjDir, "project.pbxproj"),
      "// PBXProj should be skipped\n",
    );
    writeFileSync(
      path.join(nodeModulesDir, "package.json"),
      JSON.stringify({ dependencies: { express: "^5.0.0" } }),
    );

    const result = scanLocalProjectDir(tempRoot);
    assert.equal(result.localScanned, true);
    assert.equal(result.swiftFilesScanned, 1);
    assert.ok(result.stackSignals.includes("Next.js 16"));
    assert.ok(result.stackSignals.includes("Google Gemini"));
    assert.ok(result.stackSignals.includes("PostgreSQL"));
    assert.ok(result.stackSignals.includes("SwiftUI"));
    assert.ok(result.stackSignals.includes("RoomPlan"));
    assert.ok(!result.stackSignals.some((s) => s.includes("Express")));
    assert.ok(!result.manifestsFound.some((m) => m.includes("pnpm-lock")));
    assert.ok(!result.manifestsFound.some((m) => m.includes(".env")));
    assert.ok(!result.manifestsFound.some((m) => m.includes("pbxproj")));
    assert.ok(!result.manifestsFound.some((m) => m.includes("node_modules")));
    assert.ok(result.readmeSummary.includes("Sample Local App"));
  });

  it("detects source-level Gemini, WebSockets, Soketi, Laravel MySQL, Unity signals and ignores reference-project READMEs", () => {
    const fixtureRoot = mkdtempSync(path.join(tmpdir(), "portfolio-sync-source-"));
    try {
      const swiftDir = path.join(fixtureRoot, "Sources", "Services");
      const tsLibDir = path.join(fixtureRoot, "src", "lib");
      const laravelCfgDir = path.join(fixtureRoot, "config");
      const unityPkgDir = path.join(fixtureRoot, "Packages");
      const unityScriptsDir = path.join(fixtureRoot, "Assets", "Scripts");
      const refDocsDir = path.join(fixtureRoot, "Assets", "docs", "reference-project");

      mkdirSync(swiftDir, { recursive: true });
      mkdirSync(tsLibDir, { recursive: true });
      mkdirSync(laravelCfgDir, { recursive: true });
      mkdirSync(unityPkgDir, { recursive: true });
      mkdirSync(unityScriptsDir, { recursive: true });
      mkdirSync(refDocsDir, { recursive: true });

      writeFileSync(
        path.join(swiftDir, "AIService.swift"),
        'import Foundation\nlet url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"\nvar task: URLSessionWebSocketTask?\n',
      );
      writeFileSync(
        path.join(tsLibDir, "pusher.ts"),
        "export const host = process.env.NEXT_PUBLIC_SOKETI_HOST;\n",
      );
      writeFileSync(
        path.join(laravelCfgDir, "database.php"),
        "<?php return ['connections' => ['mysql' => ['driver' => 'mysql']]];\n",
      );
      writeFileSync(
        path.join(unityPkgDir, "manifest.json"),
        JSON.stringify({
          dependencies: {
            "com.unity.timeline": "1.8.6",
            "com.unity.inputsystem": "1.11.2",
          },
        }),
      );
      writeFileSync(
        path.join(unityScriptsDir, "GameLoop.cs"),
        "// 3-axis isometric board\nHapticFeedbackManager.Instance?.PlayLight();\n",
      );
      writeFileSync(
        path.join(refDocsDir, "README.md"),
        "# Reference Project — Should Be Ignored\n\nThis doc is from another project and must never pollute readmeSummary.\n",
      );

      const scan = scanLocalProjectDir(fixtureRoot);
      assert.ok(scan.stackSignals.includes("Google Gemini"));
      assert.ok(scan.stackSignals.includes("WebSockets"));
      assert.ok(scan.stackSignals.includes("Soketi"));
      assert.ok(scan.stackSignals.includes("MySQL"));
      assert.ok(scan.stackSignals.includes("Core Haptics"));
      assert.ok(scan.stackSignals.includes("Isometric Grid Engine"));
      assert.ok(scan.stackSignals.includes("Unity Input System"));
      assert.ok(!scan.stackSignals.includes("Timeline"));
      assert.equal(scan.readmeSummary, "");
      assert.ok(!scan.manifestsFound.some((m) => m.includes("reference-project")));
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });
});
