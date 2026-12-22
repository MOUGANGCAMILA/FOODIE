"use client";

import {
  Button,
  Caption1,
  Spinner,
  Subtitle1,
  Tab,
  TabList,
  Toolbar,
} from "@fluentui/react-components";
import {
  ClipboardTaskRegular,
  FoodRegular,
  HomeRegular,
  SignOutRegular,
} from "@fluentui/react-icons";
import { Link as NextLink, usePathname, useRouter } from "@/i18n/navigation";
import { useEffect, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/context/AppContext";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AssistantPanel } from "@/components/AssistantPanel";

export function ManagerShell({ children }: { children: ReactNode }) {
  const { manager, ready, signOutManager } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("Navigation");

  useEffect(() => {
    if (ready && !manager) router.replace("/manager/login");
  }, [manager, ready, router]);

  if (!ready || !manager) {
    return (
      <div className="manager-gate">
        <Spinner label={t("checkingSession")} />
      </div>
    );
  }

  const navigation = [
    { path: "/manager", name: t("overview"), icon: <HomeRegular /> },
    { path: "/manager/menu", name: t("meals"), icon: <FoodRegular /> },
    { path: "/manager/orders", name: t("ordersAndHours"), icon: <ClipboardTaskRegular /> },
  ];

  return (
    <div className="manager-shell">
      <header className="site-header manager-header">
        <Toolbar className="site-toolbar">
          <NextLink className="brand-link" href="/manager" aria-label="FOODIE manager home">
            <img src="/foodie-logo.svg" alt="" className="brand-logo" />
            <span>
              <Subtitle1>FOODIE</Subtitle1>
              <Caption1>{t("managerWorkspace")}</Caption1>
            </span>
          </NextLink>
          <div className="manager-header__actions">
            <span className="manager-user">{manager.name}</span>
            <ThemeToggle />
            <LanguageSwitcher />
            <Button
              appearance="subtle"
              icon={<SignOutRegular />}
              onClick={() => {
                void signOutManager().then(() => router.replace("/manager/login"));
              }}
            >
              {t("signOut")}
            </Button>
          </div>
        </Toolbar>
      </header>
      <div className="manager-layout">
        <aside className="manager-sidebar">
          <Caption1 className="manager-sidebar__label">{t("restaurant")}</Caption1>
          <TabList
            vertical
            selectedValue={pathname}
            onTabSelect={(_event, data) => {
              if (typeof data.value === "string") router.push(data.value);
            }}
            aria-label="Manager workspace navigation"
          >
            {navigation.map((item) => (
              <Tab key={item.path} value={item.path} icon={item.icon}>
                {item.name}
              </Tab>
            ))}
          </TabList>
          <div className="manager-sidebar__storefront">
            <Caption1>{t("customerExperience")}</Caption1>
            <NextLink href="/" className="storefront-link">{t("viewStorefront")}</NextLink>
          </div>
        </aside>
        <main className="manager-content">{children}</main>
      </div>
      <AssistantPanel role="manager" />
    </div>
  );
}
