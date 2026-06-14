import { useState, useEffect } from "react";
import { Plus, Search, X, Edit2, Trash2, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

interface Inquiry {
  id: string; schoolId: string; studentName: string; fatherName: string | null;
  mobileNumber: string | null; whatsappNumber: string | null; email: string | null;
  address: string | null; interestedClass: string | null; previousSchool: string | null;
  inquiryDate: string; inquirySource: string | null; followUpDate: string | null;
  counselorAssigned: string | null; status: string; remarks: string | null;
  createdAt: string; updatedAt: string;
}

const STATUSES: Record<string, [string, string]> = {
  new: ["#dbeafe", "#1d4ed8"],
  follow_up_pending: ["#fef3c7", "#d97706"],
  interested: ["#d1fae5", "#059669"],
  admission_confirmed: ["#dcfce7", "#16a34a"],
  not_interested: ["#fee2e2", "#dc2626"],
  closed: ["#f3f4f6", "#6b7280"],
};
const STATUS_LABELS: Record<string, string> = {
  new: "New", follow_up_pending: "Follow-Up Pending", interested: "Interested",
  admission_confirmed: "Admission Confirmed", not_interested: "Not Interested", closed: "Closed",
};

const SOURCES = ["Walk-In", "Phone Call", "WhatsApp", "Facebook", "Instagram", "Website", "Referral", "Other"];
const EMPTY: Partial<Inquiry> = { studentName: "", fatherName: "", mobileNumber: "", whatsappNumber: "", email: "", address: "", interestedClass: "", previousSchool: "", inquiryDate: new Date().toISOString().slice(0, 10), inquirySource: "", followUpDate: "", counselorAssigned: "", status: "new", remarks: "" };

function StatusBadge({ status }: { status: string }) {
  const [bg, color] = STATUSES[status] ?? ["#f3f4f6", "#6b7280"];
  return <span style={{ background: bg, color, borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 600, whiteSpace: "nowrap" }}>{STATUS_LABELS[status] ?? status}</span>;
}

export default function InquiriesPage() {
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Inquiry | null>(null);
  const [form, setForm] = useState<Partial<Inquiry>>(EMPTY);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (search) params.set("search", search);
    fetch(`/api/front-desk/inquiries?${params}`)
      .then(r => r.json()).then(setInquiries).catch(console.error).finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, [statusFilter, search]);

  function openNew() { setForm({ ...EMPTY }); setEditing(null); setShowForm(true); }
  function openEdit(v: Inquiry) { setForm({ ...v }); setEditing(v); setShowForm(true); }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY); }
  const f = (k: keyof Inquiry, val: string) => setForm(p => ({ ...p, [k]: val }));

  async function save() {
    if (!form.studentName?.trim()) { toast({ title: "Student name is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const url = editing ? `/api/front-desk/inquiries/${editing.id}` : "/api/front-desk/inquiries";
      const r = await fetch(url, { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!r.ok) throw new Error(await r.text());
      toast({ title: editing ? "Inquiry updated" : "Inquiry registered" });
      closeForm(); load();
    } catch (e) { toast({ title: "Error", description: String(e), variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function updateStatus(v: Inquiry, status: string) {
    const r = await fetch(`/api/front-desk/inquiries/${v.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    if (r.ok) { toast({ title: "Status updated" }); load(); }
  }

  async function del(v: Inquiry) {
    if (!confirm(`Delete inquiry for ${v.studentName}?`)) return;
    await fetch(`/api/front-desk/inquiries/${v.id}`, { method: "DELETE" });
    toast({ title: "Deleted" }); load();
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-lg font-bold text-gray-900">Admission Inquiries</h3>
          <p className="text-sm text-muted-foreground">{inquiries.length} inquir{inquiries.length !== 1 ? "ies" : "y"} found</p>
        </div>
        <Button size="sm" className="gap-1.5 bg-[#1e3a5f] hover:bg-[#16305a]" onClick={openNew}>
          <Plus size={14} /> New Inquiry
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          style={{ height: 36, border: "1px solid #e5e7eb", borderRadius: 6, padding: "0 10px", fontSize: 13, background: "#fff", minWidth: 160 }}>
          <option value="">All Statuses</option>
          {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search name, mobile, class…" value={search} onChange={e => setSearch(e.target.value)} className="h-9 pl-8 text-sm" />
        </div>
      </div>

      {/* Status Summary */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {Object.entries(STATUS_LABELS).map(([s, l]) => {
          const count = inquiries.filter(i => i.status === s).length;
          const [bg, color] = STATUSES[s];
          return (
            <button key={s} onClick={() => setStatusFilter(s === statusFilter ? "" : s)}
              style={{ background: s === statusFilter ? bg : "#f3f4f6", color: s === statusFilter ? color : "#6b7280", border: "none", borderRadius: 20, padding: "4px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
              {l}: {count}
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden bg-white">
        <table className="w-full text-sm">
          <thead style={{ background: "#f9fafb", borderBottom: "1px solid #e5e7eb" }}>
            <tr>
              {["#", "Student / Parent", "Contact", "Class", "Date / Source", "Follow-Up", "Status", ""].map(h => (
                <th key={h} style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#6b7280", textTransform: "uppercase", whiteSpace: "nowrap" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} style={{ padding: 32, textAlign: "center", color: "#9ca3af" }}>Loading…</td></tr>
            ) : inquiries.length === 0 ? (
              <tr><td colSpan={8} style={{ padding: 32, textAlign: "center", color: "#9ca3af" }}>No inquiries found.</td></tr>
            ) : inquiries.map((v, i) => (
              <tr key={v.id} style={{ borderBottom: "1px solid #f3f4f6", background: i % 2 === 0 ? "#fff" : "#f9fafb" }}>
                <td style={{ padding: "8px 12px", color: "#6b7280" }}>{i + 1}</td>
                <td style={{ padding: "8px 12px" }}>
                  <div style={{ fontWeight: 600, color: "#111827" }}>{v.studentName}</div>
                  {v.fatherName && <div style={{ fontSize: 11, color: "#6b7280" }}>F: {v.fatherName}</div>}
                </td>
                <td style={{ padding: "8px 12px", fontSize: 12 }}>
                  {v.mobileNumber && <div style={{ color: "#374151" }}>{v.mobileNumber}</div>}
                  {v.whatsappNumber && <div style={{ color: "#16a34a" }}>WA: {v.whatsappNumber}</div>}
                </td>
                <td style={{ padding: "8px 12px", color: "#374151", fontSize: 12 }}>{v.interestedClass ?? "—"}</td>
                <td style={{ padding: "8px 12px", fontSize: 12 }}>
                  <div style={{ color: "#374151" }}>{v.inquiryDate}</div>
                  {v.inquirySource && <div style={{ color: "#6b7280", fontSize: 11 }}>{v.inquirySource}</div>}
                </td>
                <td style={{ padding: "8px 12px", color: v.followUpDate ? "#d97706" : "#9ca3af", fontSize: 12, fontWeight: v.followUpDate ? 600 : 400 }}>{v.followUpDate ?? "—"}</td>
                <td style={{ padding: "8px 12px" }}>
                  <select value={v.status} onChange={e => updateStatus(v, e.target.value)}
                    style={{ border: "1px solid #e5e7eb", borderRadius: 6, padding: "2px 8px", fontSize: 12, background: "#fff", cursor: "pointer" }}>
                    {Object.entries(STATUS_LABELS).map(([s, l]) => <option key={s} value={s}>{l}</option>)}
                  </select>
                </td>
                <td style={{ padding: "8px 12px" }}>
                  <div style={{ display: "flex", gap: 4 }}>
                    <button title="Edit" onClick={() => openEdit(v)} style={{ padding: 4, border: "none", background: "transparent", cursor: "pointer", color: "#6b7280" }}><Edit2 size={14} /></button>
                    <button title="Delete" onClick={() => del(v)} style={{ padding: 4, border: "none", background: "transparent", cursor: "pointer", color: "#ef4444" }}><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
          onClick={closeForm}>
          <div style={{ background: "#fff", borderRadius: 12, width: "100%", maxWidth: 700, maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.25)" }}
            onClick={e => e.stopPropagation()}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, fontSize: 15, color: "#111827" }}>{editing ? "Edit Inquiry" : "New Admission Inquiry"}</span>
              <button onClick={closeForm} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#6b7280" }}><X size={18} /></button>
            </div>
            <div style={{ padding: 20 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                {[
                  ["studentName", "Student Name *", "text"],
                  ["fatherName", "Father Name", "text"],
                  ["mobileNumber", "Mobile Number", "text"],
                  ["whatsappNumber", "WhatsApp Number", "text"],
                  ["email", "Email", "email"],
                  ["interestedClass", "Interested Class", "text"],
                  ["previousSchool", "Previous School", "text"],
                  ["counselorAssigned", "Counselor Assigned", "text"],
                  ["inquiryDate", "Inquiry Date *", "date"],
                  ["followUpDate", "Follow-Up Date", "date"],
                ].map(([k, label, type]) => (
                  <div key={k}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 }}>{label}</label>
                    <Input type={type} value={(form as any)[k] ?? ""} onChange={e => f(k as keyof Inquiry, e.target.value)} className="h-9 text-sm" />
                  </div>
                ))}
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 }}>Inquiry Source</label>
                  <select value={form.inquirySource ?? ""} onChange={e => f("inquirySource", e.target.value)}
                    style={{ width: "100%", height: 36, border: "1px solid #e5e7eb", borderRadius: 6, padding: "0 10px", fontSize: 13, background: "#fff" }}>
                    <option value="">Select…</option>
                    {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 }}>Status</label>
                  <select value={form.status ?? "new"} onChange={e => f("status", e.target.value)}
                    style={{ width: "100%", height: 36, border: "1px solid #e5e7eb", borderRadius: 6, padding: "0 10px", fontSize: 13, background: "#fff" }}>
                    {Object.entries(STATUS_LABELS).map(([s, l]) => <option key={s} value={s}>{l}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ marginTop: 14 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 }}>Address</label>
                <textarea value={form.address ?? ""} onChange={e => f("address", e.target.value)} rows={2}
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
