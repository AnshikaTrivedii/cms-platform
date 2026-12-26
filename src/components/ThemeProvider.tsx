"use client";
import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";
type Theme = "dark" | "light";
type Context = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};
const ThemeContext = createContext<Context | null>(null);
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("orion:theme", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("orion:theme", callback);
  };
}
function snapshot(): Theme {
  try {
    return window.localStorage.getItem("orion-theme") === "dark"
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}
function setTheme(theme: Theme) {
  try {
    window.localStorage.setItem("orion-theme", theme);
  } catch {
    /* Storage may be disabled. */
  }
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event("orion:theme"));
}
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(
    subscribe,
    snapshot,
    () => "light" as Theme,
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme: () => setTheme(theme === "dark" ? "light" : "dark"),
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("ThemeProvider is required");
  return value;
}
