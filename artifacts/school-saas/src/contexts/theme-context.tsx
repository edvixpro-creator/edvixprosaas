import React, { createContext, useContext, useState, useCallback } from "react";

export interface ThemePreset {
  id: string;
  name: string;
  headerColor: string;
  sidebarColor: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: "1", name: "Purple",  headerColor: "#2B1A6B", sidebarColor: "#2B1A6B" },
  { id: "2", name: "Navy",    headerColor: "#1a2744", sidebarColor: "#1e2d45" },
  { id: "3", name: "Forest",  headerColor: "#1a3d2a", sidebarColor: "#162f21" },
  { id: "4", name: "Slate",   headerColor: "#1e293b", sidebarColor: "#0f172a" },
  { id: "5", name: "Crimson", headerColor: "#7f1d1d", sidebarColor: "#5c1515" },
];

export interface CardGradient { from: string; to: string }

export interface DashboardTheme {
  id: string;
  name: string;
  /** 12 gradient pairs — one per sticker card in order */
  cards: CardGradient[];
}

export const DASHBOARD_THEMES: DashboardTheme[] = [
  {
    id: "cps",
    name: "CPS Theme",
    cards: [
      { from: "#F06292", to: "#EC407A" }, { from: "#5C6BC0", to: "#3949AB" },
      { from: "#FFA726", to: "#FB8C00" }, { from: "#26A69A", to: "#00897B" },
      { from: "#29B6F6", to: "#0288D1" }, { from: "#EF5350", to: "#E53935" },
      { from: "#26C6DA", to: "#00ACC1" }, { from: "#FF7043", to: "#F4511E" },
      { from: "#AB47BC", to: "#8E24AA" }, { from: "#66BB6A", to: "#43A047" },
      { from: "#EC407A", to: "#C2185B" }, { from: "#8D6E63", to: "#6D4C41" },
    ],
  },
  {
    id: "navy",
    name: "Navy Theme",
    cards: [
      { from: "#1e3a5f", to: "#2d5a8f" }, { from: "#10b981", to: "#059669" },
      { from: "#f59e0b", to: "#d97706" }, { from: "#8b5cf6", to: "#7c3aed" },
      { from: "#0ea5e9", to: "#0284c7" }, { from: "#f43f5e", to: "#e11d48" },
      { from: "#14b8a6", to: "#0d9488" }, { from: "#f97316", to: "#ea580c" },
      { from: "#6366f1", to: "#4f46e5" }, { from: "#ef4444", to: "#dc2626" },
      { from: "#22c55e", to: "#16a34a" }, { from: "#ec4899", to: "#db2777" },
    ],
  },
  {
    id: "colorful",
    name: "Colorful Theme",
    cards: [
      { from: "#ef4444", to: "#dc2626" }, { from: "#f97316", to: "#ea580c" },
      { from: "#eab308", to: "#ca8a04" }, { from: "#22c55e", to: "#16a34a" },
      { from: "#06b6d4", to: "#0891b2" }, { from: "#3b82f6", to: "#2563eb" },
      { from: "#8b5cf6", to: "#7c3aed" }, { from: "#ec4899", to: "#db2777" },
      { from: "#f43f5e", to: "#e11d48" }, { from: "#14b8a6", to: "#0d9488" },
      { from: "#a855f7", to: "#9333ea" }, { from: "#f59e0b", to: "#d97706" },
    ],
  },
  {
    id: "ocean",
    name: "Ocean Theme",
    cards: [
      { from: "#0369a1", to: "#075985" }, { from: "#06b6d4", to: "#0891b2" },
      { from: "#0ea5e9", to: "#0284c7" }, { from: "#14b8a6", to: "#0d9488" },
      { from: "#3b82f6", to: "#2563eb" }, { from: "#2dd4bf", to: "#14b8a6" },
      { from: "#38bdf8", to: "#0ea5e9" }, { from: "#60a5fa", to: "#3b82f6" },
      { from: "#1d4ed8", to: "#1e40af" }, { from: "#0891b2", to: "#0e7490" },
      { from: "#6366f1", to: "#4f46e5" }, { from: "#818cf8", to: "#6366f1" },
    ],
  },
  {
    id: "sunset",
    name: "Sunset Theme",
    cards: [
      { from: "#f97316", to: "#ea580c" }, { from: "#f43f5e", to: "#e11d48" },
      { from: "#ec4899", to: "#db2777" }, { from: "#a855f7", to: "#9333ea" },
      { from: "#ef4444", to: "#dc2626" }, { from: "#fb923c", to: "#f97316" },
      { from: "#f472b6", to: "#ec4899" }, { from: "#fbbf24", to: "#f59e0b" },
      { from: "#c026d3", to: "#a21caf" }, { from: "#e879f9", to: "#d946ef" },
      { from: "#fb7185", to: "#f43f5e" }, { from: "#8b5cf6", to: "#7c3aed" },
    ],
  },
  {
    id: "forest",
    name: "Forest Theme",
    cards: [
      { from: "#15803d", to: "#166534" }, { from: "#16a34a", to: "#15803d" },
      { from: "#65a30d", to: "#4d7c0f" }, { from: "#78350f", to: "#451a03" },
      { from: "#92400e", to: "#78350f" }, { from: "#10b981", to: "#059669" },
      { from: "#14532d", to: "#052e16" }, { from: "#a16207", to: "#92400e" },
      { from: "#4ade80", to: "#22c55e" }, { from: "#84cc16", to: "#65a30d" },
      { from: "#d97706", to: "#b45309" }, { from: "#0d9488", to: "#0f766e" },
    ],
  },
  {
    id: "dark",
    name: "Dark Theme",
    cards: [
      { from: "#1e293b", to: "#0f172a" }, { from: "#374151", to: "#1f2937" },
      { from: "#312e81", to: "#1e1b4b" }, { from: "#1e3a5f", to: "#0f2544" },
      { from: "#3f3f46", to: "#27272a" }, { from: "#292524", to: "#1c1917" },
      { from: "#4c1d95", to: "#2e1065" }, { from: "#0f172a", to: "#020617" },
      { from: "#18181b", to: "#09090b" }, { from: "#7f1d1d", to: "#450a0a" },
      { from: "#052e16", to: "#014737" }, { from: "#082f49", to: "#0c1a26" },
    ],
  },
];

const LS_KEY = "schoolsphere_theme_v3";

interface ThemeSettings {
  logoUrl: string;
  headerColor: string;
  sidebarColor: string;
  themeId: string;
  dashboardThemeId: string;
}

function loadSettings(): ThemeSettings {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        logoUrl: p.logoUrl ?? "",
        headerColor: p.headerColor ?? THEME_PRESETS[0].headerColor,
        sidebarColor: p.sidebarColor ?? THEME_PRESETS[0].sidebarColor,
        themeId: p.themeId ?? "1",
        dashboardThemeId: p.dashboardThemeId ?? p.dashboardStyle ?? "cps",
      };
    }
  } catch {}
  return {
    logoUrl: "",
    headerColor: THEME_PRESETS[0].headerColor,
    sidebarColor: THEME_PRESETS[0].sidebarColor,
    themeId: "1",
    dashboardThemeId: "cps",
  };
}

function saveSettings(s: ThemeSettings) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch {}
}

interface ThemeContextValue extends ThemeSettings {
  setLogoUrl: (v: string) => void;
  setHeaderColor: (v: string) => void;
  setSidebarColor: (v: string) => void;
  applyTheme: (preset: ThemePreset) => void;
  setDashboardThemeId: (id: string) => void;
  activeDashboardTheme: DashboardTheme;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<ThemeSettings>(loadSettings);

  const update = useCallback((patch: Partial<ThemeSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const activeDashboardTheme =
    DASHBOARD_THEMES.find((t) => t.id === settings.dashboardThemeId) ?? DASHBOARD_THEMES[0];

  const value: ThemeContextValue = {
    ...settings,
    setLogoUrl:          (v) => update({ logoUrl: v }),
    setHeaderColor:      (v) => update({ headerColor: v, themeId: "custom" }),
    setSidebarColor:     (v) => update({ sidebarColor: v, themeId: "custom" }),
    applyTheme: (preset) =>
      update({ headerColor: preset.headerColor, sidebarColor: preset.sidebarColor, themeId: preset.id }),
    setDashboardThemeId: (id) => update({ dashboardThemeId: id }),
    activeDashboardTheme,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
