import { useState, useMemo } from "react";
import {
  useListFeeStructures,
  useListClasses,
  useListTerms,
  useListFeeHeads,
  useGenerateFeeInvoices,
  getListFeeInvoicesQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  Zap, Calendar, Users, BookOpen, AlertCircle, CheckCircle2, Loader2,
} from "lucide-react";

const THIS_YEAR = new Date().getFullYear();
const MONTH_OPTIONS = [THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1].flatMap((y) =>
  Array.from({ length: 12 }, (_, i) => ({
    value: `${y}-${String(i + 1).padStart(2, "0")}`,
    label: `${new Date(y, i, 1).toLocaleString("default", { month: "long" })} ${y}`,
  }))
);

const QUARTERS = [
  { value: "Q1", label: "Q1 – Jan, Feb, Mar" },
  { value: "Q2", label: "Q2 – Apr, May, Jun" },
  { value: "Q3", label: "Q3 – Jul, Aug, Sep" },
  { value: "Q4", label: "Q4 – Oct, Nov, Dec" },
];

function fmt(n: number) {
  return "Rs " + n.toLocaleString("en-PK", { minimumFractionDigits: 0 });
}

export default function FeeGenerationPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [periodType, setPeriodType] = useState<"monthly" | "quarterly" | "yearly">("monthly");
  const [month, setMonth] = useState(
    `${THIS_YEAR}-${String(new Date().getMonth() + 1).padStart(2, "0")}`
  );
  const [quarter, setQuarter] = useState("Q1");
  const [year, setYear] = useState(String(THIS_YEAR));
  const [classId, setClassId] = useState("all");
  const [selectedHeads, setSelectedHeads] = useState<string[]>([]);
  const [generated, setGenerated] = useState<{ classId: string; month: string }[]>([]);

  const { data: classes = [], isLoading: loadingClasses } = useListClasses();
  const { data: structures = [] } = useListFeeStructures({});
  const { data: heads = [] } = useListFeeHeads({});
  const { data: terms = [] } = useListTerms({});
  const { mutateAsync: generate, isPending } = useGenerateFeeInvoices();

  const quarterMonths = useMemo(() => {
    const map: Record<string, string[]> = {
      Q1: ["01", "02", "03"], Q2: ["04", "05", "06"],
      Q3: ["07", "08", "09"], Q4: ["10", "11", "12"],
    };
    return (map[quarter] || []).map((m) => `${year}-${m}`);
  }, [quarter, year]);

  const yearMonths = useMemo(
    () => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`),
    [year]
  );

  const monthsToGenerate = useMemo(() => {
    if (periodType === "monthly") return [month];
    if (periodType === "quarterly") return quarterMonths;
    return yearMonths;
  }, [periodType, month, quarterMonths, yearMonths]);

  const targetClasses = classId === "all" ? classes : classes.filter((c) => c.id === classId);

  const matchingStructures = structures.filter((s) => {
    const classMatch = classId === "all" || !s.classId || s.classId === classId;
    const headMatch = selectedHeads.length === 0 || !s.feeHeadId || selectedHeads.includes(s.feeHeadId);
    return classMatch && headMatch;
  });

  const estimatedInvoices = targetClasses.length * monthsToGenerate.length * (matchingStructures.length || 1);

  const toggleHead = (id: string) =>
    setSelectedHeads((prev) => (prev.includes(id) ? prev.filter((h) => h !== id) : [...prev, id]));

  const handleGenerate = async (cId: string, m: string) => {
    // Find fee structures that apply to this class + month combination
    const relevant = structures.filter((s) => {
      const classMatch = !s.classId || s.classId === cId;
      const headMatch = selectedHeads.length === 0 || !s.feeHeadId || selectedHeads.includes(s.feeHeadId);
      const monthMatch = !s.month || s.month === m;
      return classMatch && headMatch && monthMatch;
    });

    if (relevant.length === 0) {
      toast({
        title: "No matching structures",
        description: `No fee structures found for this class/month. Create fee structures first.`,
        variant: "destructive",
      });
      return;
    }

    let totalCreated = 0;
    let anyError = false;
    for (const structure of relevant) {
      try {
        const res = await generate({ structureId: structure.id });
        totalCreated += (res as any)?.created ?? 0;
      } catch {
        anyError = true;
      }
    }

    setGenerated((prev) => [...prev, { classId: cId, month: m }]);
    await qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });

    if (anyError && totalCreated === 0) {
      toast({ title: "Failed", description: "Could not generate invoices.", variant: "destructive" });
    } else {
      toast({
        title: "Invoices generated",
        description: `${totalCreated} invoice${totalCreated !== 1 ? "s" : ""} created across ${relevant.length} structure${relevant.length !== 1 ? "s" : ""}.`,
      });
    }
  };

  const handleBulkGenerate = async () => {
    for (const cls of targetClasses) {
      for (const m of monthsToGenerate) {
        await handleGenerate(cls.id, m);
      }
    }
  };

  const wasGenerated = (cId: string, m: string) =>
    generated.some((g) => g.classId === cId && g.month === m);

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Fee Generation</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Generate fee invoices for students by month, quarter, or full year
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Config */}
        <div className="lg:col-span-2 space-y-5">
          {/* Period Type */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" />
                Generation Period
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                {(["monthly", "quarterly", "yearly"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setPeriodType(t)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors capitalize ${
                      periodType === t
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-gray-700 border-gray-200 hover:border-blue-300"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {periodType === "monthly" && (
                  <div className="space-y-1.5">
                    <Label>Month</Label>
                    <Select value={month} onValueChange={setMonth}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {MONTH_OPTIONS.map((m) => (
                          <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {periodType === "quarterly" && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Quarter</Label>
                      <Select value={quarter} onValueChange={setQuarter}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {QUARTERS.map((q) => <SelectItem key={q.value} value={q.value}>{q.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Year</Label>
                      <Select value={year} onValueChange={setYear}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {[THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1].map((y) => (
                            <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
                {periodType === "yearly" && (
                  <div className="space-y-1.5">
                    <Label>Academic Year</Label>
                    <Select value={year} onValueChange={setYear}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {[THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1].map((y) => (
                          <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {monthsToGenerate.map((m) => (
                  <Badge key={m} variant="secondary" className="text-xs">{m}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Class Selection */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-purple-600" />
                Target Class
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingClasses ? (
                <Skeleton className="h-10 w-full" />
              ) : (
                <Select value={classId} onValueChange={setClassId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes ({classes.length})</SelectItem>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} — Grade {c.gradeLevel} {c.section}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </CardContent>
          </Card>

          {/* Fee Heads */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Fee Heads (optional filter)</CardTitle>
            </CardHeader>
            <CardContent>
              {heads.length === 0 ? (
                <p className="text-sm text-gray-400">No fee heads configured</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {heads.map((h) => (
                    <label key={h.id} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={selectedHeads.includes(h.id)}
                        onCheckedChange={() => toggleHead(h.id)}
                      />
                      <span className="text-sm">{h.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Preview & Generate */}
        <div className="space-y-4">
          <Card className="border-blue-200 bg-blue-50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-blue-700">Generation Preview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Classes</span>
                <span className="font-semibold">{targetClasses.length}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Months</span>
                <span className="font-semibold">{monthsToGenerate.length}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Structures matched</span>
                <span className="font-semibold">{matchingStructures.length}</span>
              </div>
              <div className="border-t pt-3 flex items-center justify-between">
                <span className="text-gray-700 font-medium">Est. Invoices</span>
                <span className="text-2xl font-bold text-blue-700">{estimatedInvoices}</span>
              </div>
            </CardContent>
          </Card>

          <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-sm text-orange-700">
            <AlertCircle className="w-4 h-4 inline mr-1.5" />
            Existing invoices for the same student+month won't be duplicated.
          </div>

          <Button
            onClick={handleBulkGenerate}
            disabled={isPending || targetClasses.length === 0}
            className="w-full bg-blue-600 hover:bg-blue-700"
          >
            {isPending ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generating…</>
            ) : (
              <><Zap className="w-4 h-4 mr-2" /> Generate Invoices</>
            )}
          </Button>

          {/* Per-class controls */}
          {classId !== "all" && monthsToGenerate.length <= 3 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-gray-500">Or generate per month</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {targetClasses.slice(0, 1).map((cls) =>
                  monthsToGenerate.map((m) => (
                    <div key={m} className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">{m}</span>
                      {wasGenerated(cls.id, m) ? (
                        <Badge className="bg-green-100 text-green-700 text-xs gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Done
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 text-xs"
                          onClick={() => handleGenerate(cls.id, m)}
                          disabled={isPending}
                        >
                          Generate
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
