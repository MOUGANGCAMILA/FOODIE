"use client";

import { FluentProvider } from "@fluentui/react-components";
import { ThemeProvider, useTheme } from "next-themes";
import {
  useRef,
  type ReactNode,
} from "react";
import { Provider } from "react-redux";
import { AppStateProvider } from "@/context/AppContext";
import { foodieDarkTheme, foodieLightTheme } from "@/lib/theme";
import { RouteMotion } from "@/components/RouteMotion";
import { makeStore, type AppStore } from "@/store/store";

function FluentAppTheme({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <FluentProvider
      theme={isDark ? foodieDarkTheme : foodieLightTheme}
      className={`app-theme app-theme--${isDark ? "dark" : "light"}`}
    >
      {children}
    </FluentProvider>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  const storeRef = useRef<AppStore | null>(null);
  if (storeRef.current === null) storeRef.current = makeStore();

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="app-theme">
      <FluentAppTheme>
        <Provider store={storeRef.current}>
          <AppStateProvider>
            <RouteMotion>{children}</RouteMotion>
          </AppStateProvider>
        </Provider>
      </FluentAppTheme>
    </ThemeProvider>
  );
}
