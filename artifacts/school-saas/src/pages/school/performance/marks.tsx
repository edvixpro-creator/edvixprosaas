import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Save, ChevronDown, Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useListClasses, useListSubjects } from "@workspace/api-client-react";

interface Test {
  id: string; name: string; testType: string | null; date: string | null;
  classId: string | null; subjectId: string | null; maxMarks: number;
  className: string | null; subjectName: string | null;
  hasMarks: boolean; absentCount: number; marksStatus: "none" | "partial" | "has_absent" | "complete";
}
interface Entry { studentId: string; studentName: string; admissionNo: string | null; marks: number | null; grade: string | null; isAbsent: boolean; }
interface ResultData { test: Test; entries: Entry[]; }

const TEST_TYPES = ["class_test", "quiz", "assignment", "monthly_test", "mid_term", "final"];

function TestForm({ initial, onSave, onCancel, classes, subjects, tests = [] }: {
  initial?: Partial<Test>; onSave: (data: any) => void; onCancel: () => void;
  classes: any[]; subjects: any[]; tests?: Test[];
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [testType, setTestType] = useState(initial?.testType ?? "class_test");
  const [date, setDate] = useState(initial?.date ?? "");
  const [classId, setClassId] = useState(initial?.classId ?? "");
  function handleClassChange(v: string) { setClassId(v); setSubjectId(""); }
  const [subjectId, setSubjectId] = useState(initial?.subjectId ?? "");
  const [maxMarks, setMaxMarks] = useState(String(initial?.maxMarks ?? 100));


  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Label className="text-xs">Test Name *</Label>
          <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Chapter 3 Quiz" className="h-8 text-sm mt-1" />
        </div>
        <div>
          <Label className="text-xs">Test Type</Label>
          <Select value={testType} onValueChange={setTestType}>
            <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TEST_TYPES.map(t => <SelectItem key={t} value={t} className="text-xs">{t.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Date</Label>
          <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="h-8 text-sm mt-1" />
        </div>
        <div>
          <Label className="text-xs">Class</Label>
          <Select value={classId} onValueChange={handleClassChange}>
            <SelectTrigger className="h-8 text-xs mt-1"><SelectValue placeholder="All classes" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all" className="text-xs">All classes</SelectItem>
              {classes.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Subject</Label>
          <Select value={subjectId} onValueChange={setSubjectId}>
            <SelectTrigger className="h-8 text-xs mt-1"><SelectValue placeholder="Any subject" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_none" className="text-xs">Any subject</SelectItem>
              {(subjects as any[]).map((s: any) => <SelectItem key={s.id} value={s.id} className="text-xs">{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Max Marks</Label>
          <Input type="number" value={maxMarks} onChange={e => setMaxMarks(e.target.value)} className="h-8 text-sm mt-1" min={1} />
        </div>
      </div>
      <div className="flex gap-2 justify-end pt-1">
        <Button variant="outline" size="sm" onClick={onCancel} className="h-7 text-xs">Cancel</Button>
        <Button size="sm" onClick={() => onSave({
          name: name.trim(), testType, date: date || null,
          classId: classId && classId !== "_all" ? classId : null,
          subjectId: subjectId && subjectId !== "_none" ? subjectId : null,
          maxMarks: Number(maxMarks) || 100,
        })} disabled={!name.trim()} className="h-7 text-xs bg-[#1e3a5f] hover:bg-[#1e3a5f]/90">
          Save Test
        </Button>
      </div>
    </div>
  );
}

interface Section { id: string; classId: string; name: string; }

function todayStr() { return new Date().toISOString().slice(0, 10); }
function firstOfMonthStr() { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10); }

export default function MarksPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingTest, setEditingTest] = useState<Test | null>(null);
  const [localMarks, setLocalMarks] = useState<Record<string, string>>({});
  const [localAbsent, setLocalAbsent] = useState<Record<string, boolean>>({});

  // Filters
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterClassId, setFilterClassId] = useState("_all");
  const [filterSectionId, setFilterSectionId] = useState("_all");
  const [filterSubjectId, setFilterSubjectId] = useState("_all");
  const [filterFromDate, setFilterFromDate] = useState("");
  const [filterToDate, setFilterToDate] = useState("");

  const { data: classes = [] } = useListClasses();
  const { data: subjects = [] } = useListSubjects();
  const { data: sections = [] } = useQuery<Section[]>({
    queryKey: ["sections"],
    queryFn: () => fetch("/api/sections").then(r => r.json()),
  });

  const { data: tests = [], isLoading } = useQuery<Test[]>({
    queryKey: ["performance-tests"],
    queryFn: () => fetch("/api/performance-tests").then(r => r.json()),
  });

  const sectionMap = useMemo(() => new Map((sections as Section[]).map(s => [s.id, s])), [sections]);

  // Sections visible in dropdown (all, or filtered by selected class)
  const visibleSections = useMemo(() =>
    filterClassId === "_all"
      ? (sections as Section[])
      : (sections as Section[]).filter(s => s.classId === filterClassId),
    [sections, filterClassId]);

  const activeFilterCount = [
    filterClassId !== "_all",
    filterSectionId !== "_all",
    filterSubjectId !== "_all",
    !!filterFromDate,
    !!filterToDate,
  ].filter(Boolean).length;

  function clearFilters() {
    setFilterClassId("_all"); setFilterSectionId("_all");
    setFilterSubjectId("_all"); setFilterFromDate(""); setFilterToDate("");
    setSelectedTestId(null);
  }

  const filteredTests = useMemo(() => tests.filter(t => {
    if (filterClassId !== "_all" && t.classId !== filterClassId) return false;
    if (filterSectionId !== "_all") {
      const sec = sectionMap.get(filterSectionId);
      if (sec && t.classId !== sec.classId) return false;
    }
    if (filterSubjectId !== "_all" && t.subjectId !== filterSubjectId) return false;
    if (filterFromDate && t.date && t.date < filterFromDate) return false;
    if (filterToDate && t.date && t.date > filterToDate) return false;
    return true;
  }), [tests, filterClassId, filterSectionId, filterSubjectId, filterFromDate, filterToDate, sectionMap]);

  const { data: resultData, isLoading: loadingResults } = useQuery<ResultData>({
    queryKey: ["performance-results", selectedTestId],
    queryFn: () => fetch(`/api/performance-results?testId=${selectedTestId}`).then(r => r.json()),
    enabled: !!selectedTestId,
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => fetch("/api/performance-tests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["performance-tests"] }); qc.invalidateQueries({ queryKey: ["performance-analytics"] }); setShowForm(false); toast({ title: "Test created" }); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: any) => fetch(`/api/performance-tests/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["performance-tests"] }); setEditingTest(null); toast({ title: "Test updated" }); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => fetch(`/api/performance-tests/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["performance-tests"] }); qc.invalidateQueries({ queryKey: ["performance-analytics"] }); if (selectedTestId) setSelectedTestId(null); toast({ title: "Test deleted" }); },
  });

  const bulkSaveMutation = useMutation({
    mutationFn: (payload: any) => fetch("/api/performance-results/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["performance-results", selectedTestId] }); qc.invalidateQueries({ queryKey: ["performance-analytics"] }); toast({ title: "Marks saved successfully" }); },
  });

  function handleSaveMarks() {
    if (!selectedTestId || !resultData) return;
    const exceeded = resultData.entries.filter(e => {
      if (localAbsent[e.studentId]) return false;
      const v = parseFloat(localMarks[e.studentId] ?? "");
      return !isNaN(v) && v > resultData.test.maxMarks;
    });
    if (exceeded.length > 0) {
      toast({
        title: "Marks exceed maximum",
        description: `${exceeded.map(e => e.studentName).join(", ")} ${exceeded.length === 1 ? "has" : "have"} marks above the maximum of ${resultData.test.maxMarks}. Please correct before saving.`,
        variant: "destructive",
      });
      return;
    }
    const entries = resultData.entries.map(e => ({
      studentId: e.studentId,
      marks: localAbsent[e.studentId] ? null : (localMarks[e.studentId] !== undefined ? Number(localMarks[e.studentId]) || null : e.marks),
      isAbsent: localAbsent[e.studentId] ?? e.isAbsent,
      grade: e.grade, remarks: e.remarks,
    }));
    bulkSaveMutation.mutate({ testId: selectedTestId, entries });
  }

  function initLocalState(entries: Entry[]) {
    const m: Record<string, string> = {};
    const a: Record<string, boolean> = {};
    entries.forEach(e => { m[e.studentId] = e.marks != null ? String(e.marks) : ""; a[e.studentId] = e.isAbsent; });
    setLocalMarks(m); setLocalAbsent(a);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Performance Marks</h2>
          <p className="text-sm text-muted-foreground">Create tests and enter student marks</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(true)} className="bg-[#1e3a5f] hover:bg-[#1e3a5f]/90 text-xs h-8">
          <Plus size={13} className="mr-1" /> Add new Term
        </Button>
      </div>

      {showForm && (
        <TestForm
          classes={classes as any[]} subjects={subjects as any[]} tests={tests}
          onSave={data => createMutation.mutate(data)}
          onCancel={() => setShowForm(false)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1 space-y-2">
          {/* Filter bar */}
          <div className="flex items-center gap-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex-1">Tests ({filteredTests.length})</p>
            <button
              onClick={() => setFilterOpen(v => !v)}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border transition-colors ${filterOpen || activeFilterCount > 0 ? "bg-[#1e3a5f] text-white border-[#1e3a5f]" : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"}`}
            >
              <Filter size={11} />
              Filter
              {activeFilterCount > 0 && <span className="bg-white text-[#1e3a5f] rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold ml-0.5">{activeFilterCount}</span>}
            </button>
            {activeFilterCount > 0 && (
              <button onClick={clearFilters} className="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors" title="Clear filters">
                <X size={13} />
              </button>
            )}
          </div>

          {filterOpen && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[10px] font-semibold text-gray-500 uppercase mb-1">Class</p>
                  <Select value={filterClassId} onValueChange={v => { setFilterClassId(v); setFilterSectionId("_all"); setSelectedTestId(null); }}>
                    <SelectTrigger className="h-7 text-xs"><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_all" className="text-xs">All classes</SelectItem>
                      {(classes as any[]).map((c: any) => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-gray-500 uppercase mb-1">Section</p>
                  <Select value={filterSectionId} onValueChange={v => { setFilterSectionId(v); setSelectedTestId(null); }}>
                    <SelectTrigger className="h-7 text-xs"><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_all" className="text-xs">All sections</SelectItem>
                      {visibleSections.map(s => <SelectItem key={s.id} value={s.id} className="text-xs">{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-semibold text-gray-500 uppercase mb-1">Subject</p>
                <Select value={filterSubjectId} onValueChange={v => { setFilterSubjectId(v); setSelectedTestId(null); }}>
                  <SelectTrigger className="h-7 text-xs"><SelectValue placeholder="All subjects" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_all" className="text-xs">All subjects</SelectItem>
                    {(subjects as any[]).map((s: any) => <SelectItem key={s.id} value={s.id} className="text-xs">{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="text-[10px] font-semibold text-gray-500 uppercase mb-1">Date Range</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10px] text-gray-400 mb-0.5">From</p>
                    <Input type="date" value={filterFromDate} onChange={e => { setFilterFromDate(e.target.value); setSelectedTestId(null); }} className="h-7 text-xs" />
                  </div>
                  <div>
                    <p className="text-[10px] text-gray-400 mb-0.5">To</p>
                    <Input type="date" value={filterToDate} onChange={e => { setFilterToDate(e.target.value); setSelectedTestId(null); }} className="h-7 text-xs" />
                  </div>
                </div>
              </div>
            </div>
          )}
          {isLoading ? (
            <div className="space-y-2">{[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-lg animate-pulse" />)}</div>
          ) : filteredTests.length === 0 ? (
            <div className="text-center py-10 text-sm text-muted-foreground bg-white rounded-xl border border-dashed">
              {tests.length === 0 ? 'No tests yet. Click "New Test" to create one.' : "No tests for this class."}
            </div>
          ) : (
            filteredTests.map(t => (
              editingTest?.id === t.id ? (
                <TestForm
                  key={t.id}
                  initial={t}
                  classes={classes as any[]}
                  subjects={subjects as any[]}
                  tests={tests}
                  onSave={data => updateMutation.mutate({ id: t.id, data })}
                  onCancel={() => setEditingTest(null)}
                />
              ) : (
                <div
                  key={t.id}
                  onClick={() => { setSelectedTestId(t.id); initLocalState([]); }}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    selectedTestId === t.id
                      ? "border-[#1e3a5f] bg-[#1e3a5f]/5 shadow-sm"
                      : t.marksStatus === "complete"
                        ? "border-green-200 bg-green-50 hover:border-green-300"
                        : t.marksStatus === "has_absent"
                          ? "border-blue-200 bg-blue-50 hover:border-blue-300"
                          : t.marksStatus === "partial"
                            ? "border-yellow-200 bg-yellow-50 hover:border-yellow-300"
                            : "border-red-200 bg-red-50 hover:border-red-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-gray-800 truncate">{t.name}</p>
                        {t.marksStatus === "none" && <span className="shrink-0 text-[10px] font-semibold text-red-500 bg-red-100 rounded px-1.5 py-0.5 leading-none">No marks</span>}
                        {t.marksStatus === "partial" && <span className="shrink-0 text-[10px] font-semibold text-yellow-600 bg-yellow-100 rounded px-1.5 py-0.5 leading-none">Partial</span>}
                        {t.marksStatus === "has_absent" && <span className="shrink-0 text-[10px] font-semibold text-blue-600 bg-blue-100 rounded px-1.5 py-0.5 leading-none">{t.absentCount} Absent</span>}
                        {t.marksStatus === "complete" && <span className="shrink-0 text-[10px] font-semibold text-green-600 bg-green-100 rounded px-1.5 py-0.5 leading-none">Completed</span>}
                      </div>
                      <p className="text-xs text-muted-foreground">{t.className ?? "All classes"}{t.subjectName ? ` · ${t.subjectName}` : ""} · {t.date ?? "No date"}</p>
                      <p className="text-xs text-muted-foreground">Max: {t.maxMarks} · {(t.testType ?? "class_test").replace(/_/g, " ")}</p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={e => { e.stopPropagation(); setEditingTest(t); }} className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-[#1e3a5f]">
                        <Pencil size={12} />
                      </button>
                      <button onClick={e => { e.stopPropagation(); if (confirm("Delete this test and all its results?")) deleteMutation.mutate(t.id); }} className="p-1 hover:bg-red-50 rounded text-gray-400 hover:text-red-500">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            ))
          )}
        </div>

        <div className="lg:col-span-2">
          {!selectedTestId ? (
            <div className="h-full flex items-center justify-center bg-white border border-dashed border-gray-200 rounded-xl">
              <div className="text-center py-12">
                <ChevronDown size={32} className="mx-auto text-gray-300 mb-2" />
                <p className="text-sm text-muted-foreground">Select a test to enter marks</p>
              </div>
            </div>
          ) : loadingResults ? (
            <div className="space-y-2">{[...Array(6)].map((_, i) => <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />)}</div>
          ) : resultData ? (
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50">
                <div>
                  <p className="text-sm font-semibold text-gray-800">{resultData.test.name}</p>
                  <p className="text-xs text-muted-foreground">Max Marks: {resultData.test.maxMarks} · {resultData.entries.length} students</p>
                </div>
                <Button size="sm" onClick={handleSaveMarks} disabled={bulkSaveMutation.isPending} className="h-7 text-xs bg-[#1e3a5f] hover:bg-[#1e3a5f]/90">
                  <Save size={12} className="mr-1" /> {bulkSaveMutation.isPending ? "Saving…" : "Save Marks"}
                </Button>
              </div>
              {resultData.entries.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-8">No students found for this test's class</p>
              ) : (
                <div className="overflow-auto max-h-[calc(100vh-320px)]">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100 sticky top-0">
                      <tr>
                        <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">#</th>
                        <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Student</th>
                        <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Adm. No</th>
                        <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600">Marks /{resultData.test.maxMarks}</th>
                        <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600">Absent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {resultData.entries.map((e, idx) => {
                        const absent = localAbsent[e.studentId] ?? e.isAbsent;
                        return (
                          <tr key={e.studentId} className={`hover:bg-gray-50 ${absent ? "opacity-50" : ""}`}>
                            <td className="px-4 py-2 text-xs text-gray-400">{idx + 1}</td>
                            <td className="px-4 py-2 font-medium text-gray-800">{e.studentName}</td>
                            <td className="px-4 py-2 text-xs text-gray-500">{e.admissionNo ?? "—"}</td>
                            <td className="px-4 py-2 text-center">
                              {(() => {
                                const val = localMarks[e.studentId] !== undefined ? localMarks[e.studentId] : (e.marks != null ? String(e.marks) : "");
                                const num = parseFloat(val);
                                const exceeded = !isNaN(num) && num > resultData.test.maxMarks;
                                return (
                                <Input
                                  type="number"
                                  value={val}
                                  onChange={ev => {
                                    const v = ev.target.value;
                                    setLocalMarks(prev => ({ ...prev, [e.studentId]: v }));
                                    const n = parseFloat(v);
                                    if (!isNaN(n) && n > resultData.test.maxMarks) {
                                      toast({ title: "Exceeds maximum marks", description: `Max is ${resultData.test.maxMarks}`, variant: "destructive" });
                                    }
                                  }}
                                  disabled={absent}
                                  min={0} max={resultData.test.maxMarks}
                                  className={`h-7 text-xs text-center w-20 mx-auto ${exceeded ? "border-red-500 focus-visible:ring-red-400 bg-red-50" : ""}`}
                                  placeholder="—"
                                />
                                );
                              })()}
                            </td>
                            <td className="px-4 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={absent}
                                onChange={ev => setLocalAbsent(prev => ({ ...prev, [e.studentId]: ev.target.checked }))}
                                className="w-4 h-4 accent-[#1e3a5f]"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
