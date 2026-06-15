import { useQuery } from "@tanstack/react-query";

export interface RemarkData {
  studentId: string;
  percentage: number;
  grade: string;
  icon: string;
  comment: string;
}

export interface RemarkConfig {
  id: string;
  grade: string;
  markFrom: number;
  markUpto: number;
  icon: string;
  remarksComment: string;
  sortOrder: number;
}

export function getRemarkForPct(pct: number | null, configs: RemarkConfig[]): RemarkConfig | null {
  if (pct == null || configs.length === 0) return null;
  const sorted = [...configs].sort((a, b) => b.markUpto - a.markUpto);
  for (const c of sorted) {
    if (c.markFrom === 0 && c.markUpto === 0) continue;
    if (pct >= c.markFrom && pct <= c.markUpto) return c;
  }
  return configs.find(c => c.grade.toUpperCase() === "FAILED") ?? null;
}

export function RemarkIconBadge({
  icon, grade, comment, size = 16, onClick,
}: {
  icon: string; grade: string; comment: string; size?: number; onClick?: () => void;
}) {
  return (
    <span
      style={{ position: "relative", display: "inline-flex", cursor: onClick ? "pointer" : "default" }}
      onClick={onClick}
      onMouseEnter={e => {
        const el = e.currentTarget.querySelector<HTMLElement>(".remark-tip");
        if (el) { el.style.opacity = "1"; el.style.pointerEvents = "auto"; }
      }}
      onMouseLeave={e => {
        const el = e.currentTarget.querySelector<HTMLElement>(".remark-tip");
        if (el) { el.style.opacity = "0"; el.style.pointerEvents = "none"; }
      }}
    >
      <span style={{ fontSize: size, lineHeight: 1, display: "inline-block" }}>{icon}</span>
      <span
        className="remark-tip"
        style={{
          opacity: 0, pointerEvents: "none", transition: "opacity 0.15s",
          position: "absolute", bottom: "calc(100% + 5px)", left: "50%",
          transform: "translateX(-50%)",
          background: "#1e3a5f", color: "#fff", fontSize: 10, fontWeight: 600,
          padding: "4px 10px", borderRadius: 20, whiteSpace: "nowrap",
          boxShadow: "0 2px 8px rgba(0,0,0,0.18)", zIndex: 50,
        }}
      >
        {grade} · {comment}
      </span>
    </span>
  );
}

export function useStudentRemarks() {
  const { data, isLoading } = useQuery<RemarkData[]>({
    queryKey: ["student-remarks"],
    queryFn: () => fetch("/api/student-remarks").then(r => r.ok ? r.json() : []),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const remarkMap = new Map<string, RemarkData>(
    (data ?? []).map(r => [r.studentId, r])
  );
  return { remarkMap, isLoading };
}

export function useRemarkConfigs() {
  const { data = [] } = useQuery<RemarkConfig[]>({
    queryKey: ["remark-configs"],
    queryFn: () => fetch("/api/remark-configs").then(r => r.ok ? r.json() : []),
    staleTime: Infinity,
    retry: false,
  });
  return data;
}

export function RemarkBadge({ studentId, size, onClick }: { studentId: string; size?: number; onClick?: () => void }) {
  const { remarkMap } = useStudentRemarks();
  const remark = remarkMap.get(studentId);
  if (!remark) return null;
  return <RemarkIconBadge icon={remark.icon} grade={remark.grade} comment={remark.comment} size={size} onClick={onClick} />;
}
