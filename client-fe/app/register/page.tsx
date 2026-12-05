import type { Metadata } from "next";
import { AuthCard } from "@/features/auth/components/auth-card";
import { RegisterForm } from "@/features/auth/components/register-form";

export const metadata: Metadata = {
  title: "Register",
};

export default function RegisterPage() {
  return (
    <AuthCard
      title="Create a student account"
      description="Registration is student-only. Roles are assigned by NestJS—never by the browser."
    >
      <RegisterForm />
    </AuthCard>
  );
}
