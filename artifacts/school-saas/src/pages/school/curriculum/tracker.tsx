import { useEffect, useState } from "react";
import { useListClasses, useListSubjects } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, Circle, BookOpen, ChevronDown, ChevronRight, ClipboardList } from "lucide-react";

interface CurriculumMap { id: string; title: string; subjectId: string; subjectName?: string; totalPeriods: number; completedPeriods: number; status: string; }
interface Chapter { id: string; title: string; sequence: number; estimatedPeriods: number; status: string; }
interface Topic { id: string; title: string; chapterId: string; sequence: number; estimatedPeriods: number; status: string; type: string; progress: { id: string; classId: string; periodsUsed: number; completedDate: string; remarks: string | null }[]; }
interface ProgressRecord { id: string; topicId: string; classId: string; periodsUsed: number; completedDate: string; remarks: string | null; }

export default function SyllabusTrackerPage() {
  const { toast } = useToast();
  const { data: classes = [] } = useListClasses();
  const { data: subjects = [] } = useListSubjects();

  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [maps, setMaps] = useState<CurriculumMap[]>([]);
  const [selectedMap, setSelectedMap] = useState<CurriculumMap | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [progress, setProgress] = useState<ProgressRecord[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [markDialog, setMarkDialog] = useState(false);
  const [markTopic, setMarkTopic] = useState<Topic | null>(null);
  const [markForm, setMarkForm] = useState({ periodsUsed: 1, completedDate: new Date().toISOString().slice(0, 10), remarks: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selectedClass) { setMaps([]); return; }
    const params = new URLSearchParams({ classId: selectedClass, status: "active" });
    if (selectedSubject) params.set("subjectId", selectedSubject);
    fetch(`/api/curriculum/maps?${params}`)
      .then(r => r.json()).then(setMaps);
    setSelectedMap(null); setChapters([]); setTopics([]); setProgress([]);
  }, [selectedClass, selectedSubject]);

  const loadMap = async (map: CurriculumMap) => {
    setSelectedMap(map); setLoading(true);
    const [chs, prog] = await Promise.all([
      fetch(`/api/curriculum/maps/${map.id}/chapters`).then(r => r.json()),
      fetch(`/api/curriculum/progress?classId=${selectedClass}&curriculumId=${map.id}`).then(r => r.json()),
    ]);
    setChapters(chs);
    setProgress(prog);

    // Load all topics for all chapters
    const allTopics: Topic[] = [];
    for (const ch of chs) {
      const t = await fetch(`/api/curriculum/chapters/${ch.id}/topics`).then(r => r.json());
      allTopics.push(...t);
    }
    setTopics(allTopics);
    setExpanded(new Set(chs.map((c: Chapter) => c.id)));
    setLoading(false);
  };

  const isCompleted = (topicId: string) => progress.some(p => p.topicId === topicId);
  const getProgress = (topicId: string) => progress.find(p => p.topicId === topicId);

  const openMark = (t: Topic) => {
    const existing = getProgress(t.id);
    if (existing) {
      setMarkForm({ periodsUsed: existing.periodsUsed, completedDate: existing.completedDate || new Date().toISOString().slice(0, 10), remarks: existing.remarks || "" });
    } else {
      setMarkForm({ periodsUsed: t.estimatedPeriods, completedDate: new Date().toISOString().slice(0, 10), remarks: "" });
    }
    setMarkTopic(t); setMarkDialog(true);
  };

  const handleMarkComplete = async () => {
    if (!markTopic || !selectedClass) return;
    setSaving(true);
    await fetch("/api/curriculum/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topicId: markTopic.id, classId: selectedClass, ...markForm }),
    });
    const prog = await fetch(`/api/curriculum/progress?classId=${selectedClass}&curriculumId=${selectedMap?.id}`).then(r => r.json());
    setProgress(prog);
    setMarkDialog(false);
    setSaving(false);
    toast({ title: "Topic marked as completed" });
  };

  const handleUnmark = async (t: Topic) => {
    const p = getProgress(t.id);
    if (!p) return;
    await fetch(`/api/curriculum/progress/${p.id}`, { method: "DELETE" });
    setProgress(prev => prev.filter(x => x.id !== p.id));
    toast({ title: "Topic unmarked" });
  };

  const toggleExpand = (id: string) => {
    const next = new Set(expanded);
    next.has(id) ? next.delete(id) : next.add(id);
    setExpanded(next);
  };

  const chapterTopics = (chId: string) => topics.filter(t => t.chapterId === chId);
  const chapterCompletion = (chId: string) => {
    const ct = chapterTopics(chId);
    return ct.length > 0 ? Math.round((ct.filter(t => isCompleted(t.id)).length / ct.length) * 100) : 0;
  };
  const mapCompletion = () => topics.length > 0
    ? Math.round((topics.filter(t => isCompleted(t.id)).length / topics.length) * 100) : 0;

  return (
    <div className="p-6 space-y-4">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Syllabus Tracker</h2>
        <p className="text-sm text-gray-500">Track curriculum completion per class</p>
      </div>

      {/* Class/Subject selector */}
      <div className="flex gap-3 flex-wrap">
        <Select value={selectedClass || "__none"} onValueChange={v => setSelectedClass(v === "__none" ? "" : v)}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Select Class" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__none">Select a class…</SelectItem>
            {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={selectedSubject || "__all"} onValueChange={v => setSelectedSubject(v === "__all" ? "" : v)}>
          <SelectTrigger className="w-40"><SelectValue placeholder="All Subjects" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All Subjects</SelectItem>
            {subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {!selectedClass && (
        <div className="text-center py-16 text-gray-400">
          <ClipboardList size={48} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">Select a class to start tracking</p>
        </div>
      )}

      {/* Map selector cards */}
      {selectedClass && !selectedMap && maps.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-600">Select curriculum to track:</p>
          {maps.map(m => (
            <Card key={m.id} className="border-0 shadow-sm cursor-pointer hover:shadow-md transition-shadow" onClick={() => loadMap(m)}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{m.title}</p>
                    <p className="text-xs text-gray-500">{m.subjectName}</p>
                  </div>
                  <ChevronRight size={16} className="text-gray-400" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {selectedClass && !selectedMap && maps.length === 0 && (
        <div className="text-center py-10 text-gray-400">
          <p className="text-sm">No active curriculum maps for this class</p>
        </div>
      )}

      {/* Curriculum tracker */}
      {selectedMap && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Button variant="ghost" size="sm" className="text-xs text-gray-500 -ml-2 mb-1" onClick={() => setSelectedMap(null)}>
                ← Back to curriculum list
              </Button>
              <h3 className="font-semibold text-gray-900">{selectedMap.title}</h3>
            </div>
          </div>

          {/* Overall progress */}
          {!loading && (
            <Card className="border-0 shadow-sm bg-gradient-to-r from-indigo-50 to-purple-50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-indigo-900">Overall Completion</span>
                  <span className="text-lg font-bold text-indigo-700">{mapCompletion()}%</span>
                </div>
                <Progress value={mapCompletion()} className="h-2.5" />
                <p className="text-xs text-indigo-600 mt-1">
                  {topics.filter(t => isCompleted(t.id)).length} of {topics.length} topics covered
                </p>
              </CardContent>
            </Card>
          )}

          {loading && <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>}

          {/* Chapters */}
          {!loading && chapters.map(ch => {
            const cts = chapterTopics(ch.id);
            const pct = chapterCompletion(ch.id);
            return (
              <Card key={ch.id} className="border-0 shadow-sm">
                <div
                  className="flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-50 rounded-t-xl"
                  onClick={() => toggleExpand(ch.id)}
                >
                  <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center">{ch.sequence}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm">{ch.title}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Progress value={pct} className="w-24 h-1.5" />
                      <span className="text-[10px] text-gray-500">{pct}% ({cts.filter(t => isCompleted(t.id)).length}/{cts.length})</span>
                    </div>
                  </div>
                  {expanded.has(ch.id) ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
                </div>

                {expanded.has(ch.id) && (
                  <div className="border-t border-gray-100 divide-y divide-gray-50">
                    {cts.length === 0 && <p className="px-4 py-2 text-xs text-gray-400">No topics</p>}
                    {cts.map(t => {
                      const done = isCompleted(t.id);
                      const prog = getProgress(t.id);
                      return (
                        <div key={t.id} className={`flex items-center gap-3 px-4 py-2.5 ${done ? "bg-green-50/40" : ""}`}>
                          <button onClick={() => done ? handleUnmark(t) : openMark(t)} className="shrink-0">
                            {done
                              ? <CheckCircle2 size={18} className="text-green-500" />
                              : <Circle size={18} className="text-gray-300 hover:text-indigo-400 transition-colors" />
                            }
                          </button>
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm ${done ? "text-gray-500 line-through" : "text-gray-800"}`}>{t.title}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <Badge className="text-[10px] bg-gray-100 text-gray-500 capitalize">{t.type}</Badge>
                              <span className="text-[10px] text-gray-400">{t.estimatedPeriods} periods</span>
                              {done && prog?.completedDate && (
                                <span className="text-[10px] text-green-600">Completed {prog.completedDate}</span>
                              )}
                            </div>
                            {done && prog?.remarks && <p className="text-[10px] text-gray-400 mt-0.5">{prog.remarks}</p>}
                          </div>
                          {!done && (
                            <Button size="sm" variant="outline" className="h-6 text-[10px] text-indigo-600 border-indigo-200 hover:bg-indigo-50 shrink-0"
                              onClick={() => openMark(t)}>
                              Mark Done
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Mark Complete Dialog */}
      <Dialog open={markDialog} onOpenChange={setMarkDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Mark Topic as Completed</DialogTitle>
          </DialogHeader>
          {markTopic && (
            <div className="space-y-3 py-2">
              <p className="text-sm font-medium text-gray-700">{markTopic.title}</p>
              <div>
                <Label className="text-xs">Completion Date</Label>
                <Input type="date" value={markForm.completedDate} onChange={e => setMarkForm(p => ({ ...p, completedDate: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs">Periods Used</Label>
                <Input type="number" min={1} value={markForm.periodsUsed} onChange={e => setMarkForm(p => ({ ...p, periodsUsed: Number(e.target.value) }))} />
              </div>
              <div>
                <Label className="text-xs">Teacher Remarks (optional)</Label>
                <Textarea value={markForm.remarks} onChange={e => setMarkForm(p => ({ ...p, remarks: e.target.value }))} rows={2} placeholder="Notes on student performance…" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setMarkDialog(false)}>Cancel</Button>
            <Button onClick={handleMarkComplete} disabled={saving} className="bg-green-600 hover:bg-green-700">
              {saving ? "Saving…" : "Mark Complete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
