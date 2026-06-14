import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2, Plus, Copy, Printer, X, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

interface RemarkConfig {
  id: string; grade: string; markFrom: number; markUpto: number;
  icon: string; remarksComment: string; sortOrder: number;
}

const ICON_OPTIONS = ["👑","💎","✨","🕊️","⭐","⚙️","🌿","😢","💔","🤢","🏅","🎯","🔥","💪","🌟","📚","🎓","🌈","🚀","❤️"];

function ConfigRow({
  row, idx, onEdit, onDelete,
}: { row: RemarkConfig; idx: number; onEdit: (r: RemarkConfig) => void; onDelete: (id: string) => void }) {
  return (
    <tr className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
      <td className="px-4 py-3 text-center text-sm text-gray-600 font-medium">{idx + 1}</td>
      <td className="px-4 py-3 text-center">
        <span className="inline-flex items-center justify-center min-w-[44px] px-2 py-1 rounded font-bold text-sm bg-[#1e3a5f] text-white">
          {row.grade}
        </span>
      </td>
      <td className="px-4 py-3 text-center text-sm text-gray-700 font-semibold">{row.markFrom}</td>
      <td className="px-4 py-3 text-center text-sm text-gray-700 font-semibold">{row.markUpto}</td>
      <td className="px-4 py-3 text-center text-2xl">{row.icon}</td>
      <td className="px-4 py-3 text-center text-sm text-gray-700">{row.remarksComment}</td>
      <td className="px-4 py-3 text-center">
        <div className="flex items-center justify-center gap-1.5">
          <button
            onClick={() => onEdit(row)}
            className="w-7 h-7 rounded flex items-center justify-center bg-yellow-400 hover:bg-yellow-500 text-white transition-colors"
          >
            <Pencil size={13} />
          </button>
          <button
            onClick={() => onDelete(row.id)}
            className="w-7 h-7 rounded flex items-center justify-center bg-red-500 hover:bg-red-600 text-white transition-colors"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </td>
    </tr>
  );
}

function EditModal({
  row, onSave, onClose,
}: { row: Partial<RemarkConfig>; onSave: (data: Omit<RemarkConfig, "id" | "sortOrder">) => void; onClose: () => void }) {
  const [form, setForm] = useState({
    grade: row.grade ?? "",
    markFrom: row.markFrom ?? 0,
    markUpto: row.markUpto ?? 100,
    icon: row.icon ?? "⭐",
    remarksComment: row.remarksComment ?? "",
  });

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h3 className="font-bold text-gray-900">{row.id ? "Edit Remark" : "Add Remark"}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Grade *</label>
              <Input value={form.grade} onChange={e => setForm(p => ({ ...p, grade: e.target.value }))} placeholder="e.g. A+" className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Icon</label>
              <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto p-1 border rounded-md bg-gray-50">
                {ICON_OPTIONS.map(ic => (
                  <button key={ic} onClick={() => setForm(p => ({ ...p, icon: ic }))}
                    className={`text-lg w-8 h-8 rounded flex items-center justify-center transition-colors ${form.icon === ic ? "bg-[#1e3a5f] text-white" : "hover:bg-gray-200"}`}>
                    {ic}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Mark From</label>
              <Input type="number" min={0} max={100} value={form.markFrom}
                onChange={e => setForm(p => ({ ...p, markFrom: Number(e.target.value) }))} className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Mark Upto</label>
              <Input type="number" min={0} max={100} value={form.markUpto}
                onChange={e => setForm(p => ({ ...p, markUpto: Number(e.target.value) }))} className="h-9 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Remarks Comment *</label>
            <Input value={form.remarksComment} onChange={e => setForm(p => ({ ...p, remarksComment: e.target.value }))}
              placeholder="e.g. High Achiever" className="h-9 text-sm" />
          </div>
        </div>
        <div className="flex justify-end gap-2 px-5 py-4 border-t bg-gray-50 rounded-b-xl">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={() => onSave(form)}
            disabled={!form.grade.trim() || !form.remarksComment.trim()}
            className="bg-[#1e3a5f] hover:bg-[#1e3a5f]/90 text-white">
            <Check size={13} className="mr-1" /> Save
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function RemarksPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [filterText, setFilterText] = useState("");
  const [editRow, setEditRow] = useState<Partial<RemarkConfig> | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const { data: configs = [], isLoading } = useQuery<RemarkConfig[]>({
    queryKey: ["performance-remark-configs"],
    queryFn: () => fetch("/api/performance-remark-configs").then(r => r.json()),
  });

  const filtered = useMemo(() => {
    if (!filterText.trim()) return configs;
    const q = filterText.toLowerCase();
    return configs.filter(c =>
      c.grade.toLowerCase().includes(q) ||
      c.remarksComment.toLowerCase().includes(q)
    );
  }, [configs, filterText]);

  const createMutation = useMutation({
    mutationFn: (data: any) => fetch("/api/performance-remark-configs", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
    }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["performance-remark-configs"] }); toast({ title: "Remark added" }); setShowAdd(false); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => fetch(`/api/performance-remark-configs/${id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
    }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["performance-remark-configs"] }); toast({ title: "Remark updated" }); setEditRow(null); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => fetch(`/api/performance-remark-configs/${id}`, { method: "DELETE" }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["performance-remark-configs"] }); toast({ title: "Remark deleted" }); },
  });

  function handleSave(data: Omit<RemarkConfig, "id" | "sortOrder">) {
    if (editRow?.id) { updateMutation.mutate({ id: editRow.id, data }); }
    else { createMutation.mutate(data); }
  }

  function copyTable() {
    const rows = filtered.map((c, i) => `${i + 1}\t${c.grade}\t${c.markFrom}\t${c.markUpto}\t${c.icon}\t${c.remarksComment}`).join("\n");
    navigator.clipboard.writeText(`Sr#\tGrades\tMark From\tMark Upto\tIcon\tRemarks Comments\n${rows}`);
    toast({ title: "Copied to clipboard" });
  }

  function printTable() { window.print(); }

  const gradeList = configs.map(c => c.grade).join(", ");

  return (
    <div className="space-y-4">
      <div className="bg-[#1e3a5f] text-white px-5 py-3 rounded-xl flex items-center gap-3">
        <span className="text-lg">📊</span>
        <h2 className="font-bold text-base">
          Performance Remarks Management
          {configs.length > 0 && (
            <span className="font-normal text-blue-200 text-sm ml-2">( {gradeList} )</span>
          )}
        </h2>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={copyTable}>
              <Copy size={12} /> Copy
            </Button>
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={() => toast({ title: "Excel export coming soon" })}>
              <span className="text-green-600 font-bold text-[11px]">XLS</span> Excel
            </Button>
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={printTable}>
              <Printer size={12} /> Print
            </Button>
            <Button size="sm" className="h-8 text-xs gap-1.5 bg-[#1e3a5f] hover:bg-[#1e3a5f]/90 text-white" onClick={() => setShowAdd(true)}>
              <Plus size={12} /> Add Grade
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#1e3a5f]">Filter Rows:</span>
            <Input
              value={filterText}
              onChange={e => setFilterText(e.target.value)}
              placeholder="Search grade or remark…"
              className="h-8 text-xs w-48"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {["Sr#", "Grades", "Mark From", "Mark Upto", "Icon", "Remarks Comments", "Actions"].map(h => (
                  <th key={h} className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                [...Array(10)].map((_, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    {[...Array(7)].map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-6 bg-gray-100 rounded animate-pulse mx-auto w-16" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-gray-400">
                    {filterText ? "No grades match your filter." : "No remark configs yet."}
                  </td>
                </tr>
              ) : filtered.map((row, idx) => (
                <ConfigRow key={row.id} row={row} idx={idx}
                  onEdit={r => setEditRow(r)}
                  onDelete={id => deleteMutation.mutate(id)}
                />
              ))}
            </tbody>
          </table>
        </div>

        {configs.length > 0 && (
          <div className="px-4 py-2 border-t border-gray-100 bg-gray-50 text-xs text-gray-400 text-right">
            {filtered.length} of {configs.length} grades
          </div>
        )}
      </div>

      {(editRow || showAdd) && (
        <EditModal
          row={editRow ?? {}}
          onSave={handleSave}
          onClose={() => { setEditRow(null); setShowAdd(false); }}
        />
      )}
    </div>
  );
}
