import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Send, Mail, Smartphone, CheckCircle, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

interface Test { id: string; name: string; date: string | null; className: string | null; maxMarks: number; }
interface NotifiedEntry { studentId: string; studentName: string; admissionNo: string | null; marks: number | null; isAbsent: boolean; deliveryStatus: string; }
interface SendResult { ok: boolean; testName: string; sent: number; channel: string; message: string; notified: NotifiedEntry[]; }

export default function SendResultsPage() {
  const { toast } = useToast();
  const [testId, setTestId] = useState("");
  const [channel, setChannel] = useState<"sms" | "email" | "both">("email");
  const [lastResult, setLastResult] = useState<SendResult | null>(null);

  const { data: tests = [] } = useQuery<Test[]>({
    queryKey: ["performance-tests"],
    queryFn: () => fetch("/api/performance-tests").then(r => r.json()),
  });

  const selectedTest = tests.find(t => t.id === testId);

  const sendMutation = useMutation({
    mutationFn: (): Promise<SendResult> => fetch("/api/performance-send-results", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ testId, channel }),
    }).then(r => r.json()),
    onSuccess: (data) => {
      setLastResult(data);
      toast({ title: "Results sent!", description: data.message });
    },
  });

  const CHANNELS = [
    { value: "email", label: "Email", icon: Mail, color: "bg-blue-50 border-blue-200 text-blue-700" },
    { value: "sms", label: "SMS", icon: Smartphone, color: "bg-green-50 border-green-200 text-green-700" },
    { value: "both", label: "Email + SMS", icon: Send, color: "bg-purple-50 border-purple-200 text-purple-700" },
  ] as const;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Send Test Results</h2>
        <p className="text-sm text-muted-foreground">Notify parents with their child's test marks via SMS or email</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1.5">Select Test *</label>
          <Select value={testId} onValueChange={v => { setTestId(v); setLastResult(null); }}>
            <SelectTrigger className="h-9 text-sm">
              <SelectValue placeholder="Choose a test to send results for…" />
            </SelectTrigger>
            <SelectContent>
              {tests.map(t => (
                <SelectItem key={t.id} value={t.id} className="text-sm">
                  {t.name}{t.className ? ` · ${t.className}` : ""}{t.date ? ` · ${t.date}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedTest && (
          <div className="p-3 bg-[#1e3a5f]/5 rounded-xl border border-[#1e3a5f]/10">
            <p className="text-xs font-semibold text-[#1e3a5f]">{selectedTest.name}</p>
            <p className="text-xs text-muted-foreground">{selectedTest.className ?? "All classes"} · Max Marks: {selectedTest.maxMarks}</p>
          </div>
        )}

        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-2">Notification Channel</label>
          <div className="grid grid-cols-3 gap-2">
            {CHANNELS.map(({ value, label, icon: Icon, color }) => (
              <button
                key={value}
                onClick={() => setChannel(value)}
                className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-sm font-medium ${
                  channel === value ? color + " shadow-sm" : "border-gray-200 text-gray-600 hover:border-gray-300"
                }`}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={() => sendMutation.mutate()}
          disabled={!testId || sendMutation.isPending}
          className="w-full bg-[#1e3a5f] hover:bg-[#1e3a5f]/90"
        >
          <Send size={14} className="mr-2" />
          {sendMutation.isPending ? "Sending…" : "Send Results Now"}
        </Button>
      </div>

      {lastResult && (
        <div className="space-y-3">
          <div className="flex items-start gap-3 p-4 bg-green-50 border border-green-200 rounded-xl">
            <CheckCircle size={18} className="text-green-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-green-800">Results sent successfully!</p>
              <p className="text-xs text-green-600 mt-0.5">{lastResult.message}</p>
            </div>
          </div>

          {lastResult.notified.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100 bg-gray-50">
                <Users size={14} className="text-[#1e3a5f]" />
                <p className="text-sm font-semibold text-gray-700">
                  Notified Parents ({lastResult.notified.length})
                </p>
              </div>
              <div className="overflow-y-auto max-h-64">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">#</th>
                      <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Student</th>
                      <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Adm. No</th>
                      <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600">Marks</th>
                      <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {lastResult.notified.map((n, i) => (
                      <tr key={n.studentId} className="hover:bg-gray-50">
                        <td className="px-4 py-2 text-xs text-gray-400">{i + 1}</td>
                        <td className="px-4 py-2 font-medium text-gray-800">{n.studentName}</td>
                        <td className="px-4 py-2 text-xs text-gray-500">{n.admissionNo ?? "—"}</td>
                        <td className="px-4 py-2 text-center">
                          {n.isAbsent
                            ? <span className="text-xs px-1.5 py-0.5 bg-red-100 text-red-600 rounded-full">Absent</span>
                            : n.marks != null
                              ? <span className="font-semibold text-[#1e3a5f]">{n.marks}/{selectedTest?.maxMarks}</span>
                              : "—"}
                        </td>
                        <td className="px-4 py-2 text-center">
                          <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-medium">
                            ✓ {n.deliveryStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
