"use client";

import React, { useSyncExternalStore } from "react";
import { SunMoonIcon } from "@/components/Icons";

export type ColorSchemePreference = "system" | "light" | "dark";

const STORAGE_KEY = "tinkyu-color-scheme";
const THEME_EVENT = "tinkyu-theme-change";

function getSystemIsDark(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function applyColorScheme(preference: ColorSchemePreference): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  const meta = document.querySelector('meta[name="color-scheme"]');
  try {
    if (preference === "system") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, preference);
    }
  } catch {
    // Ignore storage write failures when browser storage is restricted.
  }

  const content = preference === "system" ? "light dark" : preference;
  if (meta) meta.setAttribute("content", content);

  const resolved: "light" | "dark" =
    preference === "system" ? (getSystemIsDark() ? "dark" : "light") : preference;
  document.documentElement.dataset.theme = resolved;
  window.dispatchEvent(new Event(THEME_EVENT));
  return resolved;
}

export function readStoredPreference(): ColorSchemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === "light" || val === "dark") return val;
  } catch {
    // Ignore storage read failures.
  }
  return "system";
}

function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", callback);
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    media.removeEventListener("change", callback);
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

export function useColorSchemePreference(): ColorSchemePreference {
  return useSyncExternalStore(subscribeTheme, readStoredPreference, () => "system");
}

function getResolvedDarkSnapshot(): boolean {
  const pref = readStoredPreference();
  return pref === "dark" || (pref === "system" && getSystemIsDark());
}

export function QuickThemeButton() {
  const resolvedDark = useSyncExternalStore(subscribeTheme, getResolvedDarkSnapshot, () => false);

  const handleToggle = () => {
    const systemDark = getSystemIsDark();
    const targetDark = !resolvedDark;
    const nextPref: ColorSchemePreference =
      targetDark === systemDark ? "system" : targetDark ? "dark" : "light";
    applyColorScheme(nextPref);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={resolvedDark}
      aria-label={resolvedDark ? "Beralih ke mode terang" : "Beralih ke mode gelap"}
      title={resolvedDark ? "Mode terang" : "Mode gelap"}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
    >
      <SunMoonIcon dark={resolvedDark} className="w-5 h-5" />
    </button>
  );
}
