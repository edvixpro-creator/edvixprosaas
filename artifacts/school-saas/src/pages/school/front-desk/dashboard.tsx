import { useEffect, useState } from "react";
import { Users, UserCheck, UserPlus, MessageSquare, AlertCircle, CheckCircle, Clock, TrendingUp } from "lucide-react";

interface Stats {
  visitors: { total: number; today: number; active: number };
  inquiries: { total: number; pending: number; confirmed: number; new: number };
  complaints: { total: number; open: number; inProgress: number; resolved: number };
}

function StatCard({ icon: Icon, label, value, sub, color }: { icon: any; label: string; value: number; sub?: string; color: string }) {
  return (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: "18px 20px", display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ width: 44, height: 44, borderRadius: 10, background: color + "18", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={22} color={color} />
      </div>
      <div>
        <div style={{ fontSize: 24, fontWeight: 800, color: "#111827", lineHeight: 1.1 }}>{value}</div>
        <div style={{ fontSize: 12, fontWeight: 600, color: "#6b7280", marginTop: 2 }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color: color, fontWeight: 600, marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  );
}

export default function FrontDeskDashboard({ onNavigate }: { onNavigate: (s: string) => void }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/front-desk/stats").then(r => r.json()).then(setStats).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ padding: 40, textAlign: "center", color: "#9ca3af" }}>Loading dashboard…</div>;
  if (!stats) return <div style={{ padding: 40, textAlign: "center", color: "#ef4444" }}>Failed to load stats.</div>;

  return (
    <div className="space-y-6 p-4">
      <div>
        <h3 className="text-lg font-bold text-gray-900">Front Desk Overview</h3>
        <p className="text-sm text-muted-foreground">Today's activities and status summary</p>
      </div>

      {/* Visitor Stats */}
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Visitors</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
          <StatCard icon={Users} label="Total Visitors Today" value={stats.visitors.today} color="#3b82f6" />
          <StatCard icon={UserCheck} label="Active Visitors" value={stats.visitors.active} sub="Currently on premises" color="#16a34a" />
          <StatCard icon={TrendingUp} label="Total All-Time" value={stats.visitors.total} color="#6366f1" />
        </div>
      </div>

      {/* Inquiry Stats */}
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Admission Inquiries</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
          <StatCard icon={UserPlus} label="New Inquiries" value={stats.inquiries.new} color="#f59e0b" />
          <StatCard icon={Clock} label="Follow-Up Pending" value={stats.inquiries.pending} color="#ef4444" sub="Needs follow-up" />
          <StatCard icon={CheckCircle} label="Admissions Confirmed" value={stats.inquiries.confirmed} color="#16a34a" />
          <StatCard icon={TrendingUp} label="Total Inquiries" value={stats.inquiries.total} color="#8b5cf6" />
        </div>
      </div>

      {/* Complaint Stats */}
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Complaints</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
          <StatCard icon={AlertCircle} label="Open Complaints" value={stats.complaints.open} color="#ef4444" />
          <StatCard icon={Clock} label="In Progress" value={stats.complaints.inProgress} color="#f59e0b" />
          <StatCard icon={CheckCircle} label="Resolved" value={stats.complaints.resolved} color="#16a34a" />
          <StatCard icon={MessageSquare} label="Total Complaints" value={stats.complaints.total} color="#6b7280" />
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Quick Actions</div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {[
            { label: "Register Visitor", section: "visitors", color: "#3b82f6" },
            { label: "New Inquiry", section: "inquiries", color: "#f59e0b" },
            { label: "Log Complaint", section: "complaints", color: "#ef4444" },
          ].map(a => (
            <button key={a.section} onClick={() => onNavigate(a.section)}
              style={{ padding: "8px 18px", borderRadius: 8, background: a.color, color: "#fff", fontWeight: 600, fontSize: 13, border: "none", cursor: "pointer" }}>
              + {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
