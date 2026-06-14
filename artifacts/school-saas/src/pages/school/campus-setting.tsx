import { useState, useEffect, useRef } from "react";
import {
  useGetCampusSetting,
  getGetCampusSettingQueryKey,
  useUpdateCampusSetting,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Save, School, MapPin, Phone, Mail, Globe, BookOpen, User, Building2, Upload, Palette, Check, LayoutDashboard, Bell, CheckCircle2, XCircle } from "lucide-react";
import { useTheme, THEME_PRESETS, DASHBOARD_THEMES } from "@/contexts/theme-context";

const TIMEZONES = ["Asia/Karachi","Asia/Kolkata","Asia/Dhaka","UTC","Asia/Dubai","Asia/Riyadh","Europe/London","America/New_York"];
const CURRENCIES = ["PKR","INR","BDT","AED","SAR","USD","GBP","EUR"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

const HEADER_SWATCHES = [
  "#1a2744","#1a3d2a","#3b1f6e","#1e293b","#7f1d1d",
  "#0c4a6e","#78350f","#064e3b","#1e3a5f","#312e81",
  "#374151","#4b5563","#1d4ed8","#0369a1","#6d28d9",
];
const SIDEBAR_SWATCHES = [
  "#1e2d45","#162f21","#2c1660","#0f172a","#5c1515",
  "#0a3553","#5c2907","#054437","#172d47","#25236b",
  "#1f2937","#374151","#1e3a8a","#075985","#4c1d95",
];

export default function CampusSettingPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const {
    logoUrl: themeLogoUrl, setLogoUrl,
    headerColor, setHeaderColor,
    sidebarColor, setSidebarColor,
    themeId, applyTheme,
    dashboardThemeId, setDashboardThemeId,
  } = useTheme();

  const { data: settings, isLoading } = useGetCampusSetting({ query: { queryKey: getGetCampusSettingQueryKey() } });
  const update = useUpdateCampusSetting();

  const [form, setForm] = useState({
    name: "", address: "", phone: "", email: "", logoUrl: "",
    academicYear: "", timezone: "Asia/Karachi", currency: "PKR",
    motto: "", principalName: "", workingDays: "5", sessionStartMonth: "4", admissionPrefix: "ADM",
  });

  const [notifForm, setNotifForm] = useState({
    twilioAccountSid: "",
    twilioAuthToken: "",
    twilioFromNumber: "",
    resendApiKey: "",
    resendFromEmail: "",
  });

  useEffect(() => {
    if (settings) {
      setForm({
        name: settings.name ?? "",
        address: settings.address ?? "",
        phone: settings.phone ?? "",
        email: settings.email ?? "",
        logoUrl: settings.logoUrl ?? "",
        academicYear: settings.academicYear ?? "",
        timezone: settings.timezone ?? "Asia/Karachi",
        currency: settings.currency ?? "PKR",
        motto: settings.motto ?? "",
        principalName: settings.principalName ?? "",
        workingDays: String(settings.workingDays ?? 5),
        sessionStartMonth: String(settings.sessionStartMonth ?? 4),
        admissionPrefix: settings.admissionPrefix ?? "ADM",
      });
      setNotifForm((prev) => ({
        ...prev,
        twilioFromNumber: settings.twilioFromNumber ?? "",
        resendFromEmail: settings.resendFromEmail ?? "",
      }));
    }
  }, [settings]);

  function setField(key: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));
  }

  async function handleSave() {
    try {
      await update.mutateAsync({
        data: {
          name: form.name || null,
          address: form.address || null,
          phone: form.phone || null,
          email: form.email || null,
          logoUrl: form.logoUrl || null,
          academicYear: form.academicYear || null,
          timezone: form.timezone || null,
          currency: form.currency || null,
          motto: form.motto || null,
          principalName: form.principalName || null,
          workingDays: form.workingDays ? parseInt(form.workingDays) : null,
          sessionStartMonth: form.sessionStartMonth ? parseInt(form.sessionStartMonth) : null,
          admissionPrefix: form.admissionPrefix || null,
          twilioAccountSid: notifForm.twilioAccountSid || undefined,
          twilioAuthToken: notifForm.twilioAuthToken || undefined,
          twilioFromNumber: notifForm.twilioFromNumber || null,
          resendApiKey: notifForm.resendApiKey || undefined,
          resendFromEmail: notifForm.resendFromEmail || null,
        },
      });
      setNotifForm({ twilioAccountSid: "", twilioAuthToken: "", twilioFromNumber: "", resendApiKey: "", resendFromEmail: "" });
      qc.invalidateQueries({ queryKey: getGetCampusSettingQueryKey() });
      toast({ title: "Campus settings saved successfully" });
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" });
    }
  }

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result === "string") {
        setLogoUrl(result);
        setForm((f) => ({ ...f, logoUrl: "" }));
      }
    };
    reader.readAsDataURL(file);
  };

  const displayLogo = themeLogoUrl || form.logoUrl;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Campus Settings</h1>
          <p className="text-muted-foreground text-sm">Manage school information, branding, and academic configuration</p>
        </div>
        <Button onClick={handleSave} disabled={update.isPending}>
          <Save size={14} className="mr-1" />{update.isPending ? "Saving..." : "Save Changes"}
        </Button>
      </div>

      {/* General Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Building2 size={18} />General Information</CardTitle>
          <CardDescription>Core school identity and contact details</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label className="flex items-center gap-1"><School size={13} />School Name</Label>
            <Input value={form.name} onChange={setField("name")} placeholder="Enter school name" />
          </div>
          <div className="space-y-1">
            <Label className="flex items-center gap-1"><User size={13} />Principal Name</Label>
            <Input value={form.principalName} onChange={setField("principalName")} placeholder="Principal / Head Teacher" />
          </div>
          <div className="space-y-1">
            <Label className="flex items-center gap-1"><MapPin size={13} />Address</Label>
            <Textarea rows={2} value={form.address} onChange={setField("address")} placeholder="Full school address" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="flex items-center gap-1"><Phone size={13} />Phone</Label>
              <Input value={form.phone} onChange={setField("phone")} placeholder="+92 XXX XXXXXXX" />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-1"><Mail size={13} />Email</Label>
              <Input type="email" value={form.email} onChange={setField("email")} placeholder="school@example.com" />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Motto / Tagline</Label>
            <Input value={form.motto} onChange={setField("motto")} placeholder="e.g. Excellence in Education" />
          </div>
        </CardContent>
      </Card>

      {/* Branding */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Globe size={18} />Branding</CardTitle>
          <CardDescription>Logo and visual identity settings</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Logo preview */}
          {displayLogo && (
            <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/40 border">
              <img
                src={displayLogo}
                alt="Logo preview"
                className="max-h-16 max-w-[120px] object-contain"
                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
              />
              <div>
                <p className="text-sm font-medium">Logo preview</p>
                <p className="text-xs text-muted-foreground">Shown in sidebar and header</p>
                {themeLogoUrl && (
                  <button
                    onClick={() => setLogoUrl("")}
                    className="text-xs text-destructive underline mt-1"
                  >Remove uploaded logo</button>
                )}
              </div>
            </div>
          )}

          {/* Upload file */}
          <div className="space-y-2">
            <Label>Upload Logo</Label>
            <button
              onClick={() => fileRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-lg py-3 text-sm text-muted-foreground hover:border-primary hover:text-primary transition-colors"
            >
              <Upload className="w-4 h-4" />
              Click to upload a logo image file
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogoFile} />
          </div>

          {/* Logo URL */}
          <div className="space-y-1">
            <Label className="flex items-center gap-1"><Globe size={13} />Logo URL</Label>
            <Input
              value={themeLogoUrl.startsWith("data:") ? "" : form.logoUrl}
              onChange={(e) => {
                setField("logoUrl")(e);
                if (e.target.value) setLogoUrl(e.target.value);
              }}
              placeholder="https://example.com/logo.png"
            />
          </div>
        </CardContent>
      </Card>

      {/* Appearance / Themes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Palette size={18} />Appearance &amp; Themes</CardTitle>
          <CardDescription>Choose a theme preset or customise header and sidebar colours</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">

          {/* Theme presets */}
          <div className="space-y-3">
            <Label>Theme Presets</Label>
            <div className="grid grid-cols-5 gap-3">
              {THEME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => applyTheme(preset)}
                  className="group flex flex-col items-center gap-1.5"
                >
                  <div
                    className={`relative w-full aspect-square rounded-lg border-2 transition-all ${
                      themeId === preset.id
                        ? "border-primary scale-105 shadow-md"
                        : "border-border hover:border-primary/60"
                    }`}
                    style={{ background: `linear-gradient(135deg, ${preset.headerColor} 50%, ${preset.sidebarColor} 50%)` }}
                  >
                    {themeId === preset.id && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <Check className="w-4 h-4 text-white drop-shadow" />
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground group-hover:text-foreground font-medium">{preset.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Dashboard Theme */}
          <div className="space-y-3">
            <Label className="flex items-center gap-1.5"><LayoutDashboard size={13} />Dashboard Theme</Label>
            <Select value={dashboardThemeId} onValueChange={setDashboardThemeId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose a theme…" />
              </SelectTrigger>
              <SelectContent>
                {DASHBOARD_THEMES.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    <div className="flex items-center gap-2.5">
                      <div className="flex gap-0.5">
                        {t.cards.slice(0, 5).map((c, i) => (
                          <span
                            key={i}
                            className="inline-block w-3 h-4 rounded-sm"
                            style={{ background: `linear-gradient(to bottom, ${c.from}, ${c.to})` }}
                          />
                        ))}
                      </div>
                      <span>{t.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* live swatch preview */}
            <div className="flex gap-1.5 flex-wrap">
              {(DASHBOARD_THEMES.find(t => t.id === dashboardThemeId) ?? DASHBOARD_THEMES[0]).cards.map((c, i) => (
                <span
                  key={i}
                  className="inline-block w-8 h-5 rounded"
                  style={{ background: `linear-gradient(135deg, ${c.from}, ${c.to})` }}
                />
              ))}
            </div>
          </div>

          {/* Header colour */}
          <div className="space-y-3">
            <Label>Header Colour</Label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={headerColor}
                onChange={(e) => setHeaderColor(e.target.value)}
                className="w-10 h-10 rounded cursor-pointer border border-border bg-transparent p-0.5 shrink-0"
              />
              <Input
                value={headerColor}
                onChange={(e) => setHeaderColor(e.target.value)}
                className="font-mono text-sm uppercase w-32"
                maxLength={7}
              />
              <div
                className="flex-1 h-10 rounded-md border border-border"
                style={{ backgroundColor: headerColor }}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {HEADER_SWATCHES.map((c) => (
                <button
                  key={c}
                  onClick={() => setHeaderColor(c)}
                  title={c}
                  className={`w-8 h-8 rounded-md border-2 transition-transform hover:scale-110 ${
                    headerColor === c ? "border-primary scale-110" : "border-transparent hover:border-border"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {/* Sidebar colour */}
          <div className="space-y-3">
            <Label>Sidebar Colour</Label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={sidebarColor}
                onChange={(e) => setSidebarColor(e.target.value)}
                className="w-10 h-10 rounded cursor-pointer border border-border bg-transparent p-0.5 shrink-0"
              />
              <Input
                value={sidebarColor}
                onChange={(e) => setSidebarColor(e.target.value)}
                className="font-mono text-sm uppercase w-32"
                maxLength={7}
              />
              <div
                className="flex-1 h-10 rounded-md border border-border"
                style={{ backgroundColor: sidebarColor }}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {SIDEBAR_SWATCHES.map((c) => (
                <button
                  key={c}
                  onClick={() => setSidebarColor(c)}
                  title={c}
                  className={`w-8 h-8 rounded-md border-2 transition-transform hover:scale-110 ${
                    sidebarColor === c ? "border-primary scale-110" : "border-transparent hover:border-border"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {/* Live preview */}
          <div className="space-y-2">
            <Label>Live Preview</Label>
            <div className="rounded-xl overflow-hidden border border-border shadow-sm" style={{ height: 100 }}>
              <div className="flex h-full">
                <div className="w-16 flex flex-col items-center pt-3 gap-2" style={{ backgroundColor: sidebarColor }}>
                  {displayLogo ? (
                    <img src={displayLogo} alt="" className="max-w-[32px] max-h-[28px] object-contain" />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-white/20" />
                  )}
                  {[1, 2, 3].map((i) => <div key={i} className="w-9 h-1.5 rounded-full bg-white/20" />)}
                </div>
                <div className="flex-1 flex flex-col">
                  <div className="h-9 flex items-center px-3 gap-2" style={{ backgroundColor: headerColor }}>
                    <div className="w-20 h-1.5 rounded-full bg-white/40" />
                    <div className="flex-1" />
                    <div className="w-4 h-4 rounded-full bg-white/30" />
                  </div>
                  <div className="flex-1 bg-background p-2">
                    <div className="w-24 h-2 rounded-full bg-muted mb-1.5" />
                    <div className="w-36 h-1.5 rounded-full bg-muted" />
                  </div>
                </div>
              </div>
            </div>
          </div>

        </CardContent>
      </Card>

      {/* Notification Providers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Bell size={18} />Notification Providers</CardTitle>
          <CardDescription>Configure Twilio (SMS) and Resend (email) so announcements are actually sent. Leave fields blank to keep using the existing saved credentials.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">

          {/* Twilio */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">Twilio SMS</span>
              {settings?.twilioConfigured ? (
                <span className="flex items-center gap-1 text-xs text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                  <CheckCircle2 size={11} />Configured
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                  <XCircle size={11} />Not configured
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Account SID</Label>
                <Input
                  type="password"
                  value={notifForm.twilioAccountSid}
                  onChange={(e) => setNotifForm((f) => ({ ...f, twilioAccountSid: e.target.value }))}
                  placeholder={settings?.twilioConfigured ? "••••••••  (leave blank to keep)" : "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Auth Token</Label>
                <Input
                  type="password"
                  value={notifForm.twilioAuthToken}
                  onChange={(e) => setNotifForm((f) => ({ ...f, twilioAuthToken: e.target.value }))}
                  placeholder={settings?.twilioConfigured ? "••••••••  (leave blank to keep)" : "Your auth token"}
                  autoComplete="off"
                />
              </div>
              <div className="col-span-2 space-y-1">
                <Label className="text-xs">From Phone Number</Label>
                <Input
                  value={notifForm.twilioFromNumber}
                  onChange={(e) => setNotifForm((f) => ({ ...f, twilioFromNumber: e.target.value }))}
                  placeholder="+14155552671"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-dashed" />

          {/* Resend */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">Resend Email</span>
              {settings?.resendConfigured ? (
                <span className="flex items-center gap-1 text-xs text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                  <CheckCircle2 size={11} />Configured
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                  <XCircle size={11} />Not configured
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">API Key</Label>
                <Input
                  type="password"
                  value={notifForm.resendApiKey}
                  onChange={(e) => setNotifForm((f) => ({ ...f, resendApiKey: e.target.value }))}
                  placeholder={settings?.resendConfigured ? "••••••••  (leave blank to keep)" : "re_xxxxxxxxxxxxxxxxxxxx"}
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">From Email Address</Label>
                <Input
                  type="email"
                  value={notifForm.resendFromEmail}
                  onChange={(e) => setNotifForm((f) => ({ ...f, resendFromEmail: e.target.value }))}
                  placeholder="notifications@yourdomain.com"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              The From address must be a verified domain in your Resend account.
            </p>
          </div>

        </CardContent>
      </Card>

      {/* Academic Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><BookOpen size={18} />Academic Configuration</CardTitle>
          <CardDescription>Academic year, schedule, and regional settings</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label>Current Academic Year</Label>
            <Input value={form.academicYear} onChange={setField("academicYear")} placeholder="e.g. 2025-2026" />
          </div>
          <div className="space-y-1">
            <Label>Session Start Month</Label>
            <Select value={form.sessionStartMonth} onValueChange={(v) => setForm((f) => ({ ...f, sessionStartMonth: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {MONTHS.map((m, i) => <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Admission No. Prefix</Label>
            <div className="flex items-center gap-2">
              <Input
                value={form.admissionPrefix}
                onChange={setField("admissionPrefix")}
                placeholder="e.g. ADM, ST, SCH"
                maxLength={10}
                className="uppercase"
                onInput={(e) => {
                  const el = e.currentTarget;
                  el.value = el.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
                }}
              />
              <span className="text-xs text-muted-foreground whitespace-nowrap px-2 py-1 bg-gray-100 rounded border font-mono">
                {form.admissionPrefix || "ADM"}-0012
              </span>
            </div>
            <p className="text-xs text-muted-foreground">Letters and numbers only. Preview shows the admission number format.</p>
          </div>
          <div className="space-y-1">
            <Label>Working Days per Week</Label>
            <Select value={form.workingDays} onValueChange={(v) => setForm((f) => ({ ...f, workingDays: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {[5, 6].map((d) => <SelectItem key={d} value={String(d)}>{d} days</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Currency</Label>
            <Select value={form.currency} onValueChange={(v) => setForm((f) => ({ ...f, currency: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 space-y-1">
            <Label>Timezone</Label>
            <Select value={form.timezone} onValueChange={(v) => setForm((f) => ({ ...f, timezone: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => <SelectItem key={tz} value={tz}>{tz}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={update.isPending} size="lg">
          <Save size={16} className="mr-2" />{update.isPending ? "Saving..." : "Save All Settings"}
        </Button>
      </div>
    </div>
  );
}
