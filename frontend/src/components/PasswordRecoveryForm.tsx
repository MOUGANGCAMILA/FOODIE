"use client";

import {
  Button,
  Card,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Title2,
} from "@fluentui/react-components";
import { useTranslations } from "next-intl";
import { Link as NextLink } from "@/i18n/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/api";
import type { Role } from "@/api/types";
import { CustomerShell } from "@/components/CustomerShell";
import { ManagerAuthShell } from "@/components/ManagerAuthShell";

interface PasswordRecoveryFormProps {
  role: Role;
  mode: "request" | "reset";
  initialEmail?: string;
  token?: string;
}

export function PasswordRecoveryForm({
  role,
  mode,
  initialEmail = "",
  token = "",
}: PasswordRecoveryFormProps) {
  const t = useTranslations("Recovery");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState<"success" | "error" | "short" | "mismatch" | null>(null);
  const [busy, setBusy] = useState(false);
  const isReset = mode === "reset";
  const signInHref = role === "manager" ? "/manager/login" : "/account";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    if (isReset) {
      if (!token || !email) {
        setMessage("error");
        return;
      }
      if (password.length < 12) {
        setMessage("short");
        return;
      }
      if (password !== confirmation) {
        setMessage("mismatch");
        return;
      }
    }

    setBusy(true);
    try {
      if (isReset) {
        await api.resetPassword(role, {
          email,
          token,
          password,
          passwordConfirmation: confirmation,
        });
      } else {
        await api.requestPasswordReset(role, email);
      }
      setMessage("success");
    } catch {
      setMessage("error");
    } finally {
      setBusy(false);
    }
  }

  const content = (
    <div className="auth-frame">
      <Card className="form-card">
        <span className="eyebrow">{role === "manager" ? t("managerEyebrow") : t("customerEyebrow")}</span>
        <Title2>{isReset ? t("resetTitle") : t("requestTitle")}</Title2>
        <p className="subtle-copy">{isReset ? t("resetDescription") : t("requestDescription")}</p>
        {message && (
          <MessageBar intent={message === "success" ? "success" : "error"}>
            <MessageBarBody>
              {message === "success"
                ? isReset ? t("success") : t("sent")
                : message === "short"
                  ? t("passwordShort")
                  : message === "mismatch"
                    ? t("passwordMismatch")
                    : isReset ? t("resetError") : t("requestError")}
            </MessageBarBody>
          </MessageBar>
        )}
        {!(message === "success" && isReset) && (
          <form className="form-stack" onSubmit={(event) => void submit(event)}>
            <Field label={t("email")} required>
              <Input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(_event, data) => setEmail(data.value)}
                required
              />
            </Field>
            {isReset && (
              <>
                <Field label={t("newPassword")} required>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    value={password}
                    onChange={(_event, data) => setPassword(data.value)}
                    required
                  />
                </Field>
                <Field label={t("confirmPassword")} required>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    value={confirmation}
                    onChange={(_event, data) => setConfirmation(data.value)}
                    required
                  />
                </Field>
              </>
            )}
            <Button appearance="primary" type="submit" disabled={busy}>
              {busy
                ? isReset ? t("submitting") : t("sending")
                : isReset ? t("submit") : t("sendLink")}
            </Button>
          </form>
        )}
        <p className="login-backlink">
          <NextLink href={signInHref}>
            {role === "manager" ? t("backToManager") : t("backToCustomer")}
          </NextLink>
        </p>
      </Card>
    </div>
  );

  return role === "manager"
    ? <ManagerAuthShell>{content}</ManagerAuthShell>
    : <CustomerShell>{content}</CustomerShell>;
}
