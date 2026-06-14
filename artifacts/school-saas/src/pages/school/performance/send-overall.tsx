import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Share2, Mail, Smartphone, Send, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useListClasses } from "@workspace/api-client-react";

export default function SendOverallPage() {
  const { toast } = useToast();
  const [classId, setClassId] = useState("");
  const [channel, setChannel] = useState<"sms" | "email" | "both">("email");
  const [lastResult, setLastResult] = useState<any>(null);
  const { data: classes = [] } = useListClasses();

  const sendMutation = useMutation({
    mutationFn: () => fetch("/api/performance-send-overall", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classId: classId && classId !== "_all" ? classId : null, channel }),
    }).then(r => r.json()),
    onSuccess: (data) => {
      setLastResult(data);
      toast({ title: "Overall results sent!", description: data.message });
    },
  });

  const CHANNELS = [
    { value: "email", label: "Email", icon: Mail, color: "bg-blue-50 border-blue-200 text-blue-700" },
    { value: "sms", label: "SMS", icon: Smartphone, color: "bg-green-50 border-green-200 text-green-700" },
    { value: "both", label: "Email + SMS", icon: Send, color: "bg-purple-50 border-purple-200 text-purple-700" },
  ] as const;

  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Send Overall Performance Results</h2>
        <p className="text-sm text-muted-foreground">Send consolidated performance reports to parents in bulk</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1.5">Filter by Class (optional)</label>
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger className="h-9 text-sm">
              <SelectValue placeholder="All Classes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all" className="text-sm">All Classes</SelectItem>
              {(classes as any[]).map(c => (
                <SelectItem key={c.id} value={c.id} className="text-sm">{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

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

        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
          This will send overall performance summaries (cumulative marks across all tests) to parents of all active students
          {classId && classId !== "_all" ? " in the selected class" : " school-wide"}.
        </div>

        <Button
          onClick={() => sendMutation.mutate()}
          disabled={sendMutation.isPending}
          className="w-full bg-[#1e3a5f] hover:bg-[#1e3a5f]/90"
        >
          <Share2 size={14} className="mr-2" />
          {sendMutation.isPending ? "Sending…" : "Send Overall Results"}
        </Button>
      </div>

      {lastResult && (
        <div className="flex items-start gap-3 p-4 bg-green-50 border border-green-200 rounded-xl">
          <CheckCircle size={18} className="text-green-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-green-800">Overall results sent successfully!</p>
            <p className="text-xs text-green-600 mt-0.5">{lastResult.message}</p>
          </div>
        </div>
      )}
    </div>
  );
}
