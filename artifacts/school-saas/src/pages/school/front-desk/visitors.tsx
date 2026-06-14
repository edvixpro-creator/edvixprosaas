import { useState, useEffect, useRef } from "react";
import { Plus, Search, X, Edit2, Trash2, LogOut, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

interface Visitor {
  id: string; schoolId: string; visitorName: string; fatherName: string | null;
  cnic: string | null; mobileNumber: string | null; email: string | null; address: string | null;
  visitDate: string; purposeOfVisit: string | null; personToMeet: string | null;
  vehicleNumber: string | null; photoUrl: string | null; checkInTime: string | null;
  checkOutTime: string | null; status: string; remarks: string | null;
  createdAt: string; updatedAt: string;
}

const PURPOSES = ["Official Meeting", "Parent Meeting", "Interview", "Delivery", "Maintenance", "Inquiry", "Other"];
const EMPTY: Partial<Visitor> = { visitorName: "", fatherName: "", cnic: "", mobileNumber: "", email: "", address: "", visitDate: new Date().toISOString().slice(0, 10), purposeOfVisit: "", personToMeet: "", vehicleNumber: "", checkInTime: new Date().toTimeString().slice(0, 5), checkOutTime: "", status: "checked_in", remarks: "" };

function statusBadge(status: string) {
  const map: Record<string, [string, string]> = {
    checked_in: ["#dcfce7", "#16a34a"],
    checked_out: ["#f3f4f6", "#6b7280"],
  };
  const [bg, color] = map[status] ?? ["#f3f4f6", "#6b7280"];
  return <span style={{ background: bg, color, borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 600 }}>{status === "checked_in" ? "Checked In" : "Checked Out"}</span>;
}

export default function VisitorsPage() {
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().slice(0, 10));
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Visitor | null>(null);
  const [form, setForm] = useState<Partial<Visitor>>(EMPTY);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (dateFilter) params.set("date", dateFilter);
    if (search) params.set("search", search);
    fetch(`/api/front-desk/visitors?${params}`)
      .then(r => r.json()).then(setVisitors).catch(console.error).finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, [dateFilter, search]);

  function openNew() { setForm({ ...EMPTY }); setEditing(null); setShowForm(true); }
  function openEdit(v: Visitor) { setForm({ ...v }); setEditing(v); setShowForm(true); }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY); }

  async function save() {
    if (!form.visitorName?.trim()) { toast({ title: "Visitor name is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const url = editing ? `/api/front-desk/visitors/${editing.id}` : "/api/front-desk/visitors";
      const method = editing ? "PATCH" : "POST";
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!r.ok) throw new Error(await r.text());
      toast({ title: editing ? "Visitor updated" : "Visitor registered" });
      closeForm(); load();
    } catch (e) { toast({ title: "Error", description: String(e), variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function checkout(v: Visitor) {
    const r = await fetch(`/api/front-desk/visitors/${v.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "checked_out", checkOutTime: new Date().toTimeString().slice(0, 5) }) });
    if (r.ok) { toast({ title: "Checked out" }); load(); }
  }

  async function del(v: Visitor) {
    if (!confirm(`Delete ${v.visitorName}?`)) return;
    await fetch(`/api/front-desk/visitors/${v.id}`, { method: "DELETE" });
    toast({ title: "Deleted" }); load();
  }

  const f = (k: keyof Visitor, val: string) => setForm(p => ({ ...p, [k]: val }));

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-lg font-bold text-gray-900">Visitor Register</h3>
          <p className="text-sm text-muted-foreground">{visitors.length} visitor{visitors.length !== 1 ? "s" : ""} found</p>
        </div>
        <Button size="sm" className="gap-1.5 bg-[#1e3a5f] hover:bg-[#16305a]" onClick={openNew}>
          <Plus size={14} /> Register Visitor
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <Input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="h-9 w-44 text-sm" />
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search name, CNIC, mobile…" value={search} onChange={e => setSearch(e.target.value)} className="h-9 pl-8 text-sm" />
        </div>
        {dateFilter && <Button variant="ghost" size="sm" className="h-9" onClick={() => setDateFilter("")}>All Dates</Button>}
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden bg-white">
        <table className="w-full text-sm">
          <thead style={{ background: "#f9fafb", borderBottom: "1px solid #e5e7eb" }}>
            <tr>
              {["#", "Visitor", "CNIC / Mobile", "Purpose", "Meeting With", "Check In", "Check Out", "Status", ""].map(h => (
                <th key={h} style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#6b7280", textTransform: "uppercase", whiteSpace: "nowrap" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} style={{ padding: 32, textAlign: "center", color: "#9ca3af" }}>Loading…</td></tr>
            ) : visitors.length === 0 ? (
              <tr><td colSpan={9} style={{ padding: 32, textAlign: "center", color: "#9ca3af" }}>No visitors found.</td></tr>
            ) : visitors.map((v, i) => (
              <tr key={v.id} style={{ borderBottom: "1px solid #f3f4f6", background: i % 2 === 0 ? "#fff" : "#f9fafb" }}>
                <td style={{ padding: "8px 12px", color: "#6b7280" }}>{i + 1}</td>
                <td style={{ padding: "8px 12px" }}>
                  <div style={{ fontWeight: 600, color: "#111827" }}>{v.visitorName}</div>
                  {v.fatherName && <div style={{ fontSize: 11, color: "#6b7280" }}>S/O {v.fatherName}</div>}
                </td>
                <td style={{ padding: "8px 12px", color: "#374151", fontSize: 12 }}>
                  {v.cnic && <div>{v.cnic}</div>}
                  {v.mobileNumber && <div>{v.mobileNumber}</div>}
                </td>
                <td style={{ padding: "8px 12px", color: "#374151", fontSize: 12, maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.purposeOfVisit ?? "—"}</td>
                <td style={{ padding: "8px 12px", color: "#374151", fontSize: 12 }}>{v.personToMeet ?? "—"}</td>
                <td style={{ padding: "8px 12px", color: "#374151", fontSize: 12 }}>{v.checkInTime ?? "—"}</td>
                <td style={{ padding: "8px 12px", color: "#374151", fontSize: 12 }}>{v.checkOutTime ?? "—"}</td>
                <td style={{ padding: "8px 12px" }}>{statusBadge(v.status)}</td>
                <td style={{ padding: "8px 12px" }}>
                  <div style={{ display: "flex", gap: 4 }}>
                    {v.status === "checked_in" && (
                      <button title="Check Out" onClick={() => checkout(v)} style={{ padding: 4, border: "none", background: "transparent", cursor: "pointer", color: "#16a34a" }}>
                        <LogOut size={14} />
                      </button>
                    )}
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
          <div style={{ background: "#fff", borderRadius: 12, width: "100%", maxWidth: 680, maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.25)" }}
            onClick={e => e.stopPropagation()}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, fontSize: 15, color: "#111827" }}>{editing ? "Edit Visitor" : "Register Visitor"}</span>
              <button onClick={closeForm} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#6b7280" }}><X size={18} /></button>
            </div>
            <div style={{ padding: 20 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                {[
                  ["visitorName", "Visitor Name *", "text"],
                  ["fatherName", "Father Name", "text"],
                  ["cnic", "CNIC", "text"],
                  ["mobileNumber", "Mobile Number", "text"],
                  ["email", "Email", "email"],
                  ["vehicleNumber", "Vehicle Number", "text"],
                  ["visitDate", "Visit Date *", "date"],
                  ["personToMeet", "Person to Meet", "text"],
                  ["checkInTime", "Check-In Time", "time"],
                  ["checkOutTime", "Check-Out Time", "time"],
                ].map(([k, label, type]) => (
                  <div key={k}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 }}>{label}</label>
                    <Input type={type} value={(form as any)[k] ?? ""} onChange={e => f(k as keyof Visitor, e.target.value)} className="h-9 text-sm" />
                  </div>
                ))}
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 }}>Purpose of Visit</label>
                  <select value={form.purposeOfVisit ?? ""} onChange={e => f("purposeOfVisit", e.target.value)}
                    style={{ width: "100%", height: 36, border: "1px solid #e5e7eb", borderRadius: 6, padding: "0 10px", fontSize: 13, background: "#fff" }}>
                    <option value="">Select…</option>
                    {PURPOSES.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 }}>Status</label>
                  <select value={form.status ?? "checked_in"} onChange={e => f("status", e.target.value)}
                    style={{ width: "100%", height: 36, border: "1px solid #e5e7eb", borderRadius: 6, padding: "0 10px", fontSize: 13, background: "#fff" }}>
                    <option value="checked_in">Checked In</option>
                    <option value="checked_out">Checked Out</option>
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
