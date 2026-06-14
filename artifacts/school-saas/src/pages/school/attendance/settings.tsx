import { useState, useEffect } from "react";
import { Save, Plus, Trash2, Sun, Clock, CalendarDays, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const STORAGE_KEY = "att_settings_v1";

type Settings = {
  workingDays: boolean[];
  startTime: string;
  endTime: string;
  lateAfter: string;
  holidays: { date: string; name: string }[];
  leaveTypes: { id: string; name: string; daysAllowed: number; color: string }[];
};

const DEFAULT_SETTINGS: Settings = {
  workingDays: [false, true, true, true, true, true, true],
  startTime: "08:00",
  endTime: "15:00",
  lateAfter: "08:30",
  holidays: [],
  leaveTypes: [
    { id: "1", name: "Annual Leave",   daysAllowed: 21, color: "#3b82f6" },
    { id: "2", name: "Sick Leave",     daysAllowed: 10, color: "#f59e0b" },
    { id: "3", name: "Casual Leave",   daysAllowed: 7,  color: "#8b5cf6" },
    { id: "4", name: "Maternity Leave",daysAllowed: 90, color: "#ec4899" },
    { id: "5", name: "Unpaid Leave",   daysAllowed: 0,  color: "#6b7280" },
  ],
};

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch { return DEFAULT_SETTINGS; }
}

function saveSettings(s: Settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

const LEAF_COLORS = ["#3b82f6","#10b981","#f59e0b","#ef4444","#8b5cf6","#ec4899","#06b6d4","#6b7280"];

type Tab = "workdays" | "holidays" | "leavetypes";

export default function AttendanceSettingsPage() {
  const { toast } = useToast();
  const [tab, setTab]           = useState<Tab>("workdays");
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [newHoliday, setNewHoliday] = useState({ date: "", name: "" });
  const [newLeave,   setNewLeave]   = useState({ name: "", daysAllowed: 10, color: LEAF_COLORS[0] });

  useEffect(() => { setSettings(loadSettings()); }, []);

  const handleSave = () => {
    saveSettings(settings);
    toast({ title: "Settings saved", description: "Attendance settings have been updated." });
  };

  const toggleDay = (i: number) =>
    setSettings(s => ({ ...s, workingDays: s.workingDays.map((v, j) => j === i ? !v : v) }));

  const addHoliday = () => {
    if (!newHoliday.date || !newHoliday.name) return;
    setSettings(s => ({
      ...s,
      holidays: [...s.holidays, newHoliday].sort((a, b) => a.date.localeCompare(b.date)),
    }));
    setNewHoliday({ date: "", name: "" });
  };

  const removeHoliday = (date: string) =>
    setSettings(s => ({ ...s, holidays: s.holidays.filter(h => h.date !== date) }));

  const addLeaveType = () => {
    if (!newLeave.name) return;
    setSettings(s => ({
      ...s,
      leaveTypes: [...s.leaveTypes, { ...newLeave, id: Date.now().toString() }],
    }));
    setNewLeave({ name: "", daysAllowed: 10, color: LEAF_COLORS[0] });
  };

  const removeLeaveType = (id: string) =>
    setSettings(s => ({ ...s, leaveTypes: s.leaveTypes.filter(l => l.id !== id) }));

  const TABS: { id: Tab; label: string; icon: typeof Sun }[] = [
    { id: "workdays",   label: "Working Days",  icon: Sun },
    { id: "holidays",   label: "Holidays",      icon: CalendarDays },
    { id: "leavetypes", label: "Leave Types",   icon: FileText },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Attendance Settings</h1>
          <p className="text-sm text-gray-500 mt-0.5">Configure working schedule, holidays and leave policies</p>
        </div>
        <Button onClick={handleSave} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
          <Save size={15} /> Save Settings
        </Button>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === id ? "bg-white shadow text-blue-700" : "text-gray-600 hover:text-gray-900"}`}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* Working Days */}
      {tab === "workdays" && (
        <div className="grid grid-cols-2 gap-6">
          {/* Days grid */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <h2 className="font-semibold text-gray-800 flex items-center gap-2"><Sun size={16} className="text-yellow-500" /> Working Days</h2>
            <div className="grid grid-cols-1 gap-2">
              {DAYS.map((day, i) => (
                <label key={day} className={`flex items-center justify-between p-3 rounded-xl cursor-pointer border transition-all ${
                  settings.workingDays[i] ? "bg-blue-50 border-blue-200" : "bg-gray-50 border-gray-200"}`}>
                  <span className={`font-medium text-sm ${settings.workingDays[i] ? "text-blue-800" : "text-gray-500"}`}>{day}</span>
                  <input type="checkbox" checked={settings.workingDays[i]} onChange={() => toggleDay(i)}
                    className="w-4 h-4 accent-blue-600" />
                </label>
              ))}
            </div>
            <p className="text-xs text-gray-400">
              {settings.workingDays.filter(Boolean).length} working days per week
            </p>
          </div>

          {/* Timing */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
            <h2 className="font-semibold text-gray-800 flex items-center gap-2"><Clock size={16} className="text-blue-500" /> School Timings</h2>
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-medium text-gray-700">Start Time</Label>
                <Input type="time" value={settings.startTime}
                  onChange={e => setSettings(s => ({ ...s, startTime: e.target.value }))}
                  className="mt-1.5" />
              </div>
              <div>
                <Label className="text-sm font-medium text-gray-700">End Time</Label>
                <Input type="time" value={settings.endTime}
                  onChange={e => setSettings(s => ({ ...s, endTime: e.target.value }))}
                  className="mt-1.5" />
              </div>
              <div>
                <Label className="text-sm font-medium text-gray-700">Mark Late After</Label>
                <Input type="time" value={settings.lateAfter}
                  onChange={e => setSettings(s => ({ ...s, lateAfter: e.target.value }))}
                  className="mt-1.5" />
                <p className="text-xs text-gray-400 mt-1">Staff arriving after this time will be marked "Late"</p>
              </div>
            </div>

            <div className="border-t border-gray-100 pt-4 mt-4">
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 space-y-2">
                <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Summary</p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div><span className="text-gray-500">Opens:</span> <span className="font-bold text-gray-800">{settings.startTime}</span></div>
                  <div><span className="text-gray-500">Closes:</span> <span className="font-bold text-gray-800">{settings.endTime}</span></div>
                  <div><span className="text-gray-500">Late after:</span> <span className="font-bold text-orange-600">{settings.lateAfter}</span></div>
                  <div><span className="text-gray-500">Working days:</span> <span className="font-bold text-blue-600">{settings.workingDays.filter(Boolean).length}</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Holidays */}
      {tab === "holidays" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="p-6 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2"><CalendarDays size={16} className="text-purple-500" /> Add Holiday</h2>
            <div className="flex gap-3">
              <Input type="date" value={newHoliday.date}
                onChange={e => setNewHoliday(h => ({ ...h, date: e.target.value }))}
                className="w-44" />
              <Input placeholder="Holiday name (e.g. Independence Day)" value={newHoliday.name}
                onChange={e => setNewHoliday(h => ({ ...h, name: e.target.value }))}
                className="flex-1" />
              <Button onClick={addHoliday} className="bg-purple-600 hover:bg-purple-700 text-white gap-1.5">
                <Plus size={14} /> Add
              </Button>
            </div>
          </div>
          <div className="divide-y divide-gray-50">
            {settings.holidays.length === 0 && (
              <div className="py-12 text-center text-gray-400 text-sm">No holidays added yet.</div>
            )}
            {settings.holidays.map(h => (
              <div key={h.date} className="flex items-center justify-between px-6 py-3.5 hover:bg-gray-50">
                <div className="flex items-center gap-4">
                  <span className="w-24 text-sm font-mono text-gray-500">
                    {new Date(h.date + "T00:00:00").toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" })}
                  </span>
                  <span className="font-medium text-gray-800">{h.name}</span>
                  <span className="text-xs text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
                    {new Date(h.date + "T00:00:00").toLocaleDateString("en-US", { weekday:"long" })}
                  </span>
                </div>
                <button onClick={() => removeHoliday(h.date)}
                  className="text-gray-400 hover:text-red-500 transition-colors p-1.5 rounded-lg hover:bg-red-50">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          {settings.holidays.length > 0 && (
            <div className="px-6 py-3 border-t border-gray-100 text-xs text-gray-400">
              {settings.holidays.length} holiday{settings.holidays.length !== 1 ? "s" : ""} configured
            </div>
          )}
        </div>
      )}

      {/* Leave Types */}
      {tab === "leavetypes" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="p-6 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2"><FileText size={16} className="text-green-500" /> Add Leave Type</h2>
            <div className="flex gap-3 items-center">
              <Input placeholder="Leave type name" value={newLeave.name}
                onChange={e => setNewLeave(l => ({ ...l, name: e.target.value }))}
                className="flex-1" />
              <div className="flex items-center gap-2">
                <Label className="text-sm text-gray-600 whitespace-nowrap">Days / Year</Label>
                <Input type="number" min={0} value={newLeave.daysAllowed}
                  onChange={e => setNewLeave(l => ({ ...l, daysAllowed: Number(e.target.value) }))}
                  className="w-20" />
              </div>
              <div className="flex items-center gap-1.5">
                {LEAF_COLORS.map(c => (
                  <button key={c} onClick={() => setNewLeave(l => ({ ...l, color: c }))}
                    className={`w-6 h-6 rounded-full border-2 transition-all ${newLeave.color === c ? "border-gray-800 scale-110" : "border-transparent"}`}
                    style={{ backgroundColor: c }} />
                ))}
              </div>
              <Button onClick={addLeaveType} className="bg-green-600 hover:bg-green-700 text-white gap-1.5">
                <Plus size={14} /> Add
              </Button>
            </div>
          </div>
          <div className="divide-y divide-gray-50">
            {settings.leaveTypes.map(lt => (
              <div key={lt.id} className="flex items-center justify-between px-6 py-4 hover:bg-gray-50">
                <div className="flex items-center gap-4">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: lt.color }} />
                  <span className="font-medium text-gray-800">{lt.name}</span>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-center">
                    <div className="text-lg font-bold text-gray-800">{lt.daysAllowed || "∞"}</div>
                    <div className="text-xs text-gray-400">days/year</div>
                  </div>
                  <button onClick={() => removeLeaveType(lt.id)}
                    className="text-gray-400 hover:text-red-500 transition-colors p-1.5 rounded-lg hover:bg-red-50">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="px-6 py-3 border-t border-gray-100 text-xs text-gray-400">
            {settings.leaveTypes.length} leave type{settings.leaveTypes.length !== 1 ? "s" : ""} configured
          </div>
        </div>
      )}
    </div>
  );
}
