import { useState, useRef, useEffect, useCallback } from "react";
import { Bot, X, Minus, Send, Sparkles, RotateCcw } from "lucide-react";
import { useLocation } from "wouter";

interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  action?: { label: string; href: string };
  ts: number;
}

interface QuickAction {
  label: string;
  query: string;
  icon: string;
}

const QUICK_ACTIONS_ADMIN: QuickAction[] = [
  { icon: "💰", label: "Today's Collection", query: "Today's fee collection" },
  { icon: "🚨", label: "Defaulters", query: "Show defaulters" },
  { icon: "⚠️", label: "Unpaid Fees", query: "Show unpaid fees" },
  { icon: "❌", label: "Absent Today", query: "Who was absent today?" },
  { icon: "📅", label: "Attendance", query: "Today's attendance summary" },
  { icon: "📝", label: "Upcoming Exams", query: "Upcoming exams" },
  { icon: "📢", label: "Announcements", query: "Latest announcements" },
  { icon: "🏫", label: "Classes", query: "List all classes" },
];

const QUICK_ACTIONS_TEACHER: QuickAction[] = [
  { icon: "❌", label: "Absent Today", query: "Who was absent today?" },
  { icon: "📅", label: "Attendance", query: "Today's attendance summary" },
  { icon: "📝", label: "Upcoming Exams", query: "Upcoming exams" },
  { icon: "📢", label: "Announcements", query: "Latest announcements" },
  { icon: "👨‍🎓", label: "Students", query: "How many students?" },
  { icon: "🗓️", label: "Timetable", query: "Open timetable" },
];

const QUICK_ACTIONS_PARENT: QuickAction[] = [
  { icon: "📅", label: "My Child Attendance", query: "My child attendance" },
  { icon: "📝", label: "Upcoming Exams", query: "Upcoming exams" },
  { icon: "📢", label: "Announcements", query: "Latest announcements" },
  { icon: "📄", label: "Fee Challan", query: "Go to challan" },
];

const QUICK_ACTIONS_STUDENT: QuickAction[] = [
  { icon: "📝", label: "Upcoming Exams", query: "Upcoming exams" },
  { icon: "📢", label: "Announcements", query: "Latest announcements" },
  { icon: "📄", label: "Fee Challan", query: "Go to challan" },
  { icon: "🗓️", label: "Timetable", query: "Open timetable" },
];

function getQuickActions(role?: string) {
  if (role === "teacher") return QUICK_ACTIONS_TEACHER;
  if (role === "parent") return QUICK_ACTIONS_PARENT;
  if (role === "student") return QUICK_ACTIONS_STUDENT;
  return QUICK_ACTIONS_ADMIN;
}

function parseMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/_(.+?)_/g, "<em>$1</em>")
    .replace(/\n/g, "<br/>");
}

export default function AIAssistant({ role }: { role?: string }) {
  const [open, setOpen] = useState(false);
  const [minimised, setMinimised] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [, navigate] = useLocation();
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const quickActions = getQuickActions(role);

  useEffect(() => {
    if (open && messages.length === 0) {
      const greeting = role === "teacher"
        ? "Assalam-o-Alaikum, Teacher! 👋 I'm Edvix AI. Ask me about attendance, students, or timetable."
        : role === "parent"
        ? "Assalam-o-Alaikum! 👋 I'm Edvix AI. I can help you check your child's fees, attendance, and more."
        : role === "student"
        ? "Hello! 👋 I'm Edvix AI. Ask me about your fees, attendance, or exam schedule."
        : "Assalam-o-Alaikum! 👋 I'm **Edvix AI**. I can help you with fees, attendance, students, and reports.\n\nTry asking: _Show today's fee collection_";

      setMessages([{
        id: "welcome",
        role: "assistant",
        text: greeting,
        ts: Date.now(),
      }]);
    }
  }, [open]);

  useEffect(() => {
    if (open && !minimised) {
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }, [messages, open, minimised]);

  useEffect(() => {
    if (open && !minimised) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open, minimised]);

  const sendMessage = useCallback(async (text: string) => {
    const msg = text.trim();
    if (!msg || loading) return;

    const userMsg: Message = { id: Date.now().toString(), role: "user", text: msg, ts: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/assistant/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg }),
      });
      const data = await res.json();

      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        text: res.ok ? (data.reply ?? "I could not process that request.") : (data.error ?? "Something went wrong."),
        action: data.action,
        ts: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: Date.now().toString(), role: "assistant", text: "⚠️ Could not reach the server. Please try again.", ts: Date.now() },
      ]);
    } finally {
      setLoading(false);
    }
  }, [loading]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const clearChat = () => {
    setMessages([{
      id: Date.now().toString(),
      role: "assistant",
      text: "Chat cleared. How can I help you? 😊",
      ts: Date.now(),
    }]);
  };

  return (
    <>
      {/* Floating Button */}
      {!open && (
        <button
          onClick={() => { setOpen(true); setMinimised(false); }}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all hover:scale-110 active:scale-95"
          style={{ background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)" }}
          title="Edvix AI"
        >
          <Bot className="w-7 h-7 text-white" />
          <span className="absolute top-0.5 right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white" />
        </button>
      )}

      {/* Chat Panel */}
      {open && (
        <div
          className="fixed bottom-6 right-6 z-50 flex flex-col rounded-2xl shadow-2xl overflow-hidden border border-white/20"
          style={{
            width: 380,
            height: minimised ? "auto" : 540,
            background: "white",
            boxShadow: "0 25px 60px rgba(0,0,0,0.18), 0 0 0 1px rgba(99,102,241,0.15)",
          }}
        >
          {/* Header */}
          <div
            className="flex items-center gap-3 px-4 py-3 select-none"
            style={{ background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)" }}
          >
            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-sm leading-none">Edvix AI</p>
              <p className="text-white/70 text-xs mt-0.5">
                {loading ? "Thinking…" : "Online · Ask me anything"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={clearChat}
                className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
                title="Clear chat"
              >
                <RotateCcw className="w-3.5 h-3.5 text-white" />
              </button>
              <button
                onClick={() => setMinimised((v) => !v)}
                className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
                title={minimised ? "Expand" : "Minimise"}
              >
                <Minus className="w-3.5 h-3.5 text-white" />
              </button>
              <button
                onClick={() => { setOpen(false); setMessages([]); }}
                className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
                title="Close"
              >
                <X className="w-3.5 h-3.5 text-white" />
              </button>
            </div>
          </div>

          {!minimised && (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3" style={{ background: "#f8f9fc" }}>
                {messages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    {msg.role === "assistant" && (
                      <div className="w-6 h-6 rounded-full shrink-0 mr-2 mt-0.5 flex items-center justify-center"
                        style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
                        <Sparkles className="w-3 h-3 text-white" />
                      </div>
                    )}
                    <div className="max-w-[85%]">
                      <div
                        className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          msg.role === "user"
                            ? "text-white rounded-br-sm"
                            : "text-gray-800 rounded-bl-sm border border-gray-100"
                        }`}
                        style={msg.role === "user"
                          ? { background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }
                          : { background: "white", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }
                        }
                        dangerouslySetInnerHTML={{ __html: parseMarkdown(msg.text) }}
                      />
                      {msg.action && (
                        <button
                          onClick={() => { navigate(msg.action!.href); setOpen(false); }}
                          className="mt-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors"
                          style={{ color: "#6366f1", borderColor: "#e0e7ff", background: "#f5f3ff" }}
                        >
                          {msg.action.label} →
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="flex justify-start">
                    <div className="w-6 h-6 rounded-full shrink-0 mr-2 mt-0.5 flex items-center justify-center"
                      style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
                      <Sparkles className="w-3 h-3 text-white" />
                    </div>
                    <div className="bg-white border border-gray-100 rounded-2xl rounded-bl-sm px-4 py-3"
                      style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
                      <div className="flex gap-1 items-center">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Quick Actions */}
              <div className="px-3 pt-2 pb-1 bg-white border-t border-gray-100 overflow-x-auto">
                <div className="flex gap-1.5 pb-1">
                  {quickActions.map((qa) => (
                    <button
                      key={qa.label}
                      onClick={() => sendMessage(qa.query)}
                      disabled={loading}
                      className="shrink-0 text-xs px-2.5 py-1.5 rounded-full border transition-all whitespace-nowrap font-medium hover:scale-105 active:scale-95 disabled:opacity-50"
                      style={{ borderColor: "#e0e7ff", background: "#f5f3ff", color: "#6366f1" }}
                    >
                      {qa.icon} {qa.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Input */}
              <div className="px-3 pb-3 pt-1.5 bg-white flex gap-2 items-center">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKey}
                  placeholder="Ask anything… (English or Urdu)"
                  disabled={loading}
                  className="flex-1 text-sm rounded-xl border border-gray-200 px-3.5 py-2.5 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition-all bg-gray-50 placeholder-gray-400 disabled:opacity-60"
                />
                <button
                  onClick={() => sendMessage(input)}
                  disabled={!input.trim() || loading}
                  className="w-9 h-9 rounded-xl flex items-center justify-center transition-all hover:scale-110 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}
                >
                  <Send className="w-4 h-4 text-white" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
