import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Shield, Save, BookOpen, GraduationCap, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

interface Perms { viewByTeacher: boolean; viewByStudent: boolean; viewByParent: boolean; }

export default function PermissionsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [perms, setPerms] = useState<Perms>({ viewByTeacher: true, viewByStudent: false, viewByParent: true });

  const { data, isLoading } = useQuery<Perms>({
    queryKey: ["performance-permissions"],
    queryFn: () => fetch("/api/performance-permissions").then(r => r.json()),
  });

  useEffect(() => { if (data) setPerms(data); }, [data]);

  const saveMutation = useMutation({
    mutationFn: (d: Perms) => fetch("/api/performance-permissions", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).then(r => r.json()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["performance-permissions"] }); toast({ title: "Permissions saved" }); },
  });

  const controls = [
    { key: "viewByTeacher" as const, label: "Teachers can view results", desc: "Teachers can see test results and marks for students in their classes", icon: BookOpen, color: "text-blue-600 bg-blue-50" },
    { key: "viewByStudent" as const, label: "Students can view their own results", desc: "Students can see their own marks and remarks in the portal", icon: GraduationCap, color: "text-purple-600 bg-purple-50" },
    { key: "viewByParent" as const, label: "Parents can view results", desc: "Parents can see their child's marks and performance summary", icon: Users, color: "text-green-600 bg-green-50" },
  ];

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Performance Permissions</h2>
        <p className="text-sm text-muted-foreground">Control who can view performance test results</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
          <Shield size={15} className="text-[#1e3a5f]" />
          <p className="text-sm font-semibold text-gray-700">Role-Based Visibility</p>
        </div>
        <div className="divide-y divide-gray-50">
          {controls.map(({ key, label, desc, icon: Icon, color }) => (
            <div key={key} className="flex items-center justify-between p-4">
              <div className="flex items-start gap-3">
                <div className={`p-2 rounded-xl ${color} shrink-0`}>
                  <Icon size={15} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-800">{label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{desc}</p>
                </div>
              </div>
              <Switch
                checked={isLoading ? false : perms[key]}
                onCheckedChange={v => setPerms(prev => ({ ...prev, [key]: v }))}
                disabled={isLoading}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => saveMutation.mutate(perms)} disabled={saveMutation.isPending} className="bg-[#1e3a5f] hover:bg-[#1e3a5f]/90">
          <Save size={14} className="mr-1.5" /> {saveMutation.isPending ? "Saving…" : "Save Permissions"}
        </Button>
      </div>
    </div>
  );
}
