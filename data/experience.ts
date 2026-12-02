import { Layers, Code, GraduationCap, type LucideIcon } from "lucide-react";

export type ExperienceCategory = "ENG" | "ACAD";
export type ExperienceStatus = "ACTIVE" | "CLEARED";

export interface StartDate {
  year: number;
  month: number;
}

export interface ExperienceData {
  id: string;
  romanNumeral: string;
  arcana?: string;
  categories: ExperienceCategory[];
  role: string;
  shortRole?: string;
  company: string;
  shortCompany?: string;
  duration: string;
  durationMonths: string;
  startDate?: StartDate;
  status: ExperienceStatus;
  highlights: string[];
  skills: string[];
}

export interface ExperienceCategoryItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

export const experienceCategories: ExperienceCategoryItem[] = [
  { id: "ALL", label: "ALL", icon: Layers },
  { id: "ENG", label: "ENGINEERING", icon: Code },
  { id: "ACAD", label: "ACADEMIC", icon: GraduationCap },
];

/**
 * Formats inclusive duration for active roles from a reference calendar month,
 * falling back to the static duration string for cleared roles or SSR hydration.
 */
export function formatExperienceDuration(
  experience: ExperienceData,
  referenceYearMonth?: StartDate | null,
): string {
  if (
    experience.status !== "ACTIVE" ||
    !experience.startDate ||
    !referenceYearMonth
  ) {
    return experience.durationMonths;
  }

  const totalMonths = Math.max(
    1,
    (referenceYearMonth.year - experience.startDate.year) * 12 +
      (referenceYearMonth.month - experience.startDate.month) +
      1,
  );

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const parts: string[] = [];

  if (years > 0) {
    parts.push(`${years} ${years === 1 ? "yr" : "yrs"}`);
  }
  if (months > 0) {
    parts.push(`${months} ${months === 1 ? "mo" : "mos"}`);
  }

  return parts.join(" ");
}

export const experienceData: ExperienceData[] = [
  {
    id: "1",
    romanNumeral: "I",
    arcana: "I",
    categories: ["ENG"],
    role: "iOS Engineer",
    shortRole: "iOS Engineer",
    company: "Apple Developer Academy @ UC",
    shortCompany: "ADA @ UC",
    duration: "Mar 2026 - Present",
    durationMonths: "10 mos",
    startDate: { year: 2026, month: 3 },
    status: "ACTIVE",
    highlights: [
      "Engineered application logic, state management, and SwiftData persistence across 4 native releases.",
      "Built GameKit peer-to-peer multiplayer syncing player state and physics across up to 8 devices.",
      "Shipped TestFlight production builds across 5-member agile squads and solo sprints.",
    ],
    skills: [
      "Swift",
      "SwiftUI",
      "SwiftData",
      "RealityKit",
      "GameKit",
      "TestFlight",
    ],
  },
  {
    id: "2",
    romanNumeral: "II",
    arcana: "V",
    categories: ["ACAD"],
    role: "Computer Science Teaching Assistant",
    shortRole: "CS Teaching TA",
    company: "Ciputra University Surabaya",
    shortCompany: "UC Surabaya",
    duration: "Feb 2025 - Present",
    durationMonths: "1 yr 11 mos",
    startDate: { year: 2025, month: 2 },
    status: "ACTIVE",
    highlights: [
      "Instructed 200+ students across 6 terms in Database Systems, Web Dev, SE, and Kotlin.",
      "Mentored cohorts in relational schema design, 3NF normalization, and PostgreSQL query tuning.",
      "Reviewed weekly labs and semester projects across Java (OOP), Laravel (MVC), and Kotlin.",
    ],
    skills: [
      "PostgreSQL",
      "Kotlin",
      "Java (OOP)",
      "Laravel (MVC)",
      "Database Systems",
      "Software Engineering",
    ],
  },
  {
    id: "3",
    romanNumeral: "III",
    arcana: "IV",
    categories: ["ENG"],
    role: "Lead Full-Stack Engineer",
    shortRole: "Full-Stack Lead",
    company: "Informatics Student Union, Ciputra University",
    shortCompany: "IMT SU @ UC",
    duration: "Aug 2024 - Jun 2026",
    durationMonths: "1 yr 11 mos",
    status: "CLEARED",
    highlights: [
      "Migrated 13th NPLC from Laravel to Next.js/TypeScript with Judge0 & WebSockets (833 submissions).",
      "Directed standards and led 5 developers across Student Union web platforms and 12th NPLC (30+ teams).",
      "Automated GitHub Actions CI/CD pipelines running Prisma migrations, Next.js builds, and PM2 reloads.",
    ],
    skills: [
      "Next.js",
      "TypeScript",
      "PostgreSQL",
      "Judge0",
      "WebSockets",
      "GitHub Actions",
    ],
  },
  {
    id: "4",
    romanNumeral: "IV",
    arcana: "II",
    categories: ["ACAD"],
    role: "B.Sc. in Informatics (GPA: 3.87 / 4.00)",
    shortRole: "Informatics",
    company: "Ciputra University Surabaya",
    shortCompany: "UC Surabaya",
    duration: "Aug 2023 - Expected Jun 2027",
    durationMonths: "3 yrs 5 mos",
    startDate: { year: 2023, month: 8 },
    status: "ACTIVE",
    highlights: [
      "Thesis: Benchmarked Temporal vs. Kafka Saga patterns on Go/Knative serverless across multi-trial load & rollback suites.",
      "Coursework in Database Systems, Web Dev, Software Engineering & Testing, Cloud Computing, OOP, and DSA.",
      "Promoted from Technology Division Member to Coordinator (2024–2026), leading platform engineering teams.",
    ],
    skills: [
      "Database Systems",
      "Software Engineering",
      "Cloud Computing",
      "Web Development",
      "Data Structures & Algorithms",
      "Technical Leadership",
    ],
  },
];
