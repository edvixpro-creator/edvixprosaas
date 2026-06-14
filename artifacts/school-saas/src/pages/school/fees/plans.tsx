import { useState, useMemo } from "react";
import { Link } from "wouter";
import {
  useListClasses,
  useListFeeStructures,
  useListTerms,
  useListFeeHeads,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BookOpen, Search, Filter, DollarSign, Users, FileText, ChevronDown, ChevronUp,
} from "lucide-react";

function fmt(n: number) {
  return "Rs " + n.toLocaleString("en-PK", { minimumFractionDigits: 0 });
}

export default function ClassFeeePlansPage() {
  const [search, setSearch] = useState("");
  const [termFilter, setTermFilter] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data: classes = [], isLoading: loadingClasses } = useListClasses();
  const { data: structures = [], isLoading: loadingStructures } = useListFeeStructures({});
  const { data: terms = [] } = useListTerms({});
  const { data: heads = [] } = useListFeeHeads({});

  const filtered = useMemo(() => {
    return classes.filter((c) =>
      `${c.name} ${c.gradeLevel} ${c.section}`.toLowerCase().includes(search.toLowerCase())
    );
  }, [classes, search]);

  const getStructuresForClass = (classId: string) => {
    return structures.filter((s) => {
      const matchClass = !s.classId || s.classId === classId;
      const matchTerm = termFilter === "all" || !s.termId || s.termId === termFilter;
      return matchClass && matchTerm;
    });
  };

  const totalForClass = (classId: string) =>
    getStructuresForClass(classId).reduce((sum, s) => sum + s.amount, 0);

  const isLoading = loadingClasses || loadingStructures;

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Class-wise Fee Plans</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            View and manage fee structures assigned to each class
          </p>
        </div>
        <Link href="/fees/structures">
          <Button variant="outline" size="sm">
            <FileText className="w-4 h-4 mr-2" />
            Manage Structures
          </Button>
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-gray-500 font-medium">Total Classes</p>
            <p className="text-2xl font-bold mt-1">{classes.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-gray-500 font-medium">Fee Structures</p>
            <p className="text-2xl font-bold mt-1">{structures.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-gray-500 font-medium">Fee Heads</p>
            <p className="text-2xl font-bold mt-1">{heads.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-gray-500 font-medium">Active Terms</p>
            <p className="text-2xl font-bold mt-1">{terms.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search class..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={termFilter} onValueChange={setTermFilter}>
          <SelectTrigger className="w-full sm:w-48">
            <Filter className="w-4 h-4 mr-2 text-gray-400" />
            <SelectValue placeholder="All Terms" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Terms</SelectItem>
            {terms.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name} ({t.academicYear})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Class Fee Plan Cards */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-40" />
            No classes found
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((cls) => {
            const clsStructures = getStructuresForClass(cls.id);
            const total = totalForClass(cls.id);
            const isOpen = expanded === cls.id;
            return (
              <Card key={cls.id} className="overflow-hidden">
                <div
                  className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 transition-colors"
                  onClick={() => setExpanded(isOpen ? null : cls.id)}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                      <BookOpen className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{cls.name}</p>
                      <p className="text-xs text-gray-500">
                        Grade {cls.gradeLevel} • Section {cls.section} • {cls.academicYear}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-right hidden sm:block">
                      <p className="text-xs text-gray-500">Total Fee Plan</p>
                      <p className="font-bold text-gray-900">{fmt(total)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={clsStructures.length > 0 ? "default" : "secondary"}>
                        {clsStructures.length} structure{clsStructures.length !== 1 ? "s" : ""}
                      </Badge>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t bg-gray-50 px-5 py-4">
                    {clsStructures.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-4">
                        No fee structures assigned to this class.{" "}
                        <Link href="/fees/structures" className="text-blue-600 hover:underline">
                          Add one
                        </Link>
                      </p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Structure Name</TableHead>
                            <TableHead>Fee Head</TableHead>
                            <TableHead>Period</TableHead>
                            <TableHead>Amount</TableHead>
                            <TableHead>Due Date</TableHead>
                            <TableHead>Late Fine</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {clsStructures.map((s) => {
                            const head = heads.find((h) => h.id === s.feeHeadId);
                            return (
                              <TableRow key={s.id}>
                                <TableCell className="font-medium">{s.name}</TableCell>
                                <TableCell>
                                  {head ? (
                                    <Badge variant="outline" className="text-xs">
                                      {head.name}
                                    </Badge>
                                  ) : (
                                    <span className="text-gray-400 text-xs">—</span>
                                  )}
                                </TableCell>
                                <TableCell className="text-sm text-gray-600">
                                  {s.month || "—"}
                                </TableCell>
                                <TableCell className="font-semibold text-green-700">
                                  {fmt(s.amount)}
                                </TableCell>
                                <TableCell className="text-sm text-gray-600">
                                  {s.dueDate || "—"}
                                </TableCell>
                                <TableCell className="text-sm">
                                  {s.lateFineType ? (
                                    <span className="text-orange-600">
                                      {s.lateFineType === "fixed"
                                        ? `Rs ${s.lateFineAmount} after ${s.lateFineAfterDays}d`
                                        : `${s.lateFineAmount}% after ${s.lateFineAfterDays}d`}
                                    </span>
                                  ) : (
                                    <span className="text-gray-400">None</span>
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
