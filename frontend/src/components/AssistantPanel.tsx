"use client";

import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Text,
  Toolbar,
} from "@fluentui/react-components";
import {
  ChatRegular,
  SendRegular,
  SparkleRegular,
} from "@fluentui/react-icons";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/api";
import type { AssistantResponse } from "@/api/types";

type AssistantRole = "customer" | "manager";
interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
}

export function AssistantPanel({ role }: { role: AssistantRole }) {
  const t = useTranslations("Assistant");
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const isManager = role === "manager";
  const title = isManager ? t("managerTitle") : t("customerTitle");

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    if (!text || busy || !configured) return;
    setMessages((items) => [...items, { id: Date.now(), role: "user", text }]);
    setMessage("");
    setBusy(true);
    setNotice(null);
    try {
      const response: AssistantResponse = isManager
        ? await api.sendManagerAssistantMessage({ message: text })
        : await api.sendCustomerAssistantMessage({ message: text });
      if (!response.enabled) {
        setConfigured(false);
        setNotice(response.answer);
      } else {
        setMessages((items) => [
          ...items,
          { id: Date.now() + 1, role: "assistant", text: response.answer },
        ]);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className={`assistant ${open ? "assistant--open" : ""}`} aria-label={title}>
      {open && (
        <Card className="assistant-card" appearance="filled-alternative">
          <Toolbar className="assistant-toolbar">
            <span className="assistant-avatar"><SparkleRegular /></span>
            <span className="assistant-heading">
              <Text weight="semibold">{title}</Text>
              <Text size={200}>{isManager ? t("managerContext") : t("customerContext")}</Text>
            </span>
            <Badge appearance="tint" color={configured ? "success" : "warning"}>
              {configured ? t("connected") : t("notConfigured")}
            </Badge>
          </Toolbar>
          <div className="assistant-messages" aria-live="polite">
            {!configured && (
              <Text className="assistant-notice">
                {isManager
                  ? t("managerDisabled")
                  : t("customerDisabled")}
              </Text>
            )}
            {messages.map((item) => (
              <p className={`assistant-message assistant-message--${item.role}`} key={item.id}>
                {item.text}
              </p>
            ))}
            {busy && <Text>{t("checking")}</Text>}
            {notice && configured && <Text className="assistant-notice">{notice}</Text>}
          </div>
          <form className="assistant-form" onSubmit={(event) => void send(event)}>
            <Field label={t("askLabel", { title })}>
              <Input
                value={message}
                onChange={(_event, data) => setMessage(data.value)}
                placeholder={isManager ? t("askManager") : t("askCustomer")}
                disabled={!configured || busy}
                contentAfter={
                  <Button
                    type="submit"
                    appearance="primary"
                    icon={<SendRegular />}
                    aria-label={t("send")}
                    disabled={!configured || busy || !message.trim()}
                  />
                }
              />
            </Field>
          </form>
          <Text size={100} className="assistant-footnote">
            {isManager
              ? t("managerNote")
              : t("customerNote")}
          </Text>
        </Card>
      )}
      <Button
        className="assistant-trigger"
        appearance="primary"
        icon={<ChatRegular />}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        {open ? t("close") : isManager ? t("askManagerButton") : t("askCustomerButton")}
      </Button>
    </aside>
  );
}
