import { useState } from "react";
import { useListStudents, getListStudentsQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useTheme } from "@/contexts/theme-context";
import { RemarkBadge } from "@/components/remark-badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate } from "./student-status";

const CERTIFICATE_TYPES = [
  { value: "bonafide", label: "Bonafide Certificate" },
  { value: "character", label: "Character Certificate" },
  { value: "transfer", label: "Transfer Certificate" },
];

const CERTIFICATE_BODY: Record<string, (name: string) => string> = {
  bonafide: (name) =>
    `This is to certify that ${name} is a bonafide student of this institution and is enrolled in the records of the school.`,
  character: (name) =>
    `This is to certify that ${name} has been a student of good moral character and conduct during the period of study at this institution.`,
  transfer: (name) =>
    `This is to certify that ${name} has been granted a transfer and has no dues pending with this institution.`,
};

export default function StudentCertificatesPage() {
  const [studentId, setStudentId] = useState("");
  const [type, setType] = useState("bonafide");
  const { logoUrl: schoolLogo } = useTheme();
  const { data: students, isLoading } = useListStudents(
    {},
    { query: { queryKey: getListStudentsQueryKey({}) } },
  );

  const student = (students ?? []).find((s) => s.id === studentId);
  const typeLabel = CERTIFICATE_TYPES.find((t) => t.value === type)?.label ?? "";

  if (isLoading) {
    return <Skeleton className="h-96" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Student Certificates</h1>
          <p className="text-muted-foreground">Generate and print student certificates</p>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-2">
            <Label>Student</Label>
            <Select value={studentId} onValueChange={setStudentId}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {students?.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} ({s.admissionNo})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CERTIFICATE_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => window.print()} disabled={!student}>
            Print
          </Button>
        </div>
      </div>

      {student ? (
        <Card className="mx-auto max-w-3xl border-2">
          <CardContent className="space-y-8 p-12 text-center">
            {/* School letterhead */}
            {schoolLogo && (
              <div className="flex justify-center">
                <img src={schoolLogo} alt="School logo" className="h-20 w-20 object-contain" />
              </div>
            )}
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-2xl font-bold uppercase tracking-wide">{typeLabel}</h2>
              <RemarkBadge studentId={studentId} size={22} />
            </div>
            <div className="h-px bg-border" />
            <p className="text-lg leading-relaxed">
              {CERTIFICATE_BODY[type](`${student.firstName} ${student.lastName}`)}
            </p>
            <div className="mx-auto grid max-w-md grid-cols-2 gap-x-8 gap-y-2 text-left text-sm">
              <span className="text-muted-foreground">Admission No</span>
              <span className="font-medium">{student.admissionNo}</span>
              <span className="text-muted-foreground">Class</span>
              <span className="font-medium">{student.className ?? "-"}</span>
              <span className="text-muted-foreground">Date of Birth</span>
              <span className="font-medium">{formatDate(student.dateOfBirth)}</span>
              <span className="text-muted-foreground">Date Issued</span>
              <span className="font-medium">{new Date().toLocaleDateString()}</span>
            </div>
            <div className="flex justify-between pt-12 text-sm">
              <div className="border-t pt-2">Class Teacher</div>
              <div className="border-t pt-2">Principal</div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-md border py-16 text-center text-muted-foreground">
          Select a student to generate a certificate
        </div>
      )}
    </div>
  );
}
