import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Save, UserMinus, CalendarX, Clock, Timer, SlidersHorizontal, CheckCircle2 } from "lucide-react";

const apiFetch = async (path: string, opts?: RequestInit) => {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
};

const DEDUCTION_TYPES = [
  { value: "per_day_percentage", label: "% of Daily Salary" },
  { value: "fixed_amount", label: "Fixed Amount (PKR)" },
  { value: "half_day_salary", label: "Half Day Salary" },
];

const ALLOWED_COUNTS = Array.from({ length: 11 }, (_, i) => i);

const DEFAULT_POLICY = {
  absentDeductionEnabled: true,
  absentDeductionType: "per_day_percentage",
  absentDeductionValue: 100,
  leaveDeductionEnabled: true,
  leaveDeductionType: "per_day_percentage",
  leaveAllowedMonthly: 1,
  leaveDeductionValue: 100,
  lateArrivalDeductionEnabled: true,
  lateArrivalDeductionType: "per_day_percentage",
  lateArrivalAllowedMonthly: 0,
  lateArrivalDeductionValue: 33,
  shortLeaveDeductionEnabled: true,
  shortLeaveDeductionType: "per_day_percentage",
  shortLeaveAllowedMonthly: 0,
  shortLeaveDeductionValue: 50,
};

type Policy = typeof DEFAULT_POLICY;

const SECTIONS = [
  {
    key: "absent" as const,
    enabledKey: "absentDeductionEnabled" as keyof Policy,
    label: "Absent Deduction",
    description: "Deducted when employee is absent without approval",
    icon: UserMinus,
    accent: "#ef4444",
    bg: "bg-red-50",
    iconBg: "bg-red-100",
    iconColor: "text-red-600",
    ring: "ring-red-200",
    typeKey: "absentDeductionType" as keyof Policy,
    valueKey: "absentDeductionValue" as keyof Policy,
    allowedKey: null,
    allowedLabel: null,
  },
  {
    key: "leave" as const,
    enabledKey: "leaveDeductionEnabled" as keyof Policy,
    label: "Leave Deduction",
    description: "Applied when approved leaves exceed monthly allowance",
    icon: CalendarX,
    accent: "#0d9488",
    bg: "bg-teal-50",
    iconBg: "bg-teal-100",
    iconColor: "text-teal-600",
    ring: "ring-teal-200",
    typeKey: "leaveDeductionType" as keyof Policy,
    valueKey: "leaveDeductionValue" as keyof Policy,
    allowedKey: "leaveAllowedMonthly" as keyof Policy,
    allowedLabel: "Allowed Leaves / Month",
  },
  {
    key: "lateArrival" as const,
    enabledKey: "lateArrivalDeductionEnabled" as keyof Policy,
    label: "Late Arrival Deduction",
    description: "Penalty for arriving after the scheduled start time",
    icon: Clock,
    accent: "#f97316",
    bg: "bg-orange-50",
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
    ring: "ring-orange-200",
    typeKey: "lateArrivalDeductionType" as keyof Policy,
    valueKey: "lateArrivalDeductionValue" as keyof Policy,
    allowedKey: "lateArrivalAllowedMonthly" as keyof Policy,
    allowedLabel: "Allowed Late Arrivals / Month",
  },
  {
    key: "shortLeave" as const,
    enabledKey: "shortLeaveDeductionEnabled" as keyof Policy,
    label: "Short Leave Deduction",
    description: "Partial deduction for leaving early or short absences",
    icon: Timer,
    accent: "#16a34a",
    bg: "bg-green-50",
    iconBg: "bg-green-100",
    iconColor: "text-green-600",
    ring: "ring-green-200",
    typeKey: "shortLeaveDeductionType" as keyof Policy,
    valueKey: "shortLeaveDeductionValue" as keyof Policy,
    allowedKey: "shortLeaveAllowedMonthly" as keyof Policy,
    allowedLabel: "Allowed Short Leaves / Month",
  },
];

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
        checked ? "bg-[#1e3a5f]" : "bg-gray-200"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform duration-200 ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export default function PayrollPolicy() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [policy, setPolicy] = useState<Policy>(DEFAULT_POLICY);
  const [saved, setSaved] = useState(false);

  const { data, isLoading } = useQuery<Policy>({
    queryKey: ["payroll-policy"],
    queryFn: () => apiFetch("/api/payroll-policy"),
  });

  useEffect(() => {
    if (data) setPolicy({ ...DEFAULT_POLICY, ...data });
  }, [data]);

  const save = useMutation({
    mutationFn: () => apiFetch("/api/payroll-policy", { method: "PUT", body: JSON.stringify(policy) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll-policy"] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      toast({ title: "Payroll policy saved" });
    },
    onError: () => toast({ title: "Failed to save policy", variant: "destructive" }),
  });

  function set<K extends keyof Policy>(key: K, value: Policy[K]) {
    setPolicy((p) => ({ ...p, [key]: value }));
  }

  const enabledCount = SECTIONS.filter((s) => !!policy[s.enabledKey]).length;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#1e3a5f]">
            <SlidersHorizontal className="text-white" size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold">HR Payroll Policy</h2>
            <p className="text-sm text-muted-foreground">Configure deduction rules applied during payroll processing</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-full font-medium">
            {enabledCount} of {SECTIONS.length} rules active
          </span>
          <Button
            onClick={() => save.mutate()}
            disabled={save.isPending || isLoading}
            className={`gap-2 px-5 transition-all ${saved ? "bg-green-600 hover:bg-green-600" : "bg-[#1e3a5f] hover:bg-[#162d4a]"}`}
          >
            {saved ? <CheckCircle2 size={15} /> : <Save size={15} />}
            {save.isPending ? "Saving…" : saved ? "Saved!" : "Save Policy"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {SECTIONS.map((s) => {
          const enabled = !!policy[s.enabledKey];
          const Icon = s.icon;
          return (
            <div
              key={s.key}
              className={`relative rounded-2xl border bg-white shadow-sm transition-all duration-200 overflow-hidden ${
                enabled ? "border-gray-200" : "border-gray-100 opacity-60"
              }`}
              style={{ borderTopColor: enabled ? s.accent : undefined, borderTopWidth: enabled ? 3 : 1 }}
            >
              <div className={`px-5 py-4 ${enabled ? s.bg : "bg-gray-50"} flex items-center justify-between gap-3 transition-colors`}>
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl ${enabled ? s.iconBg : "bg-gray-200"} transition-colors`}>
                    <Icon size={16} className={enabled ? s.iconColor : "text-gray-400"} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold leading-tight">{s.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{s.description}</p>
                  </div>
                </div>
                <Toggle checked={enabled} onChange={(v) => set(s.enabledKey, v as any)} />
              </div>

              <div className={`px-5 py-4 space-y-3 transition-opacity ${!enabled ? "pointer-events-none" : ""}`}>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Deduction Type</label>
                  <Select
                    value={String(policy[s.typeKey])}
                    onValueChange={(v) => set(s.typeKey, v as any)}
                  >
                    <SelectTrigger className="h-9 text-sm bg-gray-50 border-gray-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DEDUCTION_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className={`grid gap-3 ${s.allowedKey ? "grid-cols-2" : "grid-cols-1"}`}>
                  {s.allowedKey && s.allowedLabel && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{s.allowedLabel}</label>
                      <Select
                        value={String(policy[s.allowedKey])}
                        onValueChange={(v) => set(s.allowedKey!, Number(v) as any)}
                      >
                        <SelectTrigger className="h-9 text-sm bg-gray-50 border-gray-200">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ALLOWED_COUNTS.map((n) => (
                            <SelectItem key={n} value={String(n)}>{n === 0 ? "0 (none)" : String(n)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {policy[s.typeKey] === "fixed_amount" ? "Amount (PKR)" : "Deduction %"}
                    </label>
                    <div className="relative">
                      <Input
                        type="number"
                        min={1}
                        max={policy[s.typeKey] === "fixed_amount" ? undefined : 100}
                        value={String(policy[s.valueKey])}
                        onChange={(e) => set(s.valueKey, Number(e.target.value) as any)}
                        className="h-9 text-sm bg-gray-50 border-gray-200 pr-10"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">
                        {policy[s.typeKey] === "fixed_amount" ? "PKR" : "%"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-5 py-4 flex items-start gap-3">
        <div className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
          <span className="text-blue-600 text-[10px] font-bold">i</span>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          These rules are applied automatically during payroll processing. Deductions are calculated based on the attendance records for that month.
          Changes take effect from the next payroll cycle.
        </p>
      </div>
    </div>
  );
}
