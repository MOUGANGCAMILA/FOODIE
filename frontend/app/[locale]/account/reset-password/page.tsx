import { PasswordRecoveryForm } from "@/components/PasswordRecoveryForm";

interface ResetPasswordPageProps {
  searchParams: Promise<{ email?: string | string[]; token?: string | string[] }>;
}

export default async function CustomerResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;

  return (
    <PasswordRecoveryForm
      role="customer"
      mode="reset"
      initialEmail={Array.isArray(params.email) ? params.email[0] : params.email}
      token={Array.isArray(params.token) ? params.token[0] : params.token}
    />
  );
}
