import { CategoriesSection } from "@/components/home/categories-section";
import { FeaturedCourses } from "@/components/home/featured-courses";
import { FeaturedInstructors } from "@/components/home/featured-instructors";
import { HeroSection } from "@/components/home/hero-section";
import { HowItWorks } from "@/components/home/how-it-works";
import { InstructorCta } from "@/components/home/instructor-cta";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <CategoriesSection />
      <FeaturedCourses />
      <FeaturedInstructors />
      <HowItWorks />
      <InstructorCta />
    </>
  );
}
