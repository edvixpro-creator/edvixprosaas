import React, { useRef } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useTheme, THEME_PRESETS } from "@/contexts/theme-context";
import { Palette, Upload, Globe } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
}

const HEADER_SWATCHES = [
  "#1a2744", "#1a3d2a", "#3b1f6e", "#1e293b", "#7f1d1d",
  "#0c4a6e", "#78350f", "#064e3b", "#1e3a5f", "#312e81",
];

const SIDEBAR_SWATCHES = [
  "#1e2d45", "#162f21", "#2c1660", "#0f172a", "#5c1515",
  "#0a3553", "#5c2907", "#054437", "#172d47", "#25236b",
];

export default function AppearancePanel({ open, onClose }: Props) {
  const {
    logoUrl, setLogoUrl,
    headerColor, setHeaderColor,
    sidebarColor, setSidebarColor,
    themeId, applyTheme,
  } = useTheme();

  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result === "string") setLogoUrl(result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <SheetContent side="right" className="w-[340px] sm:w-[380px] overflow-y-auto p-0">
        <SheetHeader className="px-5 py-4 border-b">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Palette className="w-4 h-4" />
            Appearance Settings
          </SheetTitle>
        </SheetHeader>

        <div className="px-5 py-5 space-y-7">

          {/* ─── Logo ─── */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-semibold">Branding</span>
            </div>
            <p className="text-xs text-muted-foreground -mt-1">Logo and visual identity settings</p>

            {logoUrl && (
              <div className="flex justify-center">
                <img
                  src={logoUrl}
                  alt="Logo preview"
                  className="h-16 w-auto max-w-[160px] object-contain rounded border border-border p-1 bg-muted/30"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs">Logo URL</Label>
              <Input
                placeholder="https://example.com/logo.png"
                value={logoUrl.startsWith("data:") ? "" : logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                className="text-sm"
              />
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">or</span>
              </div>
            </div>

            <button
              onClick={() => fileRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-lg py-3 text-sm text-muted-foreground hover:border-primary hover:text-primary transition-colors"
            >
              <Upload className="w-4 h-4" />
              Upload logo file
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
          </section>

          {/* ─── Theme Presets ─── */}
          <section className="space-y-3">
            <span className="text-sm font-semibold">Theme Presets</span>
            <div className="grid grid-cols-5 gap-2">
              {THEME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => applyTheme(preset)}
                  title={preset.name}
                  className="group flex flex-col items-center gap-1"
                >
                  <div
                    className={`w-full aspect-square rounded-md border-2 transition-all ${
                      themeId === preset.id
                        ? "border-primary scale-105 shadow-md"
                        : "border-transparent hover:border-primary/50"
                    }`}
                    style={{ background: `linear-gradient(135deg, ${preset.headerColor} 50%, ${preset.sidebarColor} 50%)` }}
                  />
                  <span className="text-[10px] text-muted-foreground group-hover:text-foreground">{preset.name}</span>
                </button>
              ))}
            </div>
          </section>

          {/* ─── Header Color ─── */}
          <section className="space-y-3">
            <span className="text-sm font-semibold">Header Color</span>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={headerColor}
                onChange={(e) => setHeaderColor(e.target.value)}
                className="w-10 h-10 rounded cursor-pointer border border-border bg-transparent p-0.5"
              />
              <Input
                value={headerColor}
                onChange={(e) => setHeaderColor(e.target.value)}
                className="font-mono text-sm uppercase"
                maxLength={7}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {HEADER_SWATCHES.map((c) => (
                <button
                  key={c}
                  onClick={() => setHeaderColor(c)}
                  title={c}
                  className={`w-7 h-7 rounded-md border-2 transition-transform hover:scale-110 ${
                    headerColor === c ? "border-primary scale-110" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </section>

          {/* ─── Sidebar Color ─── */}
          <section className="space-y-3">
            <span className="text-sm font-semibold">Sidebar Color</span>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={sidebarColor}
                onChange={(e) => setSidebarColor(e.target.value)}
                className="w-10 h-10 rounded cursor-pointer border border-border bg-transparent p-0.5"
              />
              <Input
                value={sidebarColor}
                onChange={(e) => setSidebarColor(e.target.value)}
                className="font-mono text-sm uppercase"
                maxLength={7}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {SIDEBAR_SWATCHES.map((c) => (
                <button
                  key={c}
                  onClick={() => setSidebarColor(c)}
                  title={c}
                  className={`w-7 h-7 rounded-md border-2 transition-transform hover:scale-110 ${
                    sidebarColor === c ? "border-primary scale-110" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </section>

          {/* ─── Preview ─── */}
          <section className="space-y-2">
            <span className="text-sm font-semibold">Preview</span>
            <div className="rounded-lg overflow-hidden border border-border shadow-sm" style={{ height: 90 }}>
              <div className="flex h-full">
                <div className="w-14 flex flex-col items-center pt-3 gap-1.5" style={{ backgroundColor: sidebarColor }}>
                  {[1,2,3].map(i => (
                    <div key={i} className="w-8 h-1.5 rounded-full bg-white/20" />
                  ))}
                </div>
                <div className="flex-1 flex flex-col">
                  <div className="h-8 flex items-center px-3 gap-2" style={{ backgroundColor: headerColor }}>
                    <div className="w-16 h-1.5 rounded-full bg-white/40" />
                    <div className="flex-1" />
                    <div className="w-4 h-4 rounded-full bg-white/30" />
                  </div>
                  <div className="flex-1 bg-background/80 p-2">
                    <div className="w-20 h-1.5 rounded-full bg-muted mb-1.5" />
                    <div className="w-32 h-1 rounded-full bg-muted" />
                  </div>
                </div>
              </div>
            </div>
          </section>

        </div>
      </SheetContent>
    </Sheet>
  );
}
