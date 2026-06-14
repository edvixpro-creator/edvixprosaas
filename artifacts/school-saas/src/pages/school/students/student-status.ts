import type { Student, StudentInput } from "@workspace/api-client-react";

export function toStudentInput(student: Student, status: string): StudentInput {
  return {
    firstName: student.firstName,
    lastName: student.lastName,
    email: student.email ?? null,
    admissionNo: student.admissionNo ?? null,
    classId: student.classId ?? null,
    gender: student.gender ?? null,
    dateOfBirth: student.dateOfBirth ?? null,
    guardianName: student.guardianName ?? null,
    guardianPhone: student.guardianPhone ?? null,
    guardianEmail: student.guardianEmail ?? null,
    status,
    photoUrl: student.photoUrl ?? null,
  };
}

export function formatDate(value?: string | null): string {
  if (!value) return "-";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString();
}
