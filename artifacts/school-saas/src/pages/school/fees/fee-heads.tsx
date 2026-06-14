import { useState, useMemo } from "react";
import {
  useListFeeHeads,
  useCreateFeeHead,
  useUpdateFeeHead,
  useDeleteFeeHead,
  getListFeeHeadsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Pencil, Trash2, Search, Package, RefreshCw, Shield,
  Tag, CheckCircle2, XCircle, Filter, MoreVertical,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const CATEGORIES = [
  { value: "tuition",     label: "Tuition Fee" },
  { value: "admission",   label: "Admission Fee" },
  { value: "registration",label: "Registration Fee" },
  { value: "security",    label: "Security Deposit" },
  { value: "transport",   label: "Transport Fee" },
  { value: "examination", label: "Examination Fee" },
  { value: "library",     label: "Library Fee" },
  { value: "lab",         label: "Lab Charges" },
  { value: "activity",    label: "Activity Fee" },
  { value: "annual",      label: "Annual Fund" },
  { value: "ell",         label: "ELL Charges" },
  { value: "steam",       label: "STEAM Charges" },
  { value: "other",       label: "Custom / Other" },
];

const FEE_TYPES = [
  { value: "monthly",   label: "Monthly" },
  { value: "one-time",  label: "One-Time" },
  { value: "annual",    label: "Annual" },
  { value: "quarterly", label: "Quarterly" },
];

const BLANK = {
  name: "",
  category: "tuition",
  description: "",
  feeType: "monthly",
  isActive: true,
  isRefundable: false,
  isSecurity: false,
  taxApplicable: false,
};

type HeadForm = typeof BLANK;

function categoryLabel(c: string) {
  return CATEGORIES.find((x) => x.value === c)?.label ?? c;
}

function feeTypeLabel(t: string) {
  return FEE_TYPES.find((x) => x.value === t)?.label ?? t;
}

export default function FeeHeadsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: heads = [], isLoading } = useListFeeHeads({});
  const createHead = useCreateFeeHead();
  const updateHead = useUpdateFeeHead();
  const deleteHead = useDeleteFeeHead();

  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<HeadForm>(BLANK);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let list = [...heads];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          categoryLabel(h.category).toLowerCase().includes(q)
      );
    }
    if (filterType !== "all") list = list.filter((h) => h.feeType === filterType);
    if (filterStatus === "active") list = list.filter((h) => h.isActive);
    if (filterStatus === "inactive") list = list.filter((h) => !h.isActive);
    return list;
  }, [heads, search, filterType, filterStatus]);

  const stats = useMemo(() => ({
    total: heads.length,
    active: heads.filter((h) => h.isActive).length,
    refundable: heads.filter((h) => h.isRefundable).length,
    security: heads.filter((h) => h.isSecurity).length,
    monthly: heads.filter((h) => h.feeType === "monthly").length,
    oneTime: heads.filter((h) => h.feeType === "one-time").length,
  }), [heads]);

  function openAdd() {
    setEditing(null);
    setForm(BLANK);
    setOpen(true);
  }

  function openEdit(h: typeof heads[0]) {
    setEditing(h.id);
    setForm({
      name: h.name,
      category: h.category,
      description: h.description ?? "",
      feeType: h.feeType ?? "monthly",
      isActive: h.isActive,
      isRefundable: h.isRefundable ?? false,
      isSecurity: h.isSecurity ?? false,
      taxApplicable: h.taxApplicable ?? false,
    });
    setOpen(true);
  }

  function setF<K extends keyof HeadForm>(k: K, v: HeadForm[K]) {
    setForm((p) => ({ ...p, [k]: v }));
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        description: form.description || null,
        feeType: form.feeType,
        isActive: form.isActive,
        isRefundable: form.isRefundable,
        isSecurity: form.isSecurity,
        taxApplicable: form.taxApplicable,
      };
      if (editing) {
        await updateHead.mutateAsync({ params: { headId: editing }, body: payload });
        toast({ title: "Fee head updated" });
      } else {
        await createHead.mutateAsync({ body: payload });
        toast({ title: "Fee head created" });
      }
      qc.invalidateQueries({ queryKey: getListFeeHeadsQueryKey() });
      setOpen(false);
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteHead.mutateAsync({ params: { headId: id } });
      qc.invalidateQueries({ queryKey: getListFeeHeadsQueryKey() });
      toast({ title: "Fee head deactivated" });
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    } finally {
      setDeleteConfirm(null);
    }
  }

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Package className="h-5 w-5 text-blue-600" /> Fee Heads Management
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Define and manage all fee categories — tuition, security, transport and more
          </p>
        </div>
        <Button onClick={openAdd} className="gap-1.5 bg-blue-600 hover:bg-blue-700">
          <Plus className="h-4 w-4" /> Add Fee Head
        </Button>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
        {[
          { label: "Total", value: stats.total, color: "bg-gray-50 border-gray-200 text-gray-700" },
          { label: "Active", value: stats.active, color: "bg-emerald-50 border-emerald-200 text-emerald-700" },
          { label: "Monthly", value: stats.monthly, color: "bg-blue-50 border-blue-200 text-blue-700" },
          { label: "One-Time", value: stats.oneTime, color: "bg-violet-50 border-violet-200 text-violet-700" },
          { label: "Refundable", value: stats.refundable, color: "bg-cyan-50 border-cyan-200 text-cyan-700" },
          { label: "Security", value: stats.security, color: "bg-amber-50 border-amber-200 text-amber-700" },
        ].map((s) => (
          <Card key={s.label} className={`border ${s.color} shadow-none`}>
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold">{s.value}</p>
              <p className="text-xs mt-0.5 font-medium">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card className="border shadow-sm">
        <CardContent className="p-3 flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-gray-400" />
            <Input
              placeholder="Search fee heads..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-36 h-8 text-sm">
              <SelectValue placeholder="Fee Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {FEE_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-32 h-8 text-sm">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
          {(search || filterType !== "all" || filterStatus !== "all") && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs gap-1 text-gray-500"
              onClick={() => { setSearch(""); setFilterType("all"); setFilterStatus("all"); }}
            >
              <RefreshCw className="h-3 w-3" /> Clear
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-2">{Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Package className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">
              {heads.length === 0 ? "No fee heads yet. Add your first fee head to get started." : "No fee heads match the filters."}
            </p>
            {heads.length === 0 && (
              <Button onClick={openAdd} size="sm" className="mt-3 gap-1">
                <Plus className="h-3.5 w-3.5" /> Add Fee Head
              </Button>
            )}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="text-xs font-semibold">Name</TableHead>
                <TableHead className="text-xs font-semibold">Category</TableHead>
                <TableHead className="text-xs font-semibold">Fee Type</TableHead>
                <TableHead className="text-xs font-semibold">Attributes</TableHead>
                <TableHead className="text-xs font-semibold">Status</TableHead>
                <TableHead className="text-xs font-semibold text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((h) => (
                <TableRow key={h.id} className="hover:bg-gray-50/70">
                  <TableCell>
                    <div>
                      <p className="font-medium text-sm text-gray-900">{h.name}</p>
                      {h.description && (
                        <p className="text-xs text-gray-400 truncate max-w-[200px]">{h.description}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                      {categoryLabel(h.category)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`text-xs ${
                        h.feeType === "monthly"
                          ? "bg-violet-50 text-violet-700 border-violet-200"
                          : h.feeType === "one-time"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-indigo-50 text-indigo-700 border-indigo-200"
                      }`}
                    >
                      {feeTypeLabel(h.feeType)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1 flex-wrap">
                      {h.isRefundable && (
                        <Badge className="text-xs bg-cyan-50 text-cyan-700 border-cyan-200" variant="outline">
                          <RefreshCw className="h-2.5 w-2.5 mr-1" /> Refundable
                        </Badge>
                      )}
                      {h.isSecurity && (
                        <Badge className="text-xs bg-amber-50 text-amber-700 border-amber-200" variant="outline">
                          <Shield className="h-2.5 w-2.5 mr-1" /> Security
                        </Badge>
                      )}
                      {h.taxApplicable && (
                        <Badge className="text-xs bg-slate-50 text-slate-700 border-slate-200" variant="outline">
                          <Tag className="h-2.5 w-2.5 mr-1" /> Tax
                        </Badge>
                      )}
                      {!h.isRefundable && !h.isSecurity && !h.taxApplicable && (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {h.isActive ? (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <CheckCircle2 className="h-3 w-3" /> Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-gray-500 bg-gray-50 px-2 py-0.5 rounded-full border border-gray-200">
                        <XCircle className="h-3 w-3" /> Inactive
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7">
                          <MoreVertical className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="text-sm">
                        <DropdownMenuItem onClick={() => openEdit(h)} className="gap-2">
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setDeleteConfirm(h.id)}
                          className="gap-2 text-red-600 focus:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Deactivate
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-4 w-4 text-blue-600" />
              {editing ? "Edit Fee Head" : "Add New Fee Head"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            {/* Name */}
            <div className="space-y-1.5">
              <Label>Fee Head Name <span className="text-red-500">*</span></Label>
              <Input
                placeholder="e.g. Tuition Fee, Transport Fee"
                value={form.name}
                onChange={(e) => setF("name", e.target.value)}
              />
            </div>

            {/* Category + Fee Type */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setF("category", v)}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Fee Type</Label>
                <Select value={form.feeType} onValueChange={(v) => setF("feeType", v)}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FEE_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label>Description <span className="text-gray-400 text-xs">(optional)</span></Label>
              <Textarea
                placeholder="Brief description of this fee head..."
                value={form.description}
                onChange={(e) => setF("description", e.target.value)}
                rows={2}
                className="resize-none"
              />
            </div>

            {/* Toggle Properties */}
            <div className="border rounded-lg p-3 space-y-3 bg-gray-50">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Properties</p>
              {[
                { key: "isActive" as const,     label: "Active",          desc: "Fee head is available for use",       icon: CheckCircle2 },
                { key: "isRefundable" as const,  label: "Refundable",      desc: "This fee can be refunded to students", icon: RefreshCw },
                { key: "isSecurity" as const,    label: "Security Deposit",desc: "Treat as security deposit",            icon: Shield },
                { key: "taxApplicable" as const, label: "Tax Applicable",  desc: "Apply tax on this fee",               icon: Tag },
              ].map((prop) => (
                <div key={prop.key} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <prop.icon className="h-3.5 w-3.5 text-gray-500" />
                    <div>
                      <p className="text-sm font-medium text-gray-800">{prop.label}</p>
                      <p className="text-xs text-gray-400">{prop.desc}</p>
                    </div>
                  </div>
                  <Switch
                    checked={form[prop.key]}
                    onCheckedChange={(v) => setF(prop.key, v)}
                  />
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
              {saving ? "Saving..." : editing ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Deactivate Fee Head?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            This fee head will be deactivated and hidden from new assignments. Existing records will not be affected.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirm && handleDelete(deleteConfirm)}
            >
              Deactivate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
