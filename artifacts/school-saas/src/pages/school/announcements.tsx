import {
  useListAnnouncements,
  getListAnnouncementsQueryKey,
  useGetMe,
  getGetMeQueryKey,
  useCreateAnnouncement,
  useDeleteAnnouncement,
  useListClasses,
  getListClassesQueryKey,
  useListNotificationLogs,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useCallback } from "react";

interface CmsItem {
  id: string;
  type: string;
  title: string;
  body: string;
  excerpt: string;
  author: string;
  publishedAt: string | null;
  coverImageUrl: string | null;
  sortOrder: number;
  viewCount: number;
}

async function fetchCmsAnnouncements(): Promise<CmsItem[]> {
  try {
    const res = await fetch("/api/public/cms/content?type=announcement");
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}
import { ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Bell,
  Megaphone,
  CheckCheck,
  Clock,
  Users,
  BookOpen,
  GraduationCap,
  Globe,
  Plus,
  X,
  Trash2,
  MessageSquare,
  Mail,
  Smartphone,
  ChevronDown,
  ChevronUp,
  Send,
  Info,
  Eye,
  UserCheck,
  UserX,
  CalendarClock,
} from "lucide-react";

const AUDIENCE_LABELS: Record<string, { label: string; color: string }> = {
  all: { label: "Everyone", color: "bg-blue-100 text-blue-700 border-blue-200" },
  teachers: { label: "Teachers", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  students: { label: "Students", color: "bg-violet-100 text-violet-700 border-violet-200" },
  parents: { label: "Parents", color: "bg-amber-100 text-amber-700 border-amber-200" },
  class: { label: "Class", color: "bg-pink-100 text-pink-700 border-pink-200" },
};

const AUDIENCE_ICONS: Record<string, React.ElementType> = {
  all: Globe,
  teachers: BookOpen,
  students: GraduationCap,
  parents: Users,
  class: Users,
};

const CHANNEL_COLORS: Record<string, string> = {
  sms: "bg-green-100 text-green-700 border-green-200",
  email: "bg-blue-100 text-blue-700 border-blue-200",
};

const STATUS_COLORS: Record<string, string> = {
  simulated: "bg-amber-100 text-amber-700",
  sent: "bg-green-100 text-green-700",
  failed: "bg-red-100 text-red-700",
};

const ROLE_LABELS: Record<string, string> = {
  teacher: "Teacher",
  student: "Student",
  parent: "Parent",
  school_admin: "Admin",
  unknown: "Unknown",
};

function timeAgo(dateStr: string | Date) {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = Math.floor((now - then) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

const PORTAL_ROLES = ["student", "parent", "teacher"];

function localCacheKey(userId: string, schoolId: string) {
  return `annReadIds:${userId}:${schoolId}`;
}

function loadLocalCache(userId: string, schoolId: string): Set<string> {
  try {
    const raw = localStorage.getItem(localCacheKey(userId, schoolId));
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveLocalCache(userId: string, schoolId: string, ids: Set<string>) {
  try {
    localStorage.setItem(localCacheKey(userId, schoolId), JSON.stringify([...ids]));
  } catch {}
}

type AudienceType = "all" | "teachers" | "students" | "parents" | "class";

function DeliveryLogsPanel({ announcementId }: { announcementId: string }) {
  const { data: logs, isLoading } = useListNotificationLogs(
    announcementId,
    { query: { queryKey: ["notification-logs", announcementId] } },
  );

  if (isLoading) {
    return (
      <div className="mt-3 pt-3 border-t border-dashed border-gray-200">
        <div className="space-y-2">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-8 rounded-lg" />)}
        </div>
      </div>
    );
  }

  if (!logs || logs.length === 0) {
    return (
      <div className="mt-3 pt-3 border-t border-dashed border-gray-200">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Info size={14} />
          <span>No notifications were dispatched for this announcement.</span>
        </div>
      </div>
    );
  }

  const smsList = logs.filter((l) => l.channel === "sms");
  const emailList = logs.filter((l) => l.channel === "email");

  return (
    <div className="mt-3 pt-3 border-t border-dashed border-gray-200 space-y-3">
      <div className="flex items-center gap-2">
        <Send size={13} className="text-muted-foreground" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Delivery Log — {logs.length} dispatch{logs.length !== 1 ? "es" : ""}
        </span>
        <span className="ml-auto text-[11px] text-muted-foreground flex items-center gap-1">
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-medium">
            simulated
          </span>
          = no provider configured
        </span>
      </div>

      {emailList.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <Mail size={12} className="text-blue-600" />
            <span className="text-[11px] font-semibold text-blue-700">{emailList.length} email{emailList.length !== 1 ? "s" : ""}</span>
          </div>
          <div className="rounded-lg border border-gray-100 overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left py-1.5 px-3 font-medium text-muted-foreground">Recipient</th>
                  <th className="text-left py-1.5 px-3 font-medium text-muted-foreground">Role</th>
                  <th className="text-left py-1.5 px-3 font-medium text-muted-foreground">Email</th>
                  <th className="text-left py-1.5 px-3 font-medium text-muted-foreground">Status</th>
                </tr>
              </thead>
              <tbody>
                {emailList.map((l) => (
                  <tr key={l.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                    <td className="py-1.5 px-3 font-medium">{l.recipientName}</td>
                    <td className="py-1.5 px-3 capitalize text-muted-foreground">{l.recipientRole}</td>
                    <td className="py-1.5 px-3 text-muted-foreground font-mono">{l.recipientContact}</td>
                    <td className="py-1.5 px-3">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${STATUS_COLORS[l.status] ?? "bg-gray-100 text-gray-600"}`}>
                        {l.status}
                      </span>
                      {l.errorMessage && (
                        <span className="block text-[10px] text-red-600 mt-0.5 max-w-[200px] truncate" title={l.errorMessage}>{l.errorMessage}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {smsList.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <Smartphone size={12} className="text-green-600" />
            <span className="text-[11px] font-semibold text-green-700">{smsList.length} SMS{smsList.length !== 1 ? "" : ""}</span>
          </div>
          <div className="rounded-lg border border-gray-100 overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left py-1.5 px-3 font-medium text-muted-foreground">Recipient</th>
                  <th className="text-left py-1.5 px-3 font-medium text-muted-foreground">Role</th>
                  <th className="text-left py-1.5 px-3 font-medium text-muted-foreground">Phone</th>
                  <th className="text-left py-1.5 px-3 font-medium text-muted-foreground">Status</th>
                </tr>
              </thead>
              <tbody>
                {smsList.map((l) => (
                  <tr key={l.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                    <td className="py-1.5 px-3 font-medium">{l.recipientName}</td>
                    <td className="py-1.5 px-3 capitalize text-muted-foreground">{l.recipientRole}</td>
                    <td className="py-1.5 px-3 text-muted-foreground font-mono">{l.recipientContact}</td>
                    <td className="py-1.5 px-3">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${STATUS_COLORS[l.status] ?? "bg-gray-100 text-gray-600"}`}>
                        {l.status}
                      </span>
                      {l.errorMessage && (
                        <span className="block text-[10px] text-red-600 mt-0.5 max-w-[200px] truncate" title={l.errorMessage}>{l.errorMessage}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

const ANNOUNCEMENTS_ROLE_MAP: Record<string, [string, string]> = {
  teacher: ["teacher", "announcements"],
  student: ["student", "announcements"],
  parent: ["parent", "announcements"],
};

type ReadStat = { readCount: number; totalCount: number };
type ReadsDetail = {
  readCount: number;
  totalCount: number;
  readers: { name: string; email: string; role: string; readAt: string }[];
  nonReaders: { name: string; email: string; role: string }[];
};

function ReadsModal({ announcementId, title, onClose }: { announcementId: string; title: string; onClose: () => void }) {
  const [tab, setTab] = useState<"read" | "unread">("read");
  const { data, isLoading, isError } = useQuery<ReadsDetail>({
    queryKey: ["announcement-reads-detail", announcementId],
    queryFn: async () => {
      const r = await fetch(`/api/announcements/${announcementId}/reads`);
      if (!r.ok) throw new Error("Failed to fetch reads");
      return r.json();
    },
    staleTime: 30_000,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-5 border-b shrink-0">
          <div className="min-w-0">
            <h2 className="font-bold text-base leading-tight truncate">{title}</h2>
            {isLoading ? (
              <p className="text-sm text-muted-foreground mt-0.5">Loading…</p>
            ) : data ? (
              <p className="text-sm text-muted-foreground mt-0.5">
                <span className="font-semibold text-[#1e3a5f]">{data.readCount}</span> of{" "}
                <span className="font-semibold">{data.totalCount}</span> recipients have read this
              </p>
            ) : null}
          </div>
          <button onClick={onClose} className="shrink-0 p-1 rounded-lg hover:bg-gray-100 transition-colors">
            <X size={18} className="text-muted-foreground" />
          </button>
        </div>

        {/* Progress bar */}
        {data && data.totalCount > 0 && (
          <div className="px-5 pt-3 pb-1 shrink-0">
            <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1e3a5f] transition-all"
                style={{ width: `${Math.round((data.readCount / data.totalCount) * 100)}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground mt-1 text-right">
              {data.totalCount > 0 ? Math.round((data.readCount / data.totalCount) * 100) : 0}% read rate
            </p>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b shrink-0 px-5">
          <button
            className={`flex items-center gap-1.5 py-2.5 px-1 mr-4 text-sm font-medium border-b-2 transition-colors ${tab === "read" ? "border-[#1e3a5f] text-[#1e3a5f]" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            onClick={() => setTab("read")}
          >
            <UserCheck size={14} />
            Read {data ? `(${data.readCount})` : ""}
          </button>
          <button
            className={`flex items-center gap-1.5 py-2.5 px-1 text-sm font-medium border-b-2 transition-colors ${tab === "unread" ? "border-[#1e3a5f] text-[#1e3a5f]" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            onClick={() => setTab("unread")}
          >
            <UserX size={14} />
            Not yet read {data ? `(${data.nonReaders.length})` : ""}
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1">
          {isLoading && (
            <div className="space-y-2 p-1">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 rounded-lg" />)}
            </div>
          )}
          {isError && (
            <p className="text-center text-sm text-muted-foreground py-8">Failed to load receipt data</p>
          )}
          {data && tab === "read" && (
            <>
              {data.readers.length === 0 ? (
                <div className="text-center py-10">
                  <Eye size={28} className="text-muted-foreground mx-auto mb-2 opacity-40" />
                  <p className="text-sm text-muted-foreground">No one has read this yet</p>
                </div>
              ) : (
                data.readers.map((r, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                        <UserCheck size={13} className="text-emerald-600" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium leading-tight truncate">{r.name || r.email}</p>
                        {r.name && r.email && r.name !== r.email && (
                          <p className="text-[11px] text-muted-foreground truncate">{r.email}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        {ROLE_LABELS[r.role] ?? r.role}
                      </span>
                      <span className="text-[11px] text-muted-foreground whitespace-nowrap">{timeAgo(r.readAt)}</span>
                    </div>
                  </div>
                ))
              )}
            </>
          )}
          {data && tab === "unread" && (
            <>
              {data.nonReaders.length === 0 ? (
                <div className="text-center py-10">
                  <CheckCheck size={28} className="text-emerald-500 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Everyone has read this</p>
                </div>
              ) : (
                data.nonReaders.map((r, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                        <UserX size={13} className="text-gray-400" />
                      </div>
                      <p className="text-sm font-medium leading-tight truncate">{r.name || r.email}</p>
                    </div>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-600 shrink-0">
                      {ROLE_LABELS[r.role] ?? r.role}
                    </span>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
export default function AnnouncementsPage() {
  const { isEnabled } = useModuleVisibility();
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const { data: announcements, isLoading } = useListAnnouncements({ query: { queryKey: getListAnnouncementsQueryKey() } });
  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const queryClient = useQueryClient();

  const createMutation = useCreateAnnouncement();
  const deleteMutation = useDeleteAnnouncement();

  const userId = me?.id ?? "";
  const schoolId = me?.activeSchoolId ?? "";
  const isAdmin = me?.activeRole === "school_admin";
  const isPortalRole = PORTAL_ROLES.includes(me?.activeRole ?? "");

  const [showForm, setShowForm] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formBody, setFormBody] = useState("");
  const [formAudience, setFormAudience] = useState<AudienceType>("all");
  const [formClassId, setFormClassId] = useState("");
  const [sendSms, setSendSms] = useState(false);
  const [sendEmail, setSendEmail] = useState(false);
  const [formPublishAt, setFormPublishAt] = useState("");
  const [formError, setFormError] = useState("");
  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set());

  const { data: cmsAnnouncements = [] } = useQuery<CmsItem[]>({
    queryKey: ["cms-announcements-public"],
    queryFn: fetchCmsAnnouncements,
    staleTime: 5 * 60_000,
  });

  const { data: serverReadData, isSuccess: serverReadLoaded } = useQuery<{ readIds: string[] }>({
    queryKey: ["portal-notification-read-ids", userId, schoolId],
    queryFn: async () => {
      const r = await fetch("/api/portal/notifications/read-ids");
      if (!r.ok) return { readIds: [] };
      return r.json();
    },
    enabled: isPortalRole && !!userId && !!schoolId,
    staleTime: 30_000,
  });

  // Read stats for admin view — fetched once on page load
  const { data: readStatsData } = useQuery<{ stats: Record<string, ReadStat> }>({
    queryKey: ["announcement-read-stats", schoolId],
    queryFn: async () => {
      const r = await fetch("/api/announcements/read-stats");
      if (!r.ok) return { stats: {} };
      return r.json();
    },
    enabled: isAdmin && !!schoolId,
    staleTime: 60_000,
  });
  const readStats = readStatsData?.stats ?? {};

  // For portal roles: start empty and wait for server (DB is source of truth).
  // For non-portal roles: seed from localStorage (no server query runs).
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    if (!userId || !schoolId) return new Set();
    // Non-portal admins/staff have no server query — use localStorage only.
    // We determine isPortalRole from the me object, but on first render me may
    // not be loaded yet. We optimistically seed from localStorage; the server
    // reconciliation below will overwrite for portal roles once it loads.
    return loadLocalCache(userId, schoolId);
  });

  // Once server data is loaded, use it as the authoritative source (overwrite
  // any localStorage-seeded state so a different device's reads are reflected).
  useEffect(() => {
    if (!serverReadLoaded || !serverReadData) return;
    setReadIds((prev) => {
      // Server is authoritative: include all server-confirmed IDs plus any
      // optimistic IDs already in local state (marked read this session but
      // not yet confirmed by a re-fetch).
      const authoritative = new Set([...serverReadData.readIds, ...prev]);
      if (userId && schoolId) saveLocalCache(userId, schoolId, authoritative);
      return authoritative;
    });
  }, [serverReadLoaded, serverReadData, userId, schoolId]);

  const markRead = useCallback(async (id: string) => {
    if (readIds.has(id)) return;
    const next = new Set(readIds);
    next.add(id);
    setReadIds(next);
    if (userId && schoolId) saveLocalCache(userId, schoolId, next);
    if (isPortalRole && schoolId) {
      try {
        await fetch(`/api/portal/notifications/${id}/read`, { method: "POST" });
        queryClient.invalidateQueries({ queryKey: ["portal-notification-count"] });
        queryClient.invalidateQueries({ queryKey: ["portal-notification-read-ids", userId, schoolId] });
      } catch {}
    }
  }, [readIds, userId, schoolId, isPortalRole, queryClient]);

  const markAllRead = useCallback(async () => {
    if (!announcements?.length) return;
    const unreadIds = announcements.map((a) => a.id).filter((id) => !readIds.has(id));
    if (!unreadIds.length) return;
    const next = new Set([...readIds, ...unreadIds]);
    setReadIds(next);
    if (userId && schoolId) saveLocalCache(userId, schoolId, next);
    if (isPortalRole && schoolId) {
      await Promise.allSettled(
        unreadIds.map((id) => fetch(`/api/portal/notifications/${id}/read`, { method: "POST" })),
      );
      queryClient.invalidateQueries({ queryKey: ["portal-notification-count"] });
      queryClient.invalidateQueries({ queryKey: ["portal-notification-read-ids", userId, schoolId] });
    }
  }, [announcements, readIds, userId, schoolId, isPortalRole, queryClient]);

  const announcementsCheck = ANNOUNCEMENTS_ROLE_MAP[me?.activeRole ?? ""];
  if (announcementsCheck && !isEnabled(announcementsCheck[0], announcementsCheck[1])) return <ModuleDisabledPage />;

  const unreadCount = announcements?.filter((a) => !readIds.has(a.id)).length ?? 0;

  function resetForm() {
    setFormTitle("");
    setFormBody("");
    setFormAudience("all");
    setFormClassId("");
    setSendSms(false);
    setSendEmail(false);
    setFormPublishAt("");
    setFormError("");
    setShowForm(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!formTitle.trim()) { setFormError("Title is required."); return; }
    if (!formBody.trim()) { setFormError("Message body is required."); return; }
    if (formAudience === "class" && !formClassId) { setFormError("Please select a class."); return; }
    const publishAtVal = formPublishAt ? new Date(formPublishAt).toISOString() : undefined;
    if (publishAtVal && new Date(publishAtVal) <= new Date()) {
      setFormError("Scheduled time must be in the future.");
      return;
    }
    try {
      await createMutation.mutateAsync({
        data: {
          title: formTitle.trim(),
          body: formBody.trim(),
          audience: formAudience,
          classId: formAudience === "class" ? formClassId : undefined,
          sendSms,
          sendEmail,
          publishAt: publishAtVal ?? null,
        },
      });
      queryClient.invalidateQueries({ queryKey: getListAnnouncementsQueryKey() });
      resetForm();
    } catch {
      setFormError("Failed to post announcement. Please try again.");
    }
  }

  function toggleLogs(id: string) {
    setExpandedLogs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); } else { next.add(id); }
      return next;
    });
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this announcement?")) return;
    await deleteMutation.mutateAsync({ announcementId: id });
    queryClient.invalidateQueries({ queryKey: getListAnnouncementsQueryKey() });
  }

  // Modal state for read receipts
  const [readsModal, setReadsModal] = useState<{ id: string; title: string } | null>(null);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1e3a5f] flex items-center justify-center shrink-0">
            <Megaphone size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Announcements</h1>
            <p className="text-sm text-muted-foreground">
              {isLoading ? "Loading…" : `${announcements?.length ?? 0} announcement${(announcements?.length ?? 0) !== 1 ? "s" : ""}${isPortalRole && unreadCount > 0 ? ` · ${unreadCount} unread` : ""}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isPortalRole && unreadCount > 0 && (
            <button
              onClick={markAllRead}
              className="flex items-center gap-1.5 text-xs font-medium text-[#1e3a5f] border border-[#1e3a5f]/30 px-3 py-1.5 rounded-lg hover:bg-[#1e3a5f]/5 transition-colors"
            >
              <CheckCheck size={14} />
              Mark all as read
            </button>
          )}
          {isAdmin && (
            <button
              onClick={() => setShowForm((v) => !v)}
              className="flex items-center gap-1.5 text-sm font-medium bg-[#1e3a5f] text-white px-4 py-2 rounded-xl hover:bg-[#16304f] transition-colors"
            >
              {showForm ? <X size={16} /> : <Plus size={16} />}
              {showForm ? "Cancel" : "New Announcement"}
            </button>
          )}
        </div>
      </div>

      {/* Admin Post Form */}
      {isAdmin && showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#1e3a5f]/20 bg-[#1e3a5f]/[0.02] p-5 space-y-4"
        >
          <div className="flex items-center gap-2 mb-1">
            <MessageSquare size={16} className="text-[#1e3a5f]" />
            <h2 className="font-semibold text-[#1e3a5f]">Post New Announcement</h2>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Title</label>
            <input
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Announcement title…"
              className="w-full border rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/30"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Message</label>
            <textarea
              value={formBody}
              onChange={(e) => setFormBody(e.target.value)}
              placeholder="Write your announcement…"
              rows={4}
              className="w-full border rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/30 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Audience</label>
              <select
                value={formAudience}
                onChange={(e) => { setFormAudience(e.target.value as AudienceType); setFormClassId(""); }}
                className="w-full border rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/30"
              >
                <option value="all">Everyone</option>
                <option value="students">Students</option>
                <option value="parents">Parents</option>
                <option value="teachers">Teachers</option>
                <option value="class">Specific Class</option>
              </select>
            </div>
            {formAudience === "class" && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Class</label>
                <select
                  value={formClassId}
                  onChange={(e) => setFormClassId(e.target.value)}
                  className="w-full border rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/30"
                >
                  <option value="">Select class…</option>
                  {classes?.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Schedule */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <CalendarClock size={12} />
              Schedule for (optional)
            </label>
            <input
              type="datetime-local"
              value={formPublishAt}
              onChange={(e) => setFormPublishAt(e.target.value)}
              min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)}
              className="w-full border rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/30"
            />
            {formPublishAt && (
              <p className="text-[11px] text-amber-600 flex items-center gap-1">
                <CalendarClock size={11} />
                This announcement will be hidden until the scheduled time. Notifications (if any) will be dispatched then.
              </p>
            )}
          </div>

          {/* Notification channels */}
          <div className="rounded-xl border border-dashed border-gray-300 p-4 space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <Send size={12} />
              Notify via
            </p>
            <div className="flex flex-wrap gap-3">
              <label className={`flex items-center gap-2.5 cursor-pointer rounded-xl border px-4 py-2.5 transition-all select-none ${sendEmail ? "border-blue-400 bg-blue-50" : "border-gray-200 bg-white hover:border-gray-300"}`}>
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="hidden"
                />
                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${sendEmail ? "bg-blue-500 border-blue-500" : "border-gray-300"}`}>
                  {sendEmail && <CheckCheck size={11} className="text-white" />}
                </div>
                <Mail size={15} className={sendEmail ? "text-blue-600" : "text-muted-foreground"} />
                <span className={`text-sm font-medium ${sendEmail ? "text-blue-700" : "text-foreground"}`}>Send Email</span>
              </label>

              <label className={`flex items-center gap-2.5 cursor-pointer rounded-xl border px-4 py-2.5 transition-all select-none ${sendSms ? "border-green-400 bg-green-50" : "border-gray-200 bg-white hover:border-gray-300"}`}>
                <input
                  type="checkbox"
                  checked={sendSms}
                  onChange={(e) => setSendSms(e.target.checked)}
                  className="hidden"
                />
                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${sendSms ? "bg-green-500 border-green-500" : "border-gray-300"}`}>
                  {sendSms && <CheckCheck size={11} className="text-white" />}
                </div>
                <Smartphone size={15} className={sendSms ? "text-green-600" : "text-muted-foreground"} />
                <span className={`text-sm font-medium ${sendSms ? "text-green-700" : "text-foreground"}`}>Send SMS</span>
              </label>
            </div>
            {(sendSms || sendEmail) && (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Info size={11} />
                Recipients with matching contact info will be logged. Connect an SMS/email provider to deliver for real.
              </p>
            )}
          </div>

          {formError && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{formError}</p>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={resetForm} className="px-4 py-2 text-sm rounded-xl border hover:bg-gray-50 transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-5 py-2 text-sm font-medium bg-[#1e3a5f] text-white rounded-xl hover:bg-[#16304f] disabled:opacity-50 transition-colors flex items-center gap-2"
            >
              {createMutation.isPending ? (
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              ) : formPublishAt ? (
                <CalendarClock size={14} />
              ) : (
                <Send size={14} />
              )}
              {formPublishAt ? "Schedule Announcement" : "Post Announcement"}
            </button>
          </div>
        </form>
      )}

      {/* Unread badge strip */}
      {isPortalRole && unreadCount > 0 && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200">
          <Bell size={16} className="text-amber-600 shrink-0" />
          <p className="text-sm font-medium text-amber-800">
            You have <span className="font-bold">{unreadCount}</span> unread announcement{unreadCount !== 1 ? "s" : ""}
          </p>
        </div>
      )}

      {/* List */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {announcements?.map((a) => {
            const isRead = readIds.has(a.id);
            const AudienceIcon = AUDIENCE_ICONS[a.audience] ?? Globe;
            const audienceStyle = AUDIENCE_LABELS[a.audience] ?? { label: a.audience, color: "bg-gray-100 text-gray-700 border-gray-200" };
            const logsOpen = expandedLogs.has(a.id);
            const stat = readStats[a.id];
            return (
              <div
                key={a.id}
                className={`rounded-2xl border p-5 transition-all ${
                  isPortalRole ? "cursor-pointer hover:shadow-sm" : ""
                } ${
                  isRead || isAdmin
                    ? "bg-white border-gray-200"
                    : "bg-[#1e3a5f]/[0.02] border-[#1e3a5f]/25 shadow-sm"
                }`}
                onClick={() => isPortalRole && markRead(a.id)}
              >
                <div className="flex items-start gap-3">
                  {isPortalRole && (
                    <div className="shrink-0 mt-1.5 w-2 h-2 rounded-full" style={{ background: isRead ? "transparent" : "#1e3a5f" }} />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1.5 flex-wrap">
                      <h3 className={`font-bold text-base leading-tight ${isRead || isAdmin ? "text-foreground/80" : "text-foreground"}`}>
                        {a.title}
                      </h3>
                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        {isAdmin && a.publishAt && new Date(a.publishAt) > new Date() && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold border px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 border-amber-200">
                            <CalendarClock size={10} />
                            Scheduled · {new Date(a.publishAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                          </span>
                        )}
                        <span className={`inline-flex items-center gap-1 text-[11px] font-semibold border px-2 py-0.5 rounded-full ${audienceStyle.color}`}>
                          <AudienceIcon size={10} />
                          {audienceStyle.label}
                          {a.className ? ` · ${a.className}` : ""}
                        </span>
                        {isPortalRole && isRead && (
                          <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <CheckCheck size={12} className="text-green-500" /> Read
                          </span>
                        )}
                        {isAdmin && (
                          <div className="flex items-center gap-2">
                            {/* Admin read receipt badge */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setReadsModal({ id: a.id, title: a.title });
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border border-[#1e3a5f]/20 bg-[#1e3a5f]/5 text-[#1e3a5f] hover:bg-[#1e3a5f]/10 transition-colors"
                            >
                              <Eye size={10} />
                              {stat
                                ? `${stat.readCount} / ${stat.totalCount} seen`
                                : "View reads"}
                            </button>

                            <button
                              onClick={(e) => { e.stopPropagation(); handleDelete(a.id); }}
                              className="p-1 rounded-lg hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors"
                              title="Delete announcement"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    <p className={`text-sm leading-relaxed mb-3 ${isRead || isAdmin ? "text-muted-foreground" : "text-foreground/90"}`}>
                      {a.body}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap">
                      <span className="flex items-center gap-1">
                        <Clock size={11} />
                        {timeAgo(a.createdAt)}
                      </span>
                      {a.authorName && (
                        <>
                          <span>·</span>
                          <span>By {a.authorName}</span>
                        </>
                      )}
                      {isAdmin && (
                        <button
                          onClick={(e) => { e.stopPropagation(); toggleLogs(a.id); }}
                          className="ml-auto flex items-center gap-1 text-[11px] font-medium text-[#1e3a5f] hover:text-[#16304f] transition-colors"
                        >
                          {logsOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          Delivery Logs
                        </button>
                      )}
                    </div>

                    {isAdmin && logsOpen && (
                      <DeliveryLogsPanel announcementId={a.id} />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {(!announcements || announcements.length === 0) && (
            <div className="text-center py-16 border rounded-2xl bg-card">
              <Megaphone size={36} className="text-muted-foreground mx-auto mb-3 opacity-40" />
              <p className="font-semibold text-muted-foreground">No announcements yet</p>
              <p className="text-sm text-muted-foreground/70 mt-1">
                {isAdmin ? "Use the \"New Announcement\" button above to post one." : "School broadcasts will appear here"}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Read receipts modal */}
      {readsModal && (
        <ReadsModal
          announcementId={readsModal.id}
          title={readsModal.title}
          onClose={() => setReadsModal(null)}
        />
      )}

      {/* CMS Platform Announcements — visible to portal roles */}
      {isPortalRole && cmsAnnouncements.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Globe size={15} className="text-[#1e3a5f]" />
            <h2 className="text-sm font-semibold text-[#1e3a5f] uppercase tracking-wide">Platform Updates</h2>
          </div>
          {cmsAnnouncements.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-blue-100 bg-blue-50/40 p-5"
            >
              <div className="flex items-start gap-3">
                <div className="shrink-0 mt-1 w-2 h-2 rounded-full bg-blue-400" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1 flex-wrap">
                    <h3 className="font-bold text-base leading-tight text-foreground">{item.title}</h3>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold border px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 border-blue-200">
                      <Globe size={10} />
                      Platform
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground mb-2">
                    {item.excerpt || item.body}
                  </p>
                  {item.publishedAt && (
                    <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock size={11} />
                      {timeAgo(item.publishedAt)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
