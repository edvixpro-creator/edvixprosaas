import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { BarChart2, Users, DollarSign, CreditCard, Settings, FileText, Share2, Target, FolderOpen } from "lucide-react";
import OverviewTab from "./overview";
import AffiliatesTab from "./affiliates-tab";
import CommissionsTab from "./commissions";
import PayoutsTab from "./payouts";
import SettingsTab from "./settings";
import ReportsTab from "./reports";
import LeadsTab from "./leads";
import ResourcesTab from "./resources";

const TABS = [
  { value: "overview",     label: "Overview",     icon: BarChart2 },
  { value: "affiliates",   label: "Affiliates",   icon: Users },
  { value: "leads",        label: "Leads",        icon: Target },
  { value: "commissions",  label: "Commissions",  icon: DollarSign },
  { value: "payouts",      label: "Payouts",      icon: CreditCard },
  { value: "resources",    label: "Resources",    icon: FolderOpen },
  { value: "reports",      label: "Reports",      icon: FileText },
  { value: "settings",     label: "Settings",     icon: Settings },
];

export default function AffiliatesPage() {
  const [tab, setTab] = useState("overview");
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="bg-[#1e3a5f] p-2 rounded-lg">
          <Share2 size={18} className="text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-[#1e3a5f]">Affiliate Marketing</h1>
          <p className="text-sm text-muted-foreground">Manage affiliate partners, referral commissions, and payouts</p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex flex-wrap h-auto gap-1 bg-gray-100 p-1 rounded-lg">
          {TABS.map(({ value, label, icon: Icon }) => (
            <TabsTrigger key={value} value={value}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 data-[state=active]:bg-[#1e3a5f] data-[state=active]:text-white rounded-md">
              <Icon size={13} /> {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview">    <OverviewTab    onNavigate={setTab} /></TabsContent>
        <TabsContent value="affiliates">  <AffiliatesTab  onNavigate={setTab} /></TabsContent>
        <TabsContent value="leads">       <LeadsTab       onNavigate={setTab} /></TabsContent>
        <TabsContent value="commissions"> <CommissionsTab onNavigate={setTab} /></TabsContent>
        <TabsContent value="payouts">     <PayoutsTab     onNavigate={setTab} /></TabsContent>
        <TabsContent value="resources">  <ResourcesTab   onNavigate={setTab} /></TabsContent>
        <TabsContent value="reports">     <ReportsTab     onNavigate={setTab} /></TabsContent>
        <TabsContent value="settings">    <SettingsTab    onNavigate={setTab} /></TabsContent>
      </Tabs>
    </div>
  );
}
