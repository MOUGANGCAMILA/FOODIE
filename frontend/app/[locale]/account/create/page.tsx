"use client";

import {
  Body1,
  Button,
  Card,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Title2,
} from "@fluentui/react-components";
import { PersonAddRegular } from "@fluentui/react-icons";
import { Link as NextLink, useRouter } from "@/i18n/navigation";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { CustomerShell } from "@/components/CustomerShell";
import { useAuth } from "@/context/AppContext";

export default function CreateAccountPage() {
  const t = useTranslations("Signup");
  const { createCustomer } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password.length < 12) {
      setError(t("passwordShort"));
      return;
    }
    setBusy(true);
    try {
      await createCustomer(name, email, phone, password);
      router.push("/account");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <CustomerShell>
      <div className="auth-frame">
        <Card className="form-card">
          <span className="eyebrow">{t("eyebrow")}</span>
          <Title2>{t("title")}</Title2>
          <Body1 className="subtle-copy">{t("description")}</Body1>
          {error && <MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
          <form className="form-stack" onSubmit={(event) => void submit(event)}>
            <Field label={t("name")} required>
              <Input autoComplete="name" value={name} onChange={(_e, data) => setName(data.value)} required />
            </Field>
            <Field label={t("email")} required>
              <Input type="email" autoComplete="email" value={email} onChange={(_e, data) => setEmail(data.value)} required />
            </Field>
            <Field label={t("phone")} required>
              <Input type="tel" autoComplete="tel" value={phone} onChange={(_e, data) => setPhone(data.value)} required />
            </Field>
            <Field
              label={t("password")}
              required
              validationState={password.length > 0 && password.length < 12 ? "warning" : "none"}
              validationMessage={password.length > 0 && password.length < 12 ? t("passwordShort") : undefined}
            >
              <Input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(_e, data) => setPassword(data.value)}
                required
                minLength={12}
              />
            </Field>
            <div className="warning-note">{t("passwordHint")}</div>
            <Button type="submit" appearance="primary" icon={<PersonAddRegular />} disabled={busy}>
              {busy ? t("creating") : t("create")}
            </Button>
          </form>
          <p className="login-backlink">{t("alreadyMember")} <NextLink href="/account">{t("signIn")}</NextLink></p>
        </Card>
      </div>
    </CustomerShell>
  );
}
