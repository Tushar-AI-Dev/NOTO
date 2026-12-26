"use client";

import * as React from "react";
import type { AppSettings } from "@/lib/types";

interface ThemeContextValue {
  theme: AppSettings["theme"];
  resolvedTheme: "light" | "dark";
  setTheme: (theme: AppSettings["theme"]) => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<AppSettings["theme"]>("system");
  const [resolvedTheme, setResolvedTheme] = React.useState<"light" | "dark">("light");

  React.useEffect(() => {
    const saved = window.localStorage.getItem("noto-theme") as AppSettings["theme"] | null;
    if (saved === "light" || saved === "dark" || saved === "system") {
      setThemeState(saved);
    }
  }, []);

  React.useEffect(() => {
    const apply = () => {
      const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const nextResolved = theme === "system" ? (systemDark ? "dark" : "light") : theme;
      setResolvedTheme(nextResolved);
      const root = document.documentElement;
      if (nextResolved === "dark") {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }
    };

    apply();
    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [theme]);

  const setTheme = React.useCallback((next: AppSettings["theme"]) => {
    setThemeState(next);
    window.localStorage.setItem("noto-theme", next);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
