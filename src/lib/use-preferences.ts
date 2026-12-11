"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { WeightUnit } from "@/lib/gym-types";

const UNIT_KEY = "gym-unit";
const THEME_KEY = "gym-theme";
const PREF_EVENT = "ironlog-pref-change";

function subscribePref(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(PREF_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(PREF_EVENT, callback);
  };
}

function getUnitSnapshot(): WeightUnit {
  const val = window.localStorage.getItem(UNIT_KEY);
  return val === "lbs" ? "lbs" : "kg";
}

function getUnitServerSnapshot(): WeightUnit {
  return "kg";
}

export function useWeightUnit(): [WeightUnit, (unit: WeightUnit) => void] {
  const unit = useSyncExternalStore(
    subscribePref,
    getUnitSnapshot,
    getUnitServerSnapshot
  );

  const setUnit = useCallback((next: WeightUnit) => {
    window.localStorage.setItem(UNIT_KEY, next);
    window.dispatchEvent(new Event(PREF_EVENT));
  }, []);

  return [unit, setUnit];
}

function getThemeSnapshot(): "dark" | "light" {
  const saved = window.localStorage.getItem(THEME_KEY);
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getThemeServerSnapshot(): "dark" | "light" {
  return "light";
}

export function useThemePreference(): [boolean, () => void] {
  const theme = useSyncExternalStore(
    subscribePref,
    getThemeSnapshot,
    getThemeServerSnapshot
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next = theme === "dark" ? "light" : "dark";
    window.localStorage.setItem(THEME_KEY, next);
    document.documentElement.classList.toggle("dark", next === "dark");
    window.dispatchEvent(new Event(PREF_EVENT));
  }, [theme]);

  return [theme === "dark", toggleTheme];
}
