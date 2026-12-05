import type { Metadata } from "next";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot password",
};

export default function AdminForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot password"
      description="Reset is available for provisioned admin accounts with a password."
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
