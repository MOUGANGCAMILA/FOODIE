"use client";

import { Body1, Subtitle1, Toolbar } from "@fluentui/react-components";
import { Link as NextLink } from "@/i18n/navigation";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";

export function ManagerAuthShell({ children }: { children: ReactNode }) {
  const t = useTranslations("Navigation");

  return (
    <div className="customer-shell">
      <header className="site-header">
        <Toolbar className="site-toolbar">
          <NextLink className="brand-link" href="/manager/login">
            <img src="/foodie-logo.svg" alt="" className="brand-logo" />
            <span>
              <Subtitle1>FOODIE</Subtitle1>
              <Body1>{t("managerPortal")}</Body1>
            </span>
          </NextLink>
          <div className="manager-header__actions">
            <NextLink href="/">{t("menu")}</NextLink>
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </Toolbar>
      </header>
      <main className="customer-main">{children}</main>
    </div>
  );
}
