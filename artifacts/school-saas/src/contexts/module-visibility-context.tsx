import React, { createContext, useContext, useCallback, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export type ModuleVisibilityMap = Record<string, Record<string, boolean>>;

export const MODULE_DEFAULTS: ModuleVisibilityMap = {
  admin: {
    summary_stats: true,
    attendance_ring: true,
    fee_summary: true,
    exam_timeline: true,
    quick_actions: true,
  },
  teacher: {
    classes: true,
    attendance: true,
    grades: true,
    curriculum: true,
    timetable: true,
    messages: true,
    announcements: true,
    performance_tests: false,
    date_sheet: false,
    exam_results: false,
    payroll_view: false,
    fee_view: false,
    student_profiles: false,
    leave_requests: false,
    ptm: false,
    add_test: false,
  },
  student: {
    timetable: true,
    attendance: true,
    grades: true,
    fees: true,
    messages: true,
    announcements: true,
    performance: false,
    date_sheet: false,
    certificates: false,
  },
  parent: {
    children: true,
    fee_payments: true,
    messages: true,
    announcements: true,
    attendance_view: false,
    performance_view: false,
    date_sheet: false,
    timetable: false,
    ptm: false,
  },
};

export const MODULE_VISIBILITY_QUERY_KEY = ["module-visibility"] as const;

const SEEN_AT_KEY = "modules_visibility_seen_at";
const NOTICE_KEY = "modules_updated_notice";

interface ModuleVisibilityContextValue {
  visibility: ModuleVisibilityMap;
  isLoading: boolean;
  isEnabled: (role: string, moduleKey: string) => boolean;
  invalidate: () => void;
  showModulesUpdatedNotice: boolean;
  dismissModulesUpdatedNotice: () => void;
}

const ModuleVisibilityContext = createContext<ModuleVisibilityContextValue>({
  visibility: MODULE_DEFAULTS,
  isLoading: false,
  isEnabled: () => true,
  invalidate: () => {},
  showModulesUpdatedNotice: false,
  dismissModulesUpdatedNotice: () => {},
});

interface VisibilityResponse {
  visibility: ModuleVisibilityMap;
  updatedAt: string | null;
}

async function fetchVisibility(): Promise<VisibilityResponse> {
  const res = await fetch("/api/modules/visibility");
  if (!res.ok) throw new Error("Failed to fetch module visibility");
  return res.json();
}

export function ModuleVisibilityProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [showNotice, setShowNotice] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(NOTICE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const { data, isLoading } = useQuery({
    queryKey: MODULE_VISIBILITY_QUERY_KEY,
    queryFn: fetchVisibility,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  useEffect(() => {
    if (!data?.updatedAt) return;
    try {
      const seenAt = sessionStorage.getItem(SEEN_AT_KEY);
      if (seenAt && data.updatedAt > seenAt) {
        sessionStorage.setItem(NOTICE_KEY, "1");
        setShowNotice(true);
      }
      sessionStorage.setItem(SEEN_AT_KEY, data.updatedAt);
    } catch {
    }
  }, [data?.updatedAt]);

  const visibility = data?.visibility ?? MODULE_DEFAULTS;

  const isEnabled = useCallback(
    (role: string, moduleKey: string): boolean => {
      const roleMap = visibility[role];
      if (!roleMap) return true;
      if (!(moduleKey in roleMap)) return true;
      return roleMap[moduleKey];
    },
    [visibility],
  );

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: MODULE_VISIBILITY_QUERY_KEY });
  }, [queryClient]);

  const dismissModulesUpdatedNotice = useCallback(() => {
    try {
      sessionStorage.removeItem(NOTICE_KEY);
    } catch {
    }
    setShowNotice(false);
  }, []);

  return (
    <ModuleVisibilityContext.Provider value={{ visibility, isLoading, isEnabled, invalidate, showModulesUpdatedNotice: showNotice, dismissModulesUpdatedNotice }}>
      {children}
    </ModuleVisibilityContext.Provider>
  );
}

export function useModuleVisibility() {
  return useContext(ModuleVisibilityContext);
}
