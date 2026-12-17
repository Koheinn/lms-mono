/**
 * Mock data for Phase 3 marketing/learner UI.
 * Replace with NestJS API responses in a later phase.
 */

export type Category = {
  id: string;
  name: string;
  description: string;
  courseCount: number;
  icon: "code" | "palette" | "briefcase" | "flask" | "users" | "lineChart";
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
