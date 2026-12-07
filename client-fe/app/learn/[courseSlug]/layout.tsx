import { RequireAuth } from "@/features/auth/require-auth";
import { LearnProvider } from "@/features/learning/learn-provider";

export default function LearnLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <LearnProvider>{children}</LearnProvider>
    </RequireAuth>
  );
}
