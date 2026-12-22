"use client";

import {
  Body1,
  Button,
  Caption1,
  Divider,
  Subtitle1,
  Toolbar,
} from "@fluentui/react-components";
import {
  CartRegular,
  HomeRegular,
  PersonRegular,
  ReceiptRegular,
} from "@fluentui/react-icons";
import { Link as NextLink } from "@/i18n/navigation";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useBasket } from "@/context/AppContext";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AssistantPanel } from "@/components/AssistantPanel";

function CustomerHeader() {
  const { count } = useBasket();
  const t = useTranslations("Navigation");
  return (
    <header className="site-header">
      <Toolbar className="site-toolbar">
        <NextLink className="brand-link" href="/" aria-label="FOODIE home">
          <img src="/foodie-logo.svg" alt="" className="brand-logo" />
          <span>
            <Subtitle1>FOODIE</Subtitle1>
            <Caption1>{t("tagline")}</Caption1>
          </span>
        </NextLink>
        <nav className="customer-nav" aria-label="Customer navigation">
          <NextLink href="/">
            <Button appearance="subtle" icon={<HomeRegular />}>{t("menu")}</Button>
          </NextLink>
          <NextLink href="/account">
            <Button appearance="subtle" icon={<PersonRegular />}>{t("account")}</Button>
          </NextLink>
          <NextLink href="/account">
            <Button appearance="subtle" icon={<ReceiptRegular />}>{t("orders")}</Button>
          </NextLink>
          <NextLink href="/checkout">
            <Button appearance="primary" icon={<CartRegular />}>
              {t("basket")}{count > 0 ? ` · ${count}` : ""}
            </Button>
          </NextLink>
          <ThemeToggle />
          <LanguageSwitcher />
        </nav>
      </Toolbar>
    </header>
  );
}

export function CustomerShell({ children }: { children: ReactNode }) {
  const t = useTranslations("Navigation");

  return (
    <div className="customer-shell">
      <CustomerHeader />
      <main className="customer-main">{children}</main>
      <footer className="customer-footer">
        <Divider />
        <div className="footer-line">
          <Caption1>{t("footerTitle")}</Caption1>
          <Body1>{t("footerCopy")}</Body1>
        </div>
      </footer>
      <AssistantPanel role="customer" />
    </div>
  );
}
