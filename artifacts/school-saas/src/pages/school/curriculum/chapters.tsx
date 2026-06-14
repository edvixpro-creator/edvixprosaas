import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import {
  Plus, Pencil, Trash2, ChevronRight, ChevronDown,
  BookOpen, Tag, CheckCircle2, Clock, ArrowLeft,
  Lightbulb, Link2, BarChart2,
} from "lucide-react";

interface CurriculumMap { id: string; title: string; subjectName?: string; className?: string; totalPeriods: number; completedPeriods: number; }
interface Chapter { id: string; curriculumId: string; title: string; titleUrdu?: string | null; sequence: number; description?: string | null; estimatedPeriods: number; completedPeriods: number; status: string; }
interface Topic {
  id: string; chapterId: string; curriculumId: string; title: string; titleUrdu?: string | null;
  sequence: number; type: string; estimatedPeriods: number; status: string;
  learningOutcomes: string | null; description?: string | null; assessmentType?: string | null;
  progress: { id: string; classId: string; completedDate: string; periodsUsed: number; remarks: string | null }[];
}

const TOPIC_TYPES = ["theory","practical","activity","discussion","assessment"];
const CHAPTER_STATUSES = ["pending","in_progress","completed"];
const STATUS_COLOR: Record<string, string> = {
  pending: "bg-gray-100 text-gray-600", in_progress: "bg-blue-100 text-blue-700", completed: "bg-green-100 text-green-700",
};

export default function ChaptersPage({ map, onBack }: { map: CurriculumMap; onBack: () => void }) {
  const { toast } = useToast();
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Record<string, Topic[]>>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const [chDialog, setChDialog] = useState(false);
  const [editCh, setEditCh] = useState<Chapter | null>(null);
  const [chForm, setChForm] = useState<Partial<Chapter>>({});

  const [topicDialog, setTopicDialog] = useState(false);
  const [editTopic, setEditTopic] = useState<Topic | null>(null);
  const [topicForm, setTopicForm] = useState<Record<string, unknown>>({});
  const [activeChId, setActiveChId] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<string[]>([""]);
  const [saving, setSaving] = useState(false);

  const loadChapters = useCallback(() => {
    fetch(`/api/curriculum/maps/${map.id}/chapters`)
      .then(r => r.json()).then(setChapters).finally(() => setLoading(false));
  }, [map.id]);

  useEffect(() => { loadChapters(); }, [loadChapters]);

  const loadTopics = (chId: string) => {
    if (topics[chId]) return;
    fetch(`/api/curriculum/chapters/${chId}/topics`)
      .then(r => r.json())
      .then(t => setTopics(p => ({ ...p, [chId]: t })));
  };

  const toggleExpand = (chId: string) => {
    const next = new Set(expanded);
    if (next.has(chId)) { next.delete(chId); }
    else { next.add(chId); loadTopics(chId); }
    setExpanded(next);
  };

  // Chapter CRUD
  const openNewChapter = () => { setEditCh(null); setChForm({ sequence: chapters.length + 1, estimatedPeriods: 0 }); setChDialog(true); };
  const openEditChapter = (ch: Chapter) => { setEditCh(ch); setChForm(ch); setChDialog(true); };
  const saveChapter = async () => {
    if (!chForm.title) { toast({ variant: "destructive", title: "Title required" }); return; }
    setSaving(true);
    const url    = editCh ? `/api/curriculum/chapters/${editCh.id}` : `/api/curriculum/maps/${map.id}/chapters`;
    const method = editCh ? "PUT" : "POST";
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(chForm) });
    loadChapters();
    setChDialog(false);
    toast({ title: editCh ? "Chapter updated" : "Chapter added" });
    setSaving(false);
  };
  const deleteChapter = async (ch: Chapter) => {
    if (!confirm(`Delete chapter "${ch.title}"?`)) return;
    await fetch(`/api/curriculum/chapters/${ch.id}`, { method: "DELETE" });
    setChapters(p => p.filter(c => c.id !== ch.id));
    toast({ title: "Chapter deleted" });
  };

  // Topic CRUD
  const openNewTopic = (chId: string) => {
    setEditTopic(null); setActiveChId(chId);
    setTopicForm({ sequence: (topics[chId]?.length || 0) + 1, estimatedPeriods: 1, type: "theory" });
    setOutcomes([""]);
    setTopicDialog(true);
  };
  const openEditTopic = (t: Topic, chId: string) => {
    setEditTopic(t); setActiveChId(chId);
    setTopicForm(t);
    try { setOutcomes(JSON.parse(t.learningOutcomes || "[]")); } catch { setOutcomes([""]); }
    setTopicDialog(true);
  };
  const saveTopic = async () => {
    if (!topicForm.title) { toast({ variant: "destructive", title: "Title required" }); return; }
    setSaving(true);
    const body = {
      ...topicForm,
      curriculumId: map.id,
      learningOutcomes: outcomes.filter(Boolean),
    };
    const url    = editTopic ? `/api/curriculum/topics/${editTopic.id}` : `/api/curriculum/chapters/${activeChId}/topics`;
    const method = editTopic ? "PUT" : "POST";
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const refreshed = await fetch(`/api/curriculum/chapters/${activeChId}/topics`).then(r => r.json());
    setTopics(p => ({ ...p, [activeChId!]: refreshed }));
    setTopicDialog(false);
    toast({ title: editTopic ? "Topic updated" : "Topic added" });
    setSaving(false);
  };
  const deleteTopic = async (t: Topic, chId: string) => {
    if (!confirm(`Delete topic "${t.title}"?`)) return;
    await fetch(`/api/curriculum/topics/${t.id}`, { method: "DELETE" });
    setTopics(p => ({ ...p, [chId]: (p[chId] || []).filter(x => x.id !== t.id) }));
    toast({ title: "Topic deleted" });
  };

  const addOutcome = () => setOutcomes(p => [...p, ""]);
  const updateOutcome = (i: number, v: string) => setOutcomes(p => p.map((o, idx) => idx === i ? v : o));
  const removeOutcome = (i: number) => setOutcomes(p => p.filter((_, idx) => idx !== i));

  const completionPct = (ch: Chapter) => ch.estimatedPeriods > 0
    ? Math.round((ch.completedPeriods / ch.estimatedPeriods) * 100) : 0;

  if (loading) return <div className="p-6 space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>;

  return (
    <div className="p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1 text-gray-500 hover:text-gray-700 -ml-2">
          <ArrowLeft size={14} /> Back
        </Button>
        <div>
          <h2 className="text-xl font-bold text-gray-900">{map.title}</h2>
          <p className="text-xs text-gray-500">{map.subjectName} · {map.className}</p>
        </div>
      </div>

      {/* Progress bar */}
      <Card className="border-0 shadow-sm bg-indigo-50">
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-indigo-900">Overall Progress</span>
            <span className="text-sm font-bold text-indigo-700">
              {map.totalPeriods > 0 ? Math.round((map.completedPeriods / map.totalPeriods) * 100) : 0}%
            </span>
          </div>
          <Progress value={map.totalPeriods > 0 ? Math.round((map.completedPeriods / map.totalPeriods) * 100) : 0} className="h-2" />
          <p className="text-xs text-indigo-600 mt-1">{map.completedPeriods} of {map.totalPeriods} periods completed</p>
        </CardContent>
      </Card>

      {/* Chapters header */}
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-700">Chapters &amp; Topics</h3>
        <Button onClick={openNewChapter} size="sm" className="gap-1.5 bg-indigo-600 hover:bg-indigo-700">
          <Plus size={14} /> Add Chapter
        </Button>
      </div>

      {chapters.length === 0 && (
        <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-xl">
          <BookOpen size={36} className="text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No chapters yet</p>
          <Button onClick={openNewChapter} variant="outline" size="sm" className="mt-3 gap-1.5">
            <Plus size={14} /> Add First Chapter
          </Button>
        </div>
      )}

      {/* Chapter list */}
      <div className="space-y-3">
        {chapters.map(ch => (
          <Card key={ch.id} className="border-0 shadow-sm">
            {/* Chapter row */}
            <div className="flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-50 rounded-t-xl"
              onClick={() => toggleExpand(ch.id)}>
              <span className="w-6 h-6 flex items-center justify-center rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold">{ch.sequence}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900 text-sm">{ch.title}</span>
                  {ch.titleUrdu && <span className="text-xs text-gray-500" dir="rtl">{ch.titleUrdu}</span>}
                  <Badge className={`text-[10px] ${STATUS_COLOR[ch.status]}`}>{ch.status.replace("_", " ")}</Badge>
                </div>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="text-[10px] text-gray-500">{ch.estimatedPeriods} periods</span>
                  <div className="w-20 h-1 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-400 rounded-full" style={{ width: `${completionPct(ch)}%` }} />
                  </div>
                  <span className="text-[10px] text-gray-500">{completionPct(ch)}%</span>
                </div>
              </div>
              <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEditChapter(ch)}>
                  <Pencil size={11} className="text-gray-400" />
                </Button>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => deleteChapter(ch)}>
                  <Trash2 size={11} className="text-red-400" />
                </Button>
                {expanded.has(ch.id) ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
              </div>
            </div>

            {/* Topics list */}
            {expanded.has(ch.id) && (
              <div className="border-t border-gray-100">
                <div className="px-3 pt-2 pb-1 flex justify-end">
                  <Button size="sm" variant="ghost" className="gap-1 text-xs text-indigo-600 h-7" onClick={() => openNewTopic(ch.id)}>
                    <Plus size={12} /> Add Topic
                  </Button>
                </div>
                {!topics[ch.id] && <div className="px-4 pb-3 text-xs text-gray-400">Loading…</div>}
                {topics[ch.id]?.length === 0 && <div className="px-4 pb-3 text-xs text-gray-400">No topics yet</div>}
                <div className="space-y-1 px-2 pb-3">
                  {(topics[ch.id] || []).map(t => (
                    <div key={t.id} className="flex items-start gap-2 p-2 rounded-lg hover:bg-gray-50 group">
                      <span className="mt-0.5 text-[10px] text-gray-400 w-5 text-right">{t.sequence}.</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm text-gray-800">{t.title}</span>
                          {t.titleUrdu && <span className="text-xs text-gray-500" dir="rtl">{t.titleUrdu}</span>}
                          <Badge className={`text-[10px] ${STATUS_COLOR[t.status]}`}>{t.status}</Badge>
                          <Badge className="text-[10px] bg-gray-100 text-gray-600 capitalize">{t.type}</Badge>
                          <span className="text-[10px] text-gray-400">{t.estimatedPeriods}p</span>
                        </div>
                        {t.learningOutcomes && (() => {
                          try {
                            const los: string[] = JSON.parse(t.learningOutcomes);
                            return los.length > 0 ? (
                              <p className="text-[10px] text-gray-400 mt-0.5">
                                <Lightbulb size={9} className="inline mr-1" />
                                {los[0]}{los.length > 1 ? ` +${los.length - 1} more` : ""}
                              </p>
                            ) : null;
                          } catch { return null; }
                        })()}
                        {t.progress.length > 0 && (
                          <p className="text-[10px] text-green-600 mt-0.5">
                            <CheckCircle2 size={9} className="inline mr-1" />
                            Completed in {t.progress.length} class(es)
                          </p>
                        )}
                      </div>
                      <div className="hidden group-hover:flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEditTopic(t, ch.id)}>
                          <Pencil size={11} className="text-gray-400" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => deleteTopic(t, ch.id)}>
                          <Trash2 size={11} className="text-red-400" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* Chapter Dialog */}
      <Dialog open={chDialog} onOpenChange={setChDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editCh ? "Edit Chapter" : "New Chapter"}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs">Title (English) *</Label>
              <Input value={chForm.title || ""} onChange={e => setChForm(p => ({ ...p, title: e.target.value }))} placeholder="Chapter title" />
            </div>
            <div>
              <Label className="text-xs">عنوان (Urdu)</Label>
              <Input value={chForm.titleUrdu || ""} onChange={e => setChForm(p => ({ ...p, titleUrdu: e.target.value }))} dir="rtl" className="text-right" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Sequence</Label>
                <Input type="number" min={1} value={chForm.sequence ?? 1} onChange={e => setChForm(p => ({ ...p, sequence: Number(e.target.value) }))} />
              </div>
              <div>
                <Label className="text-xs">Estimated Periods</Label>
                <Input type="number" min={0} value={chForm.estimatedPeriods ?? 0} onChange={e => setChForm(p => ({ ...p, estimatedPeriods: Number(e.target.value) }))} />
              </div>
            </div>
            {editCh && (
              <div>
                <Label className="text-xs">Status</Label>
                <Select value={chForm.status || "pending"} onValueChange={v => setChForm(p => ({ ...p, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CHAPTER_STATUSES.map(s => <SelectItem key={s} value={s}>{s.replace("_"," ")}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label className="text-xs">Description</Label>
              <Textarea value={chForm.description || ""} onChange={e => setChForm(p => ({ ...p, description: e.target.value }))} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChDialog(false)}>Cancel</Button>
            <Button onClick={saveChapter} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700">
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Topic Dialog */}
      <Dialog open={topicDialog} onOpenChange={setTopicDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editTopic ? "Edit Topic" : "New Topic"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label className="text-xs">Title (English) *</Label>
                <Input value={String(topicForm.title || "")} onChange={e => setTopicForm(p => ({ ...p, title: e.target.value }))} placeholder="Topic title" />
              </div>
              <div className="col-span-2">
                <Label className="text-xs">عنوان (Urdu)</Label>
                <Input value={String(topicForm.titleUrdu || "")} onChange={e => setTopicForm(p => ({ ...p, titleUrdu: e.target.value }))} dir="rtl" className="text-right" />
              </div>
              <div>
                <Label className="text-xs">Type</Label>
                <Select value={String(topicForm.type || "theory")} onValueChange={v => setTopicForm(p => ({ ...p, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TOPIC_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Estimated Periods</Label>
                <Input type="number" min={1} value={Number(topicForm.estimatedPeriods ?? 1)} onChange={e => setTopicForm(p => ({ ...p, estimatedPeriods: Number(e.target.value) }))} />
              </div>
              <div>
                <Label className="text-xs">Sequence</Label>
                <Input type="number" min={1} value={Number(topicForm.sequence ?? 1)} onChange={e => setTopicForm(p => ({ ...p, sequence: Number(e.target.value) }))} />
              </div>
              <div>
                <Label className="text-xs">Assessment Type</Label>
                <Select value={String(topicForm.assessmentType || "none")} onValueChange={v => setTopicForm(p => ({ ...p, assessmentType: v === "none" ? null : v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="quiz">Quiz</SelectItem>
                    <SelectItem value="assignment">Assignment</SelectItem>
                    <SelectItem value="project">Project</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs">Description</Label>
              <Textarea value={String(topicForm.description || "")} onChange={e => setTopicForm(p => ({ ...p, description: e.target.value }))} rows={2} />
            </div>
            {/* Learning Outcomes */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-xs">Learning Outcomes</Label>
                <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={addOutcome}><Plus size={11} /> Add</Button>
              </div>
              {outcomes.map((o, i) => (
                <div key={i} className="flex gap-2 mb-2">
                  <Input
                    value={o}
                    onChange={e => updateOutcome(i, e.target.value)}
                    placeholder={`Outcome ${i + 1}: Student will be able to…`}
                    className="text-xs"
                  />
                  {outcomes.length > 1 && (
                    <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => removeOutcome(i)}>
                      <Trash2 size={12} className="text-red-400" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTopicDialog(false)}>Cancel</Button>
            <Button onClick={saveTopic} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700">
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
