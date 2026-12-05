/**
 * Mock data for Phase 3 marketing/learner UI.
 * Replace with NestJS API responses in a later phase.
 */

export type Difficulty = "Beginner" | "Intermediate" | "Advanced";

export type Category = {
  id: string;
  name: string;
  description: string;
  courseCount: number;
  icon: "code" | "palette" | "briefcase" | "flask" | "users" | "lineChart";
};

export type Course = {
  id: string;
  title: string;
  instructor: string;
  category: string;
  difficulty: Difficulty;
  durationHours: number;
  rating: number;
  priceLabel: string;
  accent: string;
};

export type Instructor = {
  id: string;
  name: string;
  expertise: string;
  bio: string;
  courseCount: number;
  initials: string;
};

export const categories: Category[] = [
  {
    id: "cat-eng",
    name: "Engineering",
    description: "Practical software skills for modern product teams.",
    courseCount: 28,
    icon: "code",
  },
  {
    id: "cat-design",
    name: "Design",
    description: "Systems thinking, UX craft, and visual communication.",
    courseCount: 17,
    icon: "palette",
  },
  {
    id: "cat-business",
    name: "Business",
    description: "Leadership, operations, and career growth pathways.",
    courseCount: 14,
    icon: "briefcase",
  },
  {
    id: "cat-science",
    name: "Learning science",
    description: "Evidence-based study strategies and facilitation.",
    courseCount: 9,
    icon: "flask",
  },
  {
    id: "cat-collab",
    name: "Collaboration",
    description: "Cohort facilitation and remote teamwork skills.",
    courseCount: 11,
    icon: "users",
  },
  {
    id: "cat-data",
    name: "Analytics",
    description: "Data literacy for decision makers and builders.",
    courseCount: 12,
    icon: "lineChart",
  },
];

export const featuredCourses: Course[] = [
  {
    id: "course-1",
    title: "TypeScript for Teams",
    instructor: "Noah Patel",
    category: "Engineering",
    difficulty: "Intermediate",
    durationHours: 12,
    rating: 4.9,
    priceLabel: "Included",
    accent: "from-indigo-500/90 to-indigo-700",
  },
  {
    id: "course-2",
    title: "Product Design Systems",
    instructor: "Ava Morales",
    category: "Design",
    difficulty: "Advanced",
    durationHours: 16,
    rating: 4.8,
    priceLabel: "$89",
    accent: "from-sky-500/90 to-indigo-700",
  },
  {
    id: "course-3",
    title: "Facilitating Online Cohorts",
    instructor: "Elena Rossi",
    category: "Teaching",
    difficulty: "Beginner",
    durationHours: 8,
    rating: 4.7,
    priceLabel: "Included",
    accent: "from-violet-500/90 to-indigo-800",
  },
  {
    id: "course-4",
    title: "Data Literacy Essentials",
    instructor: "Noah Patel",
    category: "Analytics",
    difficulty: "Beginner",
    durationHours: 10,
    rating: 4.6,
    priceLabel: "$49",
    accent: "from-cyan-500/80 to-indigo-700",
  },
];

export const featuredInstructors: Instructor[] = [
  {
    id: "ins-1",
    name: "Ava Morales",
    expertise: "Design systems & UX research",
    bio: "Builds accessible product systems and teaches critique rituals for design teams.",
    courseCount: 6,
    initials: "AM",
  },
  {
    id: "ins-2",
    name: "Noah Patel",
    expertise: "TypeScript & platform engineering",
    bio: "Helps engineering orgs ship safer TypeScript foundations without slowing delivery.",
    courseCount: 8,
    initials: "NP",
  },
  {
    id: "ins-3",
    name: "Elena Rossi",
    expertise: "Cohort facilitation",
    bio: "Specializes in online learning communities with high completion and belonging.",
    courseCount: 4,
    initials: "ER",
  },
];

export const learningSteps = [
  {
    step: "01",
    title: "Create a student account",
    description:
      "Public registration is for students only—email/password or social sign-in.",
  },
  {
    step: "02",
    title: "Explore and enroll",
    description:
      "Browse categories, compare courses, and enroll in learning paths that fit your goals.",
  },
  {
    step: "03",
    title: "Learn with structure",
    description:
      "Move through lessons, track progress, and build habits with a clear weekly cadence.",
  },
  {
    step: "04",
    title: "Grow into teaching",
    description:
      "Ready to instruct? Apply from your student account. Admins review every application.",
  },
] as const;
