import { useState, useEffect } from "react";
import { Plus, Search, X, Edit2, Trash2, History, ChevronRight, CheckCircle2, Clock, AlertCircle, MessageSquare, UserCheck, ArrowRightLeft, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

interface Complaint {
  id: string; schoolId: string; complaintNumber: string | null; complainantName: string;
  complainantType: string; mobileNumber: string | null; category: string; priority: string;
  complaintDetails: string | null; assignedTo: string | null; complaintDate: string;
  resolutionDate: string | null; status: string; remarks: string | null;
  createdAt: string; updatedAt: string;
}

interface HistoryEntry {
  id: string; complaintId: string; action: string;
  previousStatus: string | null; newStatus: string | null;
  note: string | null; performedBy: string | null; createdAt: string;
}

const STATUSES: Record<string, [string, string, string]> = {
  open:        ["#fee2e2", "#dc2626", "Open"],
  in_progress: ["#fef3c7", "#d97706", "In Progress"],
  pending:     ["#dbeafe", "#1d4ed8", "Pending"],
  resolved:    ["#d1fae5", "#059669", "Resolved"],
  closed:      ["#f3f4f6", "#6b7280", "Closed"],
};
const PRIORITIES: Record<string, [string, string]> = {
  low:    ["#f0fdf4", "#16a34a"],
  medium: ["#fef9c3", "#ca8a04"],
  high:   ["#fff7ed", "#ea580c"],
  urgent: ["#fef2f2", "#dc2626"],
};
const CATEGORIES = ["academic", "teacher_related", "fee_related", "transport", "it_support", "discipline", "administration", "other"];
const CAT_LABELS: Record<string, string> = { academic: "Academic", teacher_related: "Teacher Related", fee_related: "Fee Related", transport: "Transport", it_support: "IT Support", discipline: "Discipline", administration: "Administration", other: "Other" };
const EMPTY: Partial<Complaint> = { complainantName: "", complainantType: "parent", mobileNumber: "", category: "other", priority: "medium", complaintDetails: "", assignedTo: "", complaintDate: new Date().toISOString().slice(0, 10), resolutionDate: "", status: "open", remarks: "" };

const ACTION_META: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  status_changed: { icon: <ArrowRightLeft size={13} />, color: "#6366f1", label: "Status Changed" },
  note_added:     { icon: <MessageSquare size={13} />, color: "#0284c7", label: "Note Added" },
  assigned:       { icon: <UserCheck size={13} />, color: "#059669", label: "Assigned" },
  resolved:       { icon: <CheckCircle2 size={13} />, color: "#16a34a", label: "Resolved" },
  escalated:      { icon: <Flag size={13} />, color: "#dc2626", label: "Escalated" },
};

function PriorityBadge({ priority }: { priority: string }) {
  const [bg, color] = PRIORITIES[priority] ?? ["#f3f4f6", "#6b7280"];
  return <span style={{ background: bg, color, borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 700, textTransform: "capitalize" }}>{priority}</span>;
}

function StatusBadge({ status }: { status: string }) {
  const [bg, color, label] = STATUSES[status] ?? ["#f3f4f6", "#6b7280", status];
  return <span style={{ background: bg, color, borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 700 }}>{label}</span>;
}

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }) +
    " · " + d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

// ── History Timeline Modal ────────────────────────────────────────────────────
function HistoryModal({ complaint, onClose, onStatusChange }: { complaint: Complaint; onClose: () => void; onStatusChange: (c: Complaint) => void }) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [addNote, setAddNote] = useState(false);
  const [noteForm, setNoteForm] = useState({ action: "note_added", note: "", performedBy: "", newStatus: "" });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  function loadHistory() {
    setLoading(true);
    fetch(`/api/front-desk/complaints/${complaint.id}/history`)
      .then(r => r.json()).then(setHistory).catch(console.error).finally(() => setLoading(false));
  }

  useEffect(() => { loadHistory(); }, [complaint.id]);

  async function addStep() {
    if (!noteForm.note.trim()) { toast({ title: "Note is required", variant: "destructive" }); return; }
    if (noteForm.action === "status_changed" && !noteForm.newStatus) { toast({ title: "Select the new status", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const r = await fetch(`/api/front-desk/complaints/${complaint.id}/history`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: noteForm.action,
          note: noteForm.note,
          performedBy: noteForm.performedBy || null,
          newStatus: noteForm.action === "status_changed" ? noteForm.newStatus : null,
        }),
      });
      if (!r.ok) throw new Error(await r.text());
      toast({ title: "Step added" });
      setNoteForm({ action: "note_added", note: "", performedBy: "", newStatus: "" });
      setAddNote(false);
      loadHistory();
      // If status changed, update parent list
      if (noteForm.action === "status_changed" && noteForm.newStatus) {
        onStatusChange({ ...complaint, status: noteForm.newStatus });
      }
    } catch (e) {
      toast({ title: "Error", description: String(e), variant: "destructive" });
    } finally { setSaving(false); }
  }

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1100, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
      onClick={onClose}>
      <div style={{ background: "#fff", borderRadius: 12, width: "100%", maxWidth: 560, maxHeight: "90vh", display: "flex", flexDirection: "column", boxShadow: "0 20px 60px rgba(0,0,0,0.25)" }}
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={{ padding: "14px 20px", borderBottom: "1px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: "#111827" }}>Resolution History</div>
            <div style={{ fontSize: 12, color: "#6b7280", marginTop: 1 }}>
              {complaint.complaintNumber} · {complaint.complainantName}
              <span style={{ marginLeft: 8 }}><StatusBadge status={complaint.status} /></span>
            </div>
          </div>
          <button onClick={onClose} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#6b7280" }}><X size={18} /></button>
        </div>

        {/* Timeline */}
        <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
          {loading ? (
            <div style={{ textAlign: "center", color: "#9ca3af", padding: 40 }}>Loading history…</div>
          ) : history.length === 0 ? (
            <div style={{ textAlign: "center", color: "#9ca3af", padding: 40 }}>No history yet.</div>
          ) : (
            <div style={{ position: "relative" }}>
              {/* Vertical line */}
              <div style={{ position: "absolute", left: 16, top: 20, bottom: 20, width: 2, background: "#e5e7eb" }} />
              <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
                {[...history].reverse().map((entry, idx) => {
                  const meta = ACTION_META[entry.action] ?? { icon: <Clock size={13} />, color: "#6b7280", label: entry.action };
                  const isLast = idx === history.length - 1;
                  return (
                    <div key={entry.id} style={{ display: "flex", gap: 16, paddingBottom: isLast ? 0 : 24 }}>
                      {/* Icon dot */}
                      <div style={{ flexShrink: 0, width: 32, height: 32, borderRadius: "50%", background: meta.color + "20", border: `2px solid ${meta.color}`, display: "flex", alignItems: "center", justifyContent: "center", color: meta.color, zIndex: 1, position: "relative" }}>
                        {meta.icon}
                      </div>
                      {/* Content */}
                      <div style={{ flex: 1, paddingTop: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: meta.color }}>{meta.label}</span>
                          {entry.action === "status_changed" && entry.previousStatus && entry.newStatus && (
                            <span style={{ fontSize: 11, color: "#6b7280", display: "flex", alignItems: "center", gap: 4 }}>
                              <StatusBadge status={entry.previousStatus} />
                              <ChevronRight size={11} />
                              <StatusBadge status={entry.newStatus} />
                            </span>
                          )}
                          {entry.action === "status_changed" && !entry.previousStatus && entry.newStatus && (
                            <StatusBadge status={entry.newStatus} />
                          )}
                        </div>
                        {entry.note && (
                          <p style={{ margin: "4px 0 0", fontSize: 13, color: "#374151", lineHeight: 1.5 }}>{entry.note}</p>
                        )}
                        <div style={{ display: "flex", gap: 12, marginTop: 4 }}>
                          <span style={{ fontSize: 11, color: "#9ca3af" }}>{formatDateTime(entry.createdAt)}</span>
                          {entry.performedBy && (
                            <span style={{ fontSize: 11, color: "#6b7280", fontWeight: 600 }}>by {entry.performedBy}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Add Step */}
        <div style={{ borderTop: "1px solid #e5e7eb", padding: "14px 20px", flexShrink: 0 }}>
          {!addNote ? (
            <Button size="sm" className="gap-1.5 bg-[#1e3a5f] hover:bg-[#16305a] w-full" onClick={() => setAddNote(true)}>
              <Plus size={13} /> Add Resolution Step
            </Button>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: "#374151", display: "block", marginBottom: 3 }}>Step Type</label>
                  <select value={noteForm.action} onChange={e => setNoteForm(f => ({ ...f, action: e.target.value }))}
                    style={{ width: "100%", height: 34, border: "1px solid #e5e7eb", borderRadius: 6, padding: "0 8px", fontSize: 12, background: "#fff" }}>
                    <option value="note_added">Add Note</option>
                    <option value="status_changed">Change Status</option>
                    <option value="assigned">Assigned</option>
                    <option value="escalated">Escalated</option>
                    <option value="resolved">Mark Resolved</option>
                  </select>
                </div>
                {noteForm.action === "status_changed" ? (
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600, color: "#374151", display: "block", marginBottom: 3 }}>New Status</label>
                    <select value={noteForm.newStatus} onChange={e => setNoteForm(f => ({ ...f, newStatus: e.target.value }))}
                      style={{ width: "100%", height: 34, border: "1px solid #e5e7eb", borderRadius: 6, padding: "0 8px", fontSize: 12, background: "#fff" }}>
                      <option value="">Select status…</option>
                      {Object.entries(STATUSES).map(([s, [,, l]]) => <option key={s} value={s}>{l}</option>)}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600, color: "#374151", display: "block", marginBottom: 3 }}>Performed By</label>
                    <Input value={noteForm.performedBy} onChange={e => setNoteForm(f => ({ ...f, performedBy: e.target.value }))}
                      placeholder="Name (optional)" className="h-[34px] text-xs" />
                  </div>
                )}
              </div>
              {noteForm.action === "status_changed" && (
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: "#374151", display: "block", marginBottom: 3 }}>Performed By</label>
                  <Input value={noteForm.performedBy} onChange={e => setNoteForm(f => ({ ...f, performedBy: e.target.value }))}
                    placeholder="Name (optional)" className="h-[34px] text-xs" />
                </div>
              )}
              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: "#374151", display: "block", marginBottom: 3 }}>Note / Description <span style={{ color: "#ef4444" }}>*</span></label>
                <textarea value={noteForm.note} onChange={e => setNoteForm(f => ({ ...f, note: e.target.value }))} rows={2}
                  placeholder="Describe what was done, decided, or communicated…"
                  style={{ width: "100%", border: "1px solid #e5e7eb", borderRadius: 6, padding: "6px 10px", fontSize: 13, resize: "vertical" }} />
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <Button variant="outline" size="sm" onClick={() => { setAddNote(false); setNoteForm({ action: "note_added", note: "", performedBy: "", newStatus: "" }); }}>Cancel</Button>
                <Button size="sm" className="bg-[#1e3a5f] hover:bg-[#16305a]" onClick={addStep} disabled={saving}>{saving ? "Saving…" : "Save Step"}</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main Complaints Page ──────────────────────────────────────────────────────
export default function ComplaintsPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Complaint | null>(null);
  const [form, setForm] = useState<Partial<Complaint>>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [historyFor, setHistoryFor] = useState<Complaint | null>(null);
  const { toast } = useToast();

  function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (categoryFilter) params.set("category", categoryFilter);
    if (priorityFilter) params.set("priority", priorityFilter);
    if (search) params.set("search", search);
    fetch(`/api/front-desk/complaints?${params}`)
      .then(r => r.json()).then(setComplaints).catch(console.error).finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, [statusFilter, categoryFilter, priorityFilter, search]);

  function openNew() { setForm({ ...EMPTY }); setEditing(null); setShowForm(true); }
  function openEdit(v: Complaint) { setForm({ ...v }); setEditing(v); setShowForm(true); }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY); }
  const f = (k: keyof Complaint, val: string) => setForm(p => ({ ...p, [k]: val }));

  async function save() {
    if (!form.complainantName?.trim()) { toast({ title: "Complainant name is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const url = editing ? `/api/front-desk/complaints/${editing.id}` : "/api/front-desk/complaints";
      const r = await fetch(url, { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!r.ok) throw new Error(await r.text());
      toast({ title: editing ? "Complaint updated" : "Complaint logged" });
      closeForm(); load();
    } catch (e) { toast({ title: "Error", description: String(e), variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function updateStatus(v: Complaint, status: string) {
    const r = await fetch(`/api/front-desk/complaints/${v.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, ...(status === "resolved" || status === "closed" ? { resolutionDate: new Date().toISOString().slice(0, 10) } : {}) }) });
    if (r.ok) { toast({ title: "Status updated" }); load(); }
  }

  async function del(v: Complaint) {
    if (!confirm(`Delete complaint ${v.complaintNumber ?? ""}?`)) return;
    await fetch(`/api/front-desk/complaints/${v.id}`, { method: "DELETE" });
    toast({ title: "Deleted" }); load();
  }

  function handleStatusChangeFromHistory(updated: Complaint) {
    setComplaints(cs => cs.map(c => c.id === updated.id ? { ...c, status: updated.status } : c));
    if (historyFor?.id === updated.id) setHistoryFor(updated);
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-lg font-bold text-gray-900">Complaints Management</h3>
          <p className="text-sm text-muted-foreground">{complaints.length} complaint{complaints.length !== 1 ? "s" : ""} found</p>
        </div>
        <Button size="sm" className="gap-1.5 bg-[#1e3a5f] hover:bg-[#16305a]" onClick={openNew}>
          <Plus size={14} /> Log Complaint
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        {[
          { label: "All Statuses", value: statusFilter, set: setStatusFilter, options: Object.entries(STATUSES).map(([v, [, , l]]) => [v, l]) },
          { label: "All Categories", value: categoryFilter, set: setCategoryFilter, options: CATEGORIES.map(c => [c, CAT_LABELS[c]]) },
          { label: "All Priorities", value: priorityFilter, set: setPriorityFilter, options: [["low","Low"],["medium","Medium"],["high","High"],["urgent","Urgent"]] },
        ].map(({ label, value, set, options }) => (
          <select key={label} value={value} onChange={e => set(e.target.value)}
            style={{ height: 36, border: "1px solid #e5e7eb", borderRadius: 6, padding: "0 10px", fontSize: 13, background: "#fff", minWidth: 140 }}>
            <option value="">{label}</option>
            {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        ))}
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search name, complaint #…" value={search} onChange={e => setSearch(e.target.value)} className="h-9 pl-8 text-sm" />
        </div>
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden bg-white">
        <table className="w-full text-sm">
          <thead style={{ background: "#f9fafb", borderBottom: "1px solid #e5e7eb" }}>
            <tr>
              {["#", "Complaint #", "Complainant", "Category", "Priority", "Assigned To", "Date", "Status", ""].map(h => (
                <th key={h} style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#6b7280", textTransform: "uppercase", whiteSpace: "nowrap" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} style={{ padding: 32, textAlign: "center", color: "#9ca3af" }}>Loading…</td></tr>
            ) : complaints.length === 0 ? (
              <tr><td colSpan={9} style={{ padding: 32, textAlign: "center", color: "#9ca3af" }}>No complaints found.</td></tr>
            ) : complaints.map((v, i) => {
              const [sbg, sc] = STATUSES[v.status] ?? ["#f3f4f6", "#6b7280"];
              return (
                <tr key={v.id} style={{ borderBottom: "1px solid #f3f4f6", background: i % 2 === 0 ? "#fff" : "#f9fafb" }}>
                  <td style={{ padding: "8px 12px", color: "#6b7280" }}>{i + 1}</td>
                  <td style={{ padding: "8px 12px", fontWeight: 600, color: "#1e3a5f", fontSize: 12 }}>{v.complaintNumber ?? "—"}</td>
                  <td style={{ padding: "8px 12px" }}>
                    <div style={{ fontWeight: 600, color: "#111827" }}>{v.complainantName}</div>
                    <div style={{ fontSize: 11, color: "#6b7280", textTransform: "capitalize" }}>{v.complainantType}{v.mobileNumber ? ` · ${v.mobileNumber}` : ""}</div>
                  </td>
                  <td style={{ padding: "8px 12px", color: "#374151", fontSize: 12 }}>{CAT_LABELS[v.category] ?? v.category}</td>
                  <td style={{ padding: "8px 12px" }}><PriorityBadge priority={v.priority} /></td>
                  <td style={{ padding: "8px 12px", color: "#374151", fontSize: 12 }}>{v.assignedTo ?? "—"}</td>
                  <td style={{ padding: "8px 12px", color: "#374151", fontSize: 12 }}>{v.complaintDate}</td>
                  <td style={{ padding: "8px 12px" }}>
                    <select value={v.status} onChange={e => updateStatus(v, e.target.value)}
                      style={{ border: "1px solid #e5e7eb", borderRadius: 6, padding: "2px 8px", fontSize: 12, background: sbg, color: sc, cursor: "pointer", fontWeight: 600 }}>
                      {Object.entries(STATUSES).map(([s, [,, l]]) => <option key={s} value={s}>{l}</option>)}
                    </select>
                  </td>
                  <td style={{ padding: "8px 12px" }}>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button title="Resolution History" onClick={() => setHistoryFor(v)}
                        style={{ padding: 4, border: "none", background: "transparent", cursor: "pointer", color: "#6366f1" }}><History size={14} /></button>
                      <button title="Edit" onClick={() => openEdit(v)}
                        style={{ padding: 4, border: "none", background: "transparent", cursor: "pointer", color: "#6b7280" }}><Edit2 size={14} /></button>
                      <button title="Delete" onClick={() => del(v)}
                        style={{ padding: 4, border: "none", background: "transparent", cursor: "pointer", color: "#ef4444" }}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* History Modal */}
      {historyFor && (
        <HistoryModal
          complaint={historyFor}
          onClose={() => setHistoryFor(null)}
          onStatusChange={handleStatusChangeFromHistory}
        />
      )}

      {/* Form Modal */}
      {showForm && (
        <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
          onClick={closeForm}>
          <div style={{ background: "#fff", borderRadius: 12, width: "100%", maxWidth: 700, maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.25)" }}
            onClick={e => e.stopPropagation()}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, fontSize: 15, color: "#111827" }}>{editing ? "Edit Complaint" : "Log New Complaint"}</span>
              <button onClick={closeForm} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#6b7280" }}><X size={18} /></button>
            </div>
            <div style={{ padding: 20 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                {[["complainantName","Complainant Name *","text"],["mobileNumber","Mobile Number","text"],["assignedTo","Assigned To","text"],["complaintDate","Complaint Date *","date"],["resolutionDate","Resolution Date","date"]].map(([k, label, type]) => (
                  <div key={k}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 }}>{label}</label>
                    <Input type={type} value={(form as any)[k] ?? ""} onChange={e => f(k as keyof Complaint, e.target.value)} className="h-9 text-sm" />
                  </div>
                ))}
                {[
                  { k: "complainantType", label: "Complainant Type", opts: [["parent","Parent"],["student","Student"],["staff","Staff"]] },
                  { k: "category", label: "Category", opts: CATEGORIES.map(c => [c, CAT_LABELS[c]]) },
                  { k: "priority", label: "Priority", opts: [["low","Low"],["medium","Medium"],["high","High"],["urgent","Urgent"]] },
                  { k: "status", label: "Status", opts: Object.entries(STATUSES).map(([s,[,,l]]) => [s,l]) },
                ].map(({ k, label, opts }) => (
                  <div key={k}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 }}>{label}</label>
                    <select value={(form as any)[k] ?? ""} onChange={e => f(k as keyof Complaint, e.target.value)}
                      style={{ width: "100%", height: 36, border: "1px solid #e5e7eb", borderRadius: 6, padding: "0 10px", fontSize: 13, background: "#fff" }}>
                      {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 14 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 }}>Complaint Details</label>
                <textarea value={form.complaintDetails ?? ""} onChange={e => f("complaintDetails", e.target.value)} rows={3}
                  style={{ width: "100%", border: "1px solid #e5e7eb", borderRadius: 6, padding: "8px 10px", fontSize: 13, resize: "vertical" }} />
              </div>
              <div style={{ marginTop: 14 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 }}>Remarks</label>
                <textarea value={form.remarks ?? ""} onChange={e => f("remarks", e.target.value)} rows={2}
                  style={{ width: "100%", border: "1px solid #e5e7eb", borderRadius: 6, padding: "8px 10px", fontSize: 13, resize: "vertical" }} />
              </div>
            </div>
            <div style={{ padding: "12px 20px", borderTop: "1px solid #e5e7eb", display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <Button variant="outline" size="sm" onClick={closeForm}>Cancel</Button>
              <Button size="sm" className="bg-[#1e3a5f] hover:bg-[#16305a]" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
