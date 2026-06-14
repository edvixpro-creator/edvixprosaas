import { useState, useEffect } from "react";
import { useSearch } from "wouter";
import { useListStaff, getListStaffQueryKey } from "@workspace/api-client-react";
import type { Staff } from "@workspace/api-client-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Banknote, LayoutDashboard, ClipboardList, Settings2, Shield, CreditCard, UserCheck, FileText, SlidersHorizontal, UserSquare2 } from "lucide-react";
import PayrollDashboard from "./payroll/dashboard";
import PayrollProcessing from "./payroll/processing";
import SalaryStructure from "./payroll/salary-structure";
import SecurityHolds from "./payroll/security-holds";
import LoansAdvances from "./payroll/loans-advances";
import Settlement from "./payroll/settlement";
import PayrollReports from "./payroll/reports";
import PayrollPolicy from "./payroll/policy";
import StaffProfiles from "./payroll/staff-profiles";

const VALID_TABS = ["dashboard","processing","structure","holds","loans","settlement","reports","policy","profiles"];

export default function PayrollPage() {
  const search = useSearch();
  const tabParam = new URLSearchParams(search).get("tab");
  const [activeTab, setActiveTab] = useState(tabParam && VALID_TABS.includes(tabParam) ? tabParam : "dashboard");

  useEffect(() => {
    if (tabParam && VALID_TABS.includes(tabParam)) setActiveTab(tabParam);
  }, [tabParam]);

  const { data: staff = [] } = useListStaff({ query: { queryKey: getListStaffQueryKey() } });
  const staffList = staff as Staff[];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-[#1e3a5f]">
          <Banknote className="text-white" size={22} />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Payroll & Security Hold</h1>
          <p className="text-muted-foreground text-sm">Complete payroll, holds, loans & settlement management</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted p-1">
          <TabsTrigger value="dashboard" className="flex items-center gap-1.5 text-xs">
            <LayoutDashboard size={13} /> Dashboard
          </TabsTrigger>
          <TabsTrigger value="processing" className="flex items-center gap-1.5 text-xs">
            <ClipboardList size={13} /> Processing
          </TabsTrigger>
          <TabsTrigger value="structure" className="flex items-center gap-1.5 text-xs">
            <Settings2 size={13} /> Salary Structure
          </TabsTrigger>
          <TabsTrigger value="holds" className="flex items-center gap-1.5 text-xs">
            <Shield size={13} /> Security Holds
          </TabsTrigger>
          <TabsTrigger value="loans" className="flex items-center gap-1.5 text-xs">
            <CreditCard size={13} /> Loans & Advances
          </TabsTrigger>
          <TabsTrigger value="settlement" className="flex items-center gap-1.5 text-xs">
            <UserCheck size={13} /> Settlement
          </TabsTrigger>
          <TabsTrigger value="reports" className="flex items-center gap-1.5 text-xs">
            <FileText size={13} /> Reports & Audit
          </TabsTrigger>
          <TabsTrigger value="policy" className="flex items-center gap-1.5 text-xs">
            <SlidersHorizontal size={13} /> HR Policy
          </TabsTrigger>
          <TabsTrigger value="profiles" className="flex items-center gap-1.5 text-xs">
            <UserSquare2 size={13} /> Staff Profiles
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="mt-4">
          <PayrollDashboard staff={staffList} />
        </TabsContent>
        <TabsContent value="processing" className="mt-4">
          <PayrollProcessing staff={staffList} />
        </TabsContent>
        <TabsContent value="structure" className="mt-4">
          <SalaryStructure staff={staffList} />
        </TabsContent>
        <TabsContent value="holds" className="mt-4">
          <SecurityHolds staff={staffList} />
        </TabsContent>
        <TabsContent value="loans" className="mt-4">
          <LoansAdvances staff={staffList} />
        </TabsContent>
        <TabsContent value="settlement" className="mt-4">
          <Settlement staff={staffList} />
        </TabsContent>
        <TabsContent value="reports" className="mt-4">
          <PayrollReports staff={staffList} />
        </TabsContent>
        <TabsContent value="policy" className="mt-4">
          <PayrollPolicy />
        </TabsContent>
        <TabsContent value="profiles" className="mt-4">
          <StaffProfiles staff={staffList} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
