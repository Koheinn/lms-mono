/**
 * Mock data for Phase 3 UI only.
 * Replace with NestJS API responses in a later phase.
 */

export type UserRole = "admin" | "instructor" | "student";
export type UserStatus = "active" | "disabled" | "pending";
export type CourseStatus = "draft" | "published" | "archived";
export type ApplicationStatus = "pending" | "approved" | "rejected";

export type AdminUser = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
};

export type AdminCourse = {
  id: string;
  title: string;
  instructor: string;
  category: string;
  enrollments: number;
  status: CourseStatus;
  updatedAt: string;
};

export type InstructorApplication = {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  qualifications: string;
  experience: string;
  motivation: string;
  status: ApplicationStatus;
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
};

export type ActivityItem = {
  id: string;
  type: "enrollment" | "course" | "application" | "user";
  message: string;
  timestamp: string;
};

export type EnrollmentPoint = {
  month: string;
  enrollments: number;
};

export const dashboardStats = {
  totalStudents: 1284,
  totalInstructors: 46,
  publishedCourses: 89,
  pendingApplications: 7,
};

export const enrollmentTrend: EnrollmentPoint[] = [
  { month: "Jul", enrollments: 120 },
  { month: "Aug", enrollments: 148 },
  { month: "Sep", enrollments: 176 },
  { month: "Oct", enrollments: 210 },
  { month: "Nov", enrollments: 198 },
  { month: "Dec", enrollments: 236 },
];

export const recentActivity: ActivityItem[] = [
  {
    id: "a1",
    type: "application",
    message: "Maya Chen submitted an instructor application",
    timestamp: "2026-12-05T08:12:00Z",
  },
  {
    id: "a2",
    type: "course",
    message: "“Product Design Systems” was published",
    timestamp: "2026-12-05T06:40:00Z",
  },
  {
    id: "a3",
    type: "enrollment",
    message: "42 new enrollments in “TypeScript for Teams”",
    timestamp: "2026-12-04T21:15:00Z",
  },
  {
    id: "a4",
    type: "user",
    message: "12 new student accounts registered",
    timestamp: "2026-12-04T18:02:00Z",
  },
  {
    id: "a5",
    type: "application",
    message: "Jonas Berg’s instructor application was approved",
    timestamp: "2026-12-04T14:28:00Z",
  },
];

export const recentCourses: AdminCourse[] = [
  {
    id: "c1",
    title: "Product Design Systems",
    instructor: "Ava Morales",
    category: "Design",
    enrollments: 312,
    status: "published",
    updatedAt: "2026-12-05",
  },
  {
    id: "c2",
    title: "TypeScript for Teams",
    instructor: "Noah Patel",
    category: "Engineering",
    enrollments: 487,
    status: "published",
    updatedAt: "2026-12-04",
  },
  {
    id: "c3",
    title: "Facilitating Online Cohorts",
    instructor: "Elena Rossi",
    category: "Teaching",
    enrollments: 98,
    status: "draft",
    updatedAt: "2026-12-03",
  },
];

export const mockUsers: AdminUser[] = [
  {
    id: "u1",
    fullName: "Sofia Nguyen",
    email: "sofia.nguyen@example.com",
    role: "student",
    status: "active",
    createdAt: "2026-11-02",
  },
  {
    id: "u2",
    fullName: "Ava Morales",
    email: "ava.morales@example.com",
    role: "instructor",
    status: "active",
    createdAt: "2026-08-14",
  },
  {
    id: "u3",
    fullName: "Jordan Lee",
    email: "jordan.lee@example.com",
    role: "admin",
    status: "active",
    createdAt: "2026-01-10",
  },
  {
    id: "u4",
    fullName: "Maya Chen",
    email: "maya.chen@example.com",
    role: "student",
    status: "active",
    createdAt: "2026-12-01",
  },
  {
    id: "u5",
    fullName: "Noah Patel",
    email: "noah.patel@example.com",
    role: "instructor",
    status: "active",
    createdAt: "2026-07-22",
  },
  {
    id: "u6",
    fullName: "Chris Dalton",
    email: "chris.dalton@example.com",
    role: "student",
    status: "disabled",
    createdAt: "2026-09-18",
  },
  {
    id: "u7",
    fullName: "Priya Shah",
    email: "priya.shah@example.com",
    role: "student",
    status: "pending",
    createdAt: "2026-12-04",
  },
  {
    id: "u8",
    fullName: "Elena Rossi",
    email: "elena.rossi@example.com",
    role: "instructor",
    status: "active",
    createdAt: "2026-05-03",
  },
];

export const mockCourses: AdminCourse[] = [
  ...recentCourses,
  {
    id: "c4",
    title: "Data Literacy Essentials",
    instructor: "Noah Patel",
    category: "Analytics",
    enrollments: 221,
    status: "published",
    updatedAt: "2026-11-28",
  },
  {
    id: "c5",
    title: "Inclusive Learning Design",
    instructor: "Elena Rossi",
    category: "Teaching",
    enrollments: 0,
    status: "archived",
    updatedAt: "2026-10-12",
  },
  {
    id: "c6",
    title: "Frontend Accessibility",
    instructor: "Ava Morales",
    category: "Engineering",
    enrollments: 164,
    status: "published",
    updatedAt: "2026-11-20",
  },
];

export const mockApplications: InstructorApplication[] = [
  {
    id: "app1",
    userId: "u4",
    fullName: "Maya Chen",
    email: "maya.chen@example.com",
    qualifications: "M.Ed. Instructional Design; Google Certified Educator",
    experience: "6 years facilitating blended learning programs for adult learners.",
    motivation:
      "I want to publish practical cohort-based courses on feedback and assessment design.",
    status: "pending",
    submittedAt: "2026-12-05T08:12:00Z",
  },
  {
    id: "app2",
    userId: "u9",
    fullName: "Luis Romero",
    email: "luis.romero@example.com",
    qualifications: "B.S. Computer Science; AWS Solutions Architect",
    experience: "8 years building cloud training curricula for enterprise teams.",
    motivation: "Share cloud architecture patterns with working software engineers.",
    status: "pending",
    submittedAt: "2026-12-03T16:40:00Z",
  },
  {
    id: "app3",
    userId: "u10",
    fullName: "Hana Kim",
    email: "hana.kim@example.com",
    qualifications: "PhD Cognitive Psychology",
    experience: "Researcher and workshop lead on attention and learning science.",
    motivation: "Translate research into practical study-skill courses for students.",
    status: "pending",
    submittedAt: "2026-12-02T11:05:00Z",
  },
  {
    id: "app4",
    userId: "u11",
    fullName: "Jonas Berg",
    email: "jonas.berg@example.com",
    qualifications: "Certified Scrum Trainer",
    experience: "10 years coaching product teams across Europe.",
    motivation: "Offer agile leadership courses with live coaching clinics.",
    status: "approved",
    submittedAt: "2026-11-20T09:00:00Z",
    reviewedBy: "Jordan Lee",
    reviewedAt: "2026-12-04T14:28:00Z",
    reviewNotes: "Strong facilitation background and clear course plan.",
  },
  {
    id: "app5",
    userId: "u12",
    fullName: "Amelia Brooks",
    email: "amelia.brooks@example.com",
    qualifications: "Self-taught marketer",
    experience: "2 months creating social media clips.",
    motivation: "Want to teach growth hacking.",
    status: "rejected",
    submittedAt: "2026-11-10T13:22:00Z",
    reviewedBy: "Jordan Lee",
    reviewedAt: "2026-11-12T10:15:00Z",
    reviewNotes: "Insufficient teaching experience for the requested topic.",
  },
];

export function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}
