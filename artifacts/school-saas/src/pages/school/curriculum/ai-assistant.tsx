import { useEffect, useRef, useState } from "react";
import { useListSubjects, useListClasses } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Sparkles, Send, Bot, User, RefreshCw, Lightbulb } from "lucide-react";

interface Message { role: "user" | "assistant"; content: string; }

const SUGGESTED_PROMPTS = [
  "Suggest a chapter breakdown for Grade 5 Mathematics",
  "Write 5 learning outcomes for the topic 'Fractions'",
  "Create a 45-minute lesson plan for teaching Photosynthesis",
  "Generate Urdu language learning objectives for English Grammar",
  "What assessment strategies work best for project-based learning?",
  "Suggest resources for teaching Pakistan Studies to Grade 7",
  "How to differentiate instruction for mixed-ability classrooms?",
  "Create a week-by-week syllabus for Grade 8 Science Term 1",
];

export default function AICurriculumAssistant() {
  const { data: subjects = [] } = useListSubjects();
  const { data: classes = [] } = useListClasses();

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [contextSubject, setContextSubject] = useState("");
  const [contextClass, setContextClass] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const subjectName = subjects.find(s => s.id === contextSubject)?.name;
  const className   = classes.find(c => c.id === contextClass)?.name;

  const sendMessage = async (text: string) => {
    if (!text.trim() || sending) return;
    const userMsg: Message = { role: "user", content: text };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setSending(true);
    try {
      const res = await fetch("/api/curriculum/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          context: { subjectName, className },
          history: messages.slice(-8),
        }),
      });
      const data = await res.json();
      if (data.reply) {
        setMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
      } else {
        setMessages(prev => [...prev, { role: "assistant", content: `Sorry, I could not get a response. ${data.error || ""}`.trim() }]);
      }
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: "Sorry, I encountered a network error. Please try again." }]);
    } finally { setSending(false); }
  };

  const clearChat = () => setMessages([]);

  return (
    <div className="flex flex-col h-full max-h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="p-6 pb-4 border-b border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Sparkles size={16} className="text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">AI Curriculum Assistant</h2>
              <p className="text-xs text-gray-500">Powered by AI — bilingual support (English & Urdu)</p>
            </div>
          </div>
          {messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearChat} className="text-xs text-gray-400 gap-1">
              <RefreshCw size={12} /> New Chat
            </Button>
          )}
        </div>
        {/* Context selectors */}
        <div className="flex gap-2">
          <Select value={contextSubject || "__none"} onValueChange={v => setContextSubject(v === "__none" ? "" : v)}>
            <SelectTrigger className="h-7 text-xs w-40"><SelectValue placeholder="Subject context" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">No subject</SelectItem>
              {subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={contextClass || "__none"} onValueChange={v => setContextClass(v === "__none" ? "" : v)}>
            <SelectTrigger className="h-7 text-xs w-36"><SelectValue placeholder="Class context" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">No class</SelectItem>
              {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {(contextSubject || contextClass) && (
            <span className="flex items-center text-xs text-indigo-600 bg-indigo-50 px-2 rounded-md">
              Context: {[subjectName, className].filter(Boolean).join(" · ")}
            </span>
          )}
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center pt-6">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center mx-auto mb-4">
              <Sparkles size={28} className="text-indigo-600" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-1">AI Curriculum Assistant</h3>
            <p className="text-sm text-gray-500 mb-6 max-w-xs mx-auto">
              I can help you plan curricula, write learning outcomes, create lesson plans, and more.
              Set a subject or class context above for more relevant responses.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg mx-auto text-left">
              {SUGGESTED_PROMPTS.map(p => (
                <button
                  key={p}
                  onClick={() => sendMessage(p)}
                  className="p-2.5 text-xs text-left bg-gray-50 hover:bg-indigo-50 hover:text-indigo-700 rounded-lg border border-gray-200 hover:border-indigo-200 transition-colors"
                >
                  <Lightbulb size={11} className="inline mr-1.5 text-amber-500" />
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              msg.role === "assistant"
                ? "bg-gradient-to-br from-indigo-500 to-purple-600"
                : "bg-gray-200"
            }`}>
              {msg.role === "assistant"
                ? <Bot size={14} className="text-white" />
                : <User size={14} className="text-gray-600" />
              }
            </div>
            <div className={`max-w-[80%] ${msg.role === "user" ? "items-end" : "items-start"} flex flex-col gap-1`}>
              <div className={`p-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === "assistant"
                  ? "bg-white border border-gray-100 shadow-sm text-gray-700"
                  : "bg-indigo-600 text-white"
              }`}>
                {msg.content}
              </div>
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shrink-0">
              <Bot size={14} className="text-white" />
            </div>
            <div className="bg-white border border-gray-100 shadow-sm rounded-2xl p-3">
              <div className="flex gap-1 items-center">
                {[0, 1, 2].map(i => (
                  <div key={i} className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-4 border-t border-gray-100">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(input); } }}
            placeholder="Ask me about curriculum planning, lesson plans, learning outcomes…"
            disabled={sending}
            className="flex-1"
          />
          <Button onClick={() => sendMessage(input)} disabled={!input.trim() || sending} className="gap-2 bg-indigo-600 hover:bg-indigo-700 shrink-0">
            <Send size={15} />
          </Button>
        </div>
        <p className="text-[10px] text-gray-400 mt-1.5 text-center">
          AI may make mistakes. Always review content before using in official curriculum documents.
        </p>
      </div>
    </div>
  );
}
