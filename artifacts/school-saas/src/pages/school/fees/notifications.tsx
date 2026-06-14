import { useState } from "react";
import { useListDefaulters, useListStudents } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  MessageSquare, Mail, Smartphone, Bell, Send, Users, Settings,
  CheckCircle2, Clock, AlertCircle, Loader2,
} from "lucide-react";

const TEMPLATES = {
  sms_reminder: `Dear Parent, Rs {amount} fee for {student} (Class {class}) is due on {due_date}. Please pay at school or via online portal. - Greenwood High`,
  sms_overdue: `URGENT: Rs {amount} fee for {student} is overdue by {days} days. Late fine of Rs {fine} applies. Contact accounts immediately. - Greenwood High`,
  whatsapp_reminder: `🎓 *Fee Reminder – Greenwood High*\n\nDear {guardian},\n\nThis is a reminder that the following fee is due:\n\n👤 *Student:* {student}\n📚 *Class:* {class}\n💰 *Amount:* Rs {amount}\n📅 *Due Date:* {due_date}\n\nPlease ensure timely payment to avoid late fines.\n\nFor online payment: *pay.greenwood.edu*\n\nRegards,\nAccounts Department`,
  email_reminder: `Subject: Fee Payment Reminder – {student}\n\nDear {guardian},\n\nWe hope this message finds you well. This is a gentle reminder that the fee for {student} (Class {class}) amounting to Rs {amount} is due on {due_date}.\n\nKindly make the payment at the school accounts office or use our online portal.\n\nFor any queries, please contact us at accounts@greenwood.edu.\n\nBest regards,\nAccounts Department\nGreenwood High School`,
};

const MOCK_LOG = [
  { id: 1, type: "SMS", recipients: 12, status: "sent", time: "2 hours ago", message: "Fee reminder batch" },
  { id: 2, type: "WhatsApp", recipients: 8, status: "sent", time: "Yesterday", message: "Overdue notice" },
  { id: 3, type: "Email", recipients: 15, status: "sent", time: "3 days ago", message: "Monthly reminder" },
  { id: 4, type: "SMS", recipients: 5, status: "failed", time: "4 days ago", message: "Batch send failed" },
];

export default function NotificationsPage() {
  const { toast } = useToast();
  const [sending, setSending] = useState(false);
  const [audience, setAudience] = useState("defaulters");
  const [channel, setChannel] = useState("whatsapp");
  const [templateKey, setTemplateKey] = useState("whatsapp_reminder");
  const [customMessage, setCustomMessage] = useState(TEMPLATES.whatsapp_reminder);
  const [smsCfg, setSmsCfg] = useState({ provider: "twilio", apiKey: "", senderId: "" });
  const [emailCfg, setEmailCfg] = useState({ smtp: "", port: "587", user: "", pass: "", from: "" });
  const [waCfg, setWaCfg] = useState({ token: "", phone: "" });

  const { data: defaulters = [] } = useListDefaulters({});
  const { data: students = [] } = useListStudents({});

  const recipientCount =
    audience === "defaulters" ? defaulters.length :
    audience === "all" ? students.length :
    audience === "class" ? Math.ceil(students.length / 2) : 0;

  const handleSend = async () => {
    setSending(true);
    await new Promise((r) => setTimeout(r, 1500));
    setSending(false);
    toast({
      title: `${channel.toUpperCase()} sent`,
      description: `Notification sent to ${recipientCount} recipient${recipientCount !== 1 ? "s" : ""}.`,
    });
  };

  const handleTemplateSelect = (key: string) => {
    setTemplateKey(key);
    setCustomMessage(TEMPLATES[key as keyof typeof TEMPLATES] || "");
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Send SMS, WhatsApp, and email notifications to parents and guardians
        </p>
      </div>

      <Tabs defaultValue="send">
        <TabsList>
          <TabsTrigger value="send"><Send className="w-4 h-4 mr-1.5" />Send Notification</TabsTrigger>
          <TabsTrigger value="history"><Clock className="w-4 h-4 mr-1.5" />Notification Log</TabsTrigger>
          <TabsTrigger value="settings"><Settings className="w-4 h-4 mr-1.5" />Channel Settings</TabsTrigger>
        </TabsList>

        {/* Send Tab */}
        <TabsContent value="send" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-5">
              {/* Channel Select */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">Notification Channel</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-3">
                    {[
                      { id: "sms", label: "SMS", icon: Smartphone, color: "text-blue-600" },
                      { id: "whatsapp", label: "WhatsApp", icon: MessageSquare, color: "text-green-600" },
                      { id: "email", label: "Email", icon: Mail, color: "text-purple-600" },
                    ].map((ch) => (
                      <button
                        key={ch.id}
                        onClick={() => setChannel(ch.id)}
                        className={`flex-1 flex flex-col items-center gap-2 py-3 rounded-lg border transition-colors ${
                          channel === ch.id
                            ? "border-blue-500 bg-blue-50"
                            : "border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        <ch.icon className={`w-5 h-5 ${ch.color}`} />
                        <span className="text-sm font-medium">{ch.label}</span>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Audience */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">Recipients</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Select value={audience} onValueChange={setAudience}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="defaulters">Defaulters only ({defaulters.length})</SelectItem>
                      <SelectItem value="all">All parents ({students.length})</SelectItem>
                      <SelectItem value="class">Specific class</SelectItem>
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>

              {/* Template + Message */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">Message</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Template</Label>
                    <Select value={templateKey} onValueChange={handleTemplateSelect}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sms_reminder">SMS – Fee Reminder</SelectItem>
                        <SelectItem value="sms_overdue">SMS – Overdue Notice</SelectItem>
                        <SelectItem value="whatsapp_reminder">WhatsApp – Fee Reminder</SelectItem>
                        <SelectItem value="email_reminder">Email – Fee Reminder</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Message Body</Label>
                    <Textarea
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      rows={7}
                      className="text-sm font-mono"
                    />
                    <p className="text-xs text-gray-400">
                      Variables: {"{student}"} {"{guardian}"} {"{class}"} {"{amount}"} {"{due_date}"} {"{days}"} {"{fine}"}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right: Preview & Send */}
            <div className="space-y-4">
              <Card className="border-blue-200 bg-blue-50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold text-blue-700">Send Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Channel</span>
                    <Badge variant="outline" className="capitalize">{channel}</Badge>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Recipients</span>
                    <span className="font-bold text-blue-700">{recipientCount}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Audience</span>
                    <span className="capitalize">{audience.replace("-", " ")}</span>
                  </div>
                </CardContent>
              </Card>

              <Button
                onClick={handleSend}
                disabled={sending || recipientCount === 0}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                {sending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sending…</>
                ) : (
                  <><Send className="w-4 h-4 mr-2" />Send to {recipientCount} Recipients</>
                )}
              </Button>

              {/* Recent Stats */}
              <Card>
                <CardContent className="pt-4 pb-3 space-y-2">
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">Recent Activity</p>
                  {MOCK_LOG.slice(0, 3).map((log) => (
                    <div key={log.id} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {log.type === "SMS" && <Smartphone className="w-3.5 h-3.5 text-blue-500" />}
                        {log.type === "WhatsApp" && <MessageSquare className="w-3.5 h-3.5 text-green-500" />}
                        {log.type === "Email" && <Mail className="w-3.5 h-3.5 text-purple-500" />}
                        <span className="text-xs">{log.recipients} sent</span>
                      </div>
                      <span className="text-xs text-gray-400">{log.time}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Log Tab */}
        <TabsContent value="history" className="mt-4">
          <Card>
            <CardContent className="divide-y divide-gray-100 p-0">
              {MOCK_LOG.map((log) => (
                <div key={log.id} className="flex items-center justify-between px-5 py-4">
                  <div className="flex items-center gap-4">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                      log.type === "SMS" ? "bg-blue-100" :
                      log.type === "WhatsApp" ? "bg-green-100" : "bg-purple-100"
                    }`}>
                      {log.type === "SMS" && <Smartphone className="w-4 h-4 text-blue-600" />}
                      {log.type === "WhatsApp" && <MessageSquare className="w-4 h-4 text-green-600" />}
                      {log.type === "Email" && <Mail className="w-4 h-4 text-purple-600" />}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{log.message}</p>
                      <p className="text-xs text-gray-500">{log.type} • {log.recipients} recipients • {log.time}</p>
                    </div>
                  </div>
                  <Badge className={log.status === "sent" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}>
                    {log.status}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings" className="mt-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* SMS */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-blue-600" />
                  SMS (Twilio / Jazz)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Provider</Label>
                  <Select value={smsCfg.provider} onValueChange={(v) => setSmsCfg((p) => ({ ...p, provider: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="twilio">Twilio</SelectItem>
                      <SelectItem value="jazz">JazzCash SMS</SelectItem>
                      <SelectItem value="zong">Zong Bulk SMS</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">API Key</Label>
                  <Input type="password" placeholder="sk_XXXX" value={smsCfg.apiKey} onChange={(e) => setSmsCfg((p) => ({ ...p, apiKey: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Sender ID</Label>
                  <Input placeholder="GREENWD" value={smsCfg.senderId} onChange={(e) => setSmsCfg((p) => ({ ...p, senderId: e.target.value }))} />
                </div>
                <Button size="sm" className="w-full">Save SMS Config</Button>
              </CardContent>
            </Card>

            {/* WhatsApp */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-green-600" />
                  WhatsApp Business API
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Access Token</Label>
                  <Input type="password" placeholder="EAAxxxx…" value={waCfg.token} onChange={(e) => setWaCfg((p) => ({ ...p, token: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Phone Number ID</Label>
                  <Input placeholder="12345678900" value={waCfg.phone} onChange={(e) => setWaCfg((p) => ({ ...p, phone: e.target.value }))} />
                </div>
                <Button size="sm" className="w-full">Save WhatsApp Config</Button>
              </CardContent>
            </Card>

            {/* Email */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Mail className="w-4 h-4 text-purple-600" />
                  Email (SMTP)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">SMTP Host</Label>
                  <Input placeholder="smtp.gmail.com" value={emailCfg.smtp} onChange={(e) => setEmailCfg((p) => ({ ...p, smtp: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Username</Label>
                  <Input placeholder="accounts@school.edu" value={emailCfg.user} onChange={(e) => setEmailCfg((p) => ({ ...p, user: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Password</Label>
                  <Input type="password" placeholder="App password" value={emailCfg.pass} onChange={(e) => setEmailCfg((p) => ({ ...p, pass: e.target.value }))} />
                </div>
                <Button size="sm" className="w-full">Save Email Config</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
