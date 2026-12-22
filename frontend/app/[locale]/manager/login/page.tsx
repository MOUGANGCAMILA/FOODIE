"use client";

import {
  Body1,
  Button,
  Card,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
} from "@fluentui/react-components";
import { KeyRegular, ShieldLockRegular } from "@fluentui/react-icons";
import { Link as NextLink, useRouter } from "@/i18n/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/context/AppContext";
import { ManagerAuthShell } from "@/components/ManagerAuthShell";

export default function ManagerLoginPage() {
  const t = useTranslations("ManagerLogin");
  const { manager, signInManager, ready } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signInManager(email, password);
      router.push("/manager");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("error"));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (ready && manager) router.replace("/manager");
  }, [manager, ready, router]);

  return (
    <ManagerAuthShell>
          <Card className="form-card">
            <div className="inline-actions"><ShieldLockRegular /><span className="eyebrow">{t("eyebrow")}</span></div>
            <h1>{t("title")}</h1>
            <Body1 className="subtle-copy">{t("description")}</Body1>
            {error && <MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
            <form className="form-stack" onSubmit={(event) => void submit(event)}>
              <Field label={t("email")} required>
                <Input type="email" autoComplete="username" value={email} onChange={(_e, data) => setEmail(data.value)} required />
              </Field>
              <Field label={t("password")} required>
                <Input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(_e, data) => setPassword(data.value)}
                  required
                />
              </Field>
              <div className="warning-note">{t("warning")}</div>
              <Button type="submit" appearance="primary" icon={<KeyRegular />} disabled={busy}>
                {busy ? t("signingIn") : t("signIn")}
              </Button>
            </form>
            <div className="form-actions">
              <NextLink href="/manager/forgot-password">{t("forgotPassword")}</NextLink>
            </div>
            <p className="login-backlink">{t("noAccess")}</p>
          </Card>
    </ManagerAuthShell>
  );
}
