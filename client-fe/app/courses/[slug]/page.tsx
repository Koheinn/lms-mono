import type { Metadata } from "next";
import { CourseDetail } from "@/features/catalog/course-detail";

export const metadata: Metadata = {
  title: "Course",
};

export default function CourseDetailPage() {
  return <CourseDetail />;
}
