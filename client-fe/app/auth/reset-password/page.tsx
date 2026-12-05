import { redirect } from "next/navigation";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LegacyResetPasswordRedirect({ searchParams }: Props) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : undefined;
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  redirect(`/reset-password${query}`);
}
