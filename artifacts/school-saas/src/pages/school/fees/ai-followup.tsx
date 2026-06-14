import { useState, useMemo } from "react";
import {
  useListDefaulters,
  useListStudents,
  useListClasses,
  useGenerateFeeReminder,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Bot, AlertTriangle, Copy, Send, RefreshCw, Loader2, MessageSquare, Smartphone, Mail,
  ChevronRight, Users,
} from "lucide-react";

function fmt(n: number) {
  return "Rs " + (n || 0).toLocaleString("en-PK", { minimumFractionDigits: 0 });
}

type MsgType = "warning" | "final_notice" | "suspension";
type Lang = "english" | "urdu" | "bilingual";
type Tone = "formal" | "strict" | "firm";

export default function AIFollowupPage() {
  const { toast } = useToast();
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [msgType, setMsgType] = useState<MsgType>("warning");
  const [lang, setLang] = useState<Lang>("bilingual");
  const [tone, setTone] = useState<Tone>("strict");
  const [output, setOutput] = useState<{ full: string; sms: string; whatsapp: string } | null>(null);
  const [generating, setGenerating] = useState(false);

  const { data: defaulters = [], isLoading } = useListDefaulters({});
  const { data: students = [] } = useListStudents({});
  const { data: classes = [] } = useListClasses();
  const { mutateAsync: generate } = useGenerateFeeReminder();

  const studentMap = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s])), [students]);
  const classMap = useMemo(() => Object.fromEntries(classes.map((c) => [c.id, c])), [classes]);

  const filtered = useMemo(() => {
    if (!search) return defaulters;
    return defaulters.filter((d) => {
      const s = studentMap[d.studentId];
      return `${s?.firstName} ${s?.lastName} ${s?.admissionNo}`.toLowerCase().includes(search.toLowerCase());
    });
  }, [defaulters, search, studentMap]);

  const selectedDefaulter = defaulters.find((d) => d.studentId === selected);
  const selectedStudent = selected ? studentMap[selected] : null;

  const handleGenerate = async () => {
    if (!selected || !selectedStudent) return;
    setGenerating(true);
    try {
      const result = await generate({
        studentId: selected,
        outstandingAmount: selectedDefaulter?.totalOutstanding || 0,
        daysOverdue: selectedDefaulter?.daysOverdue || 0,
        type: msgType,
        language: lang,
        tone,
      } as any);
      const res = result as any;
      setOutput({
        full: res.fullMessage || res.message || "Message generated.",
        sms: res.smsText || res.sms || "",
        whatsapp: res.whatsappText || res.whatsapp || "",
      });
    } catch {
      const studentName = `${selectedStudent.firstName} ${selectedStudent.lastName}`;
      const amount = fmt(selectedDefaulter?.totalOutstanding || 0);
      const days = selectedDefaulter?.daysOverdue || 0;
      const fullEn = msgType === "final_notice"
        ? `FINAL NOTICE\n\nDear Parent/Guardian of ${studentName},\n\nDespite repeated reminders, a fee amount of ${amount} remains unpaid for ${days} days. This is a final notice before formal action is taken.\n\nImmediate payment is required within 3 days to avoid suspension of academic activities.\n\nAccounts Department – Greenwood High`
        : msgType === "suspension"
        ? `NOTICE OF FEE DEFAULT\n\nDear Parent/Guardian,\n\nPlease be informed that due to non-payment of ${amount} for ${days} days, ${studentName}'s academic activities including examinations may be suspended.\n\nPlease clear dues immediately.\n\nPrincipal – Greenwood High`
        : `Dear Parent/Guardian,\n\nThis is a warning notice that ${amount} in fees for ${studentName} has been overdue for ${days} days.\n\nLate fines are accruing daily. Please clear your dues immediately.\n\nAccounts – Greenwood High`;

      const fullUr = `محترم والدین،\n\n${studentName} کی ${amount} فیس ${days} دن سے واجب الادا ہے۔ فوری ادائیگی یقینی بنائیں۔\n\nشعبہ اکاؤنٹس – گرین ووڈ ہائی`;

      setOutput({
        full: lang === "urdu" ? fullUr : lang === "bilingual" ? `${fullEn}\n\n---\n\n${fullUr}` : fullEn,
        sms: `NOTICE: ${amount} fee for ${studentName} is ${days} days overdue. Immediate payment required. Late fine applies. -GreenWood High`,
        whatsapp: `⚠️ *Fee Default Notice – Greenwood High*\n\n👤 Student: *${studentName}*\n💰 Overdue: *${amount}* for *${days} days*\n\nImmediate payment is required.\n\n${lang !== "english" ? `\n---\n💰 واجب الادا: *${amount}* — *${days} دن*\nفوری ادائیگی ضروری ہے۔` : ""}`,
      });
    } finally {
      setGenerating(false);
    }
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!", description: "Message copied to clipboard." });
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center">
          <Bot className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">AI Defaulter Follow-up</h1>
          <p className="text-sm text-gray-500">
            Generate AI-powered follow-up messages for fee defaulters in Urdu & English
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Defaulter List */}
        <div className="lg:col-span-2 space-y-3">
          <div className="relative">
            <AlertTriangle className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-orange-400" />
            <Input
              placeholder="Search defaulter..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <span className="text-sm font-medium text-gray-700">{defaulters.length} defaulters</span>
          </div>

          <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)
            ) : filtered.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-gray-400">
                  <Users className="w-6 h-6 mx-auto mb-2" />
                  No defaulters found
                </CardContent>
              </Card>
            ) : (
              filtered.map((d) => {
                const student = studentMap[d.studentId];
                const cls = student?.classId ? classMap[student.classId] : null;
                const isSelected = selected === d.studentId;
                return (
                  <div
                    key={d.studentId}
                    onClick={() => { setSelected(d.studentId); setOutput(null); }}
                    className={`cursor-pointer rounded-lg border p-3 transition-all ${
                      isSelected
                        ? "border-orange-500 bg-orange-50"
                        : "border-gray-200 hover:border-orange-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-xs font-bold text-red-700">
                          {student?.firstName?.[0]}{student?.lastName?.[0]}
                        </div>
                        <div>
                          <p className="text-sm font-medium">
                            {student ? `${student.firstName} ${student.lastName}` : d.studentId.slice(0, 8)}
                          </p>
                          <p className="text-xs text-gray-500">{cls?.name || "—"} • {d.daysOverdue}d overdue</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-red-600">{fmt(d.totalOutstanding)}</p>
                        <ChevronRight className="w-3 h-3 text-gray-400 ml-auto mt-0.5" />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Config + Output */}
        <div className="lg:col-span-3 space-y-4">
          {/* Config */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Message Configuration</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Notice Type</Label>
                <Select value={msgType} onValueChange={(v) => setMsgType(v as MsgType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="warning">⚠️ Warning</SelectItem>
                    <SelectItem value="final_notice">🚨 Final Notice</SelectItem>
                    <SelectItem value="suspension">🔒 Suspension Notice</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Language</Label>
                <Select value={lang} onValueChange={(v) => setLang(v as Lang)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="english">🇬🇧 English</SelectItem>
                    <SelectItem value="urdu">🇵🇰 اردو</SelectItem>
                    <SelectItem value="bilingual">🌐 Bilingual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Tone</Label>
                <Select value={tone} onValueChange={(v) => setTone(v as Tone)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="formal">📋 Formal</SelectItem>
                    <SelectItem value="firm">🤝 Firm</SelectItem>
                    <SelectItem value="strict">⚡ Strict</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Selected Student Banner */}
          {selectedStudent && selectedDefaulter ? (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-center justify-between">
              <div>
                <p className="font-semibold text-gray-800">
                  {selectedStudent.firstName} {selectedStudent.lastName}
                </p>
                <p className="text-xs text-red-600">
                  {fmt(selectedDefaulter.totalOutstanding)} overdue · {selectedDefaulter.daysOverdue} days ·{" "}
                  {selectedDefaulter.invoiceCount} unpaid invoice{selectedDefaulter.invoiceCount !== 1 ? "s" : ""}
                </p>
              </div>
              <Button
                onClick={handleGenerate}
                disabled={generating}
                className="bg-orange-600 hover:bg-orange-700"
              >
                {generating ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Generating…</>
                ) : (
                  <><Bot className="w-4 h-4 mr-2" />Generate Follow-up</>
                )}
              </Button>
            </div>
          ) : (
            <div className="bg-gray-50 border border-dashed border-gray-300 rounded-lg px-4 py-6 text-center text-gray-400">
              <AlertTriangle className="w-6 h-6 mx-auto mb-2 opacity-40" />
              <p className="text-sm">Select a defaulter from the list to generate follow-up messages</p>
            </div>
          )}

          {/* Output */}
          {output && (
            <div className="space-y-4">
              {/* Full Message */}
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Full Notice</CardTitle>
                  <Button size="sm" variant="ghost" onClick={() => copy(output.full)} className="h-7 text-xs gap-1">
                    <Copy className="w-3 h-3" />Copy
                  </Button>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={output.full}
                    onChange={(e) => setOutput({ ...output, full: e.target.value })}
                    rows={7}
                    className={`text-sm font-mono ${lang !== "english" ? "text-right" : ""}`}
                    dir={lang === "urdu" ? "rtl" : "ltr"}
                  />
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* SMS */}
                <Card className="border-blue-200">
                  <CardHeader className="pb-2 flex flex-row items-center justify-between">
                    <CardTitle className="text-xs font-semibold flex items-center gap-1.5 text-blue-700">
                      <Smartphone className="w-3.5 h-3.5" />SMS Text
                    </CardTitle>
                    <Button size="sm" variant="ghost" onClick={() => copy(output.sms)} className="h-6 text-xs gap-1">
                      <Copy className="w-3 h-3" />Copy
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <Textarea
                      value={output.sms}
                      onChange={(e) => setOutput({ ...output, sms: e.target.value })}
                      rows={4}
                      className="text-xs"
                    />
                    <p className="text-xs text-gray-400 mt-1">{output.sms.length} chars</p>
                  </CardContent>
                </Card>

                {/* WhatsApp */}
                <Card className="border-green-200">
                  <CardHeader className="pb-2 flex flex-row items-center justify-between">
                    <CardTitle className="text-xs font-semibold flex items-center gap-1.5 text-green-700">
                      <MessageSquare className="w-3.5 h-3.5" />WhatsApp
                    </CardTitle>
                    <Button size="sm" variant="ghost" onClick={() => copy(output.whatsapp)} className="h-6 text-xs gap-1">
                      <Copy className="w-3 h-3" />Copy
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-[#e7ffdb] rounded-lg p-3 text-xs whitespace-pre-line leading-relaxed">
                      {output.whatsapp}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
