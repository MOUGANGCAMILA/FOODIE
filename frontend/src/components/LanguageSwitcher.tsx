"use client";

import { useLocale, useTranslations } from "next-intl";
import { routing } from "@/i18n/routing";
import { usePathname, useRouter } from "@/i18n/navigation";

type Locale = (typeof routing.locales)[number];

export function LanguageSwitcher() {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("Common");

  return (
    <label className="language-control">
      <span className="visually-hidden">{t("language")}</span>
      <select
        className="language-switcher"
        aria-label={t("language")}
        value={locale}
        onChange={(event) => {
          const nextLocale = event.currentTarget.value as Locale;
          router.replace(pathname, { locale: nextLocale });
        }}
      >
        <option value="en">EN</option>
        <option value="fr">FR</option>
      </select>
    </label>
  );
}
