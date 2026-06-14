import { useState } from "react";
import { useGenerateFeeReminder, useListStudents } from "@workspace/api-client-react";
import type { FeeReminderResponse } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Wand2, Copy, MessageSquare, Phone, Languages, Check, ChevronDown } from "lucide-react";
import { useMemo } from "react";

type Language = "english" | "urdu" | "bilingual";
type ReminderType = "reminder" | "warning" | "defaulter";
type Tone = "formal" | "friendly" | "strict";

export default function AIRemindersPage() {
  const { toast } = useToast();
  const [form, setForm] = useState<{
    type: ReminderType; language: Language; tone: Tone;
    studentName: string; className: string; amount: string;
    dueDate: string; monthsOverdue: string;
  }>({
    type: "reminder", language: "english", tone: "formal",
    studentName: "", className: "", amount: "", dueDate: "", monthsOverdue: "1",
  });
  const [result, setResult] = useState<FeeReminderResponse | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentPickerOpen, setStudentPickerOpen] = useState(false);

  const { mutateAsync: generate, isPending } = useGenerateFeeReminder();
  const { data: students = [] } = useListStudents({}, { query: { queryKey: ["students-active"] } });

  const filteredStudents = useMemo(() =>
    studentSearch.length > 1
      ? students.filter(s => `${s.firstName} ${s.lastName} ${s.admissionNo ?? ""}`.toLowerCase().includes(studentSearch.toLowerCase())).slice(0, 8)
      : [],
    [students, studentSearch]
  );

  async function handleGenerate() {
    try {
      const res = await generate({ data: {
        type: form.type,
        language: form.language,
        tone: form.tone,
        studentName: form.studentName || null,
        className: form.className || null,
        amount: form.amount ? parseFloat(form.amount) : null,
        dueDate: form.dueDate || null,
        monthsOverdue: form.monthsOverdue ? parseInt(form.monthsOverdue, 10) : null,
      }});
      setResult(res);
    } catch {
      toast({ title: "Generation failed", variant: "destructive" });
    }
  }

  function copyToClipboard(text: string, key: string) {
    navigator.clipboard.writeText(text);
    setCopied(key);
    toast({ title: "Copied to clipboard" });
    setTimeout(() => setCopied(null), 2000);
  }

  const isUrdu = form.language === "urdu" || form.language === "bilingual";

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-violet-100"><Wand2 size={20} className="text-violet-700" /></div>
        <div>
          <h1 className="text-xl font-bold text-gray-800">AI Fee Reminders</h1>
          <p className="text-xs text-gray-500">Generate personalized fee reminder messages in English, Urdu, or bilingual</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4 bg-white border rounded-xl p-5 shadow-sm">
          <h2 className="font-semibold text-gray-700 text-sm uppercase tracking-wide">Settings</h2>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs">Type</Label>
              <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as ReminderType }))}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="reminder">Reminder</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="defaulter">Defaulter</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Language</Label>
              <Select value={form.language} onValueChange={v => setForm(f => ({ ...f, language: v as Language }))}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="english">English</SelectItem>
                  <SelectItem value="urdu">اردو</SelectItem>
                  <SelectItem value="bilingual">Bilingual</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Tone</Label>
              <Select value={form.tone} onValueChange={v => setForm(f => ({ ...f, tone: v as Tone }))}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="formal">Formal</SelectItem>
                  <SelectItem value="friendly">Friendly</SelectItem>
                  <SelectItem value="strict">Strict</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-xs">Student Name</Label>
            <div className="relative">
              <Input className="h-9 text-sm" placeholder="Type or search…"
                value={form.studentName}
                onChange={e => { setForm(f => ({ ...f, studentName: e.target.value })); setStudentSearch(e.target.value); setStudentPickerOpen(true); }}
                onFocus={() => setStudentPickerOpen(true)}
              />
              {studentPickerOpen && filteredStudents.length > 0 && (
                <div className="absolute z-10 top-full left-0 right-0 mt-1 border rounded-lg bg-white shadow-md divide-y max-h-40 overflow-y-auto">
                  {filteredStudents.map(s => (
                    <button key={s.id} className="w-full text-left px-3 py-2 hover:bg-blue-50 text-sm" onClick={() => {
                      setForm(f => ({ ...f, studentName: `${s.firstName} ${s.lastName}` }));
                      setStudentPickerOpen(false);
                    }}>
                      <span className="font-medium">{s.firstName} {s.lastName}</span>
                      <span className="text-gray-400 ml-2 text-xs">{s.admissionNo}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Class</Label>
              <Input className="h-9 text-sm" placeholder="e.g. Grade 5" value={form.className}
                onChange={e => setForm(f => ({ ...f, className: e.target.value }))} />
            </div>
            <div>
              <Label className="text-xs">Amount (PKR)</Label>
              <Input type="number" className="h-9 text-sm" placeholder="0" value={form.amount}
                onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Due Date</Label>
              <Input type="date" className="h-9 text-sm" value={form.dueDate}
                onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
            </div>
            {(form.type === "warning" || form.type === "defaulter") && (
              <div>
                <Label className="text-xs">Months Overdue</Label>
                <Input type="number" className="h-9 text-sm" min={1} value={form.monthsOverdue}
                  onChange={e => setForm(f => ({ ...f, monthsOverdue: e.target.value }))} />
              </div>
            )}
          </div>

          <Button
            className="w-full bg-violet-600 hover:bg-violet-700 text-white"
            disabled={isPending}
            onClick={handleGenerate}
          >
            <Wand2 size={15} className="mr-2" />
            {isPending ? "Generating…" : "Generate Message"}
          </Button>
        </div>

        <div className="space-y-4">
          {!result ? (
            <div className="bg-violet-50 border border-violet-200 border-dashed rounded-xl p-8 text-center text-violet-400 h-full flex flex-col items-center justify-center gap-3">
              <Wand2 size={36} className="opacity-40" />
              <p className="text-sm">Fill in the details and click Generate to create your fee reminder message.</p>
              <p className="text-xs opacity-70">Supports English, Urdu (Nastaliq), and bilingual formats</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-white border rounded-xl p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Full Message</span>
                  <button onClick={() => copyToClipboard(result.message, "msg")}
                    className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-700">
                    {copied === "msg" ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
                    Copy
                  </button>
                </div>
                <div className={`font-semibold text-gray-800 text-sm mb-2 ${isUrdu ? "text-right font-urdu text-base" : ""}`}
                  style={isUrdu ? { fontFamily: "Noto Nastaliq Urdu, serif" } : {}}>
                  {result.title}
                </div>
                <Textarea readOnly rows={6} value={result.message}
                  className={`text-sm resize-none bg-gray-50 ${isUrdu ? "text-right" : ""}`}
                  style={isUrdu ? { fontFamily: "Noto Nastaliq Urdu, serif", direction: "rtl" } : {}} />
              </div>

              <div className="bg-white border rounded-xl p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    <Phone size={12} />SMS Text
                  </span>
                  <button onClick={() => copyToClipboard(result.smsText, "sms")}
                    className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-700">
                    {copied === "sms" ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}Copy
                  </button>
                </div>
                <Textarea readOnly rows={2} value={result.smsText}
                  className={`text-sm resize-none bg-gray-50 ${isUrdu ? "text-right" : ""}`}
                  style={isUrdu ? { direction: "rtl" } : {}} />
              </div>

              <div className="bg-white border rounded-xl p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    <MessageSquare size={12} className="text-green-600" />WhatsApp
                  </span>
                  <button onClick={() => copyToClipboard(result.whatsappText, "wa")}
                    className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-700">
                    {copied === "wa" ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}Copy
                  </button>
                </div>
                <Textarea readOnly rows={4} value={result.whatsappText}
                  className={`text-sm resize-none bg-gray-50 ${isUrdu ? "text-right" : ""}`}
                  style={isUrdu ? { direction: "rtl" } : {}} />
              </div>

              <Button variant="outline" className="w-full text-sm" onClick={handleGenerate} disabled={isPending}>
                <Wand2 size={13} className="mr-1" />Regenerate
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-700">
        <Languages size={14} className="inline mr-1" />
        <strong>Tip:</strong> Use <em>Bilingual</em> mode to send messages readable by all parents regardless of language preference. Urdu messages are formatted right-to-left for proper rendering.
      </div>
    </div>
  );
}
