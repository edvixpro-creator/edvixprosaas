import { useEffect, useRef, useState } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { Bold, Italic, Code, Link, List, ListOrdered, Image, Heading2, Minus } from "lucide-react";
import { PanelGroup, Panel, PanelResizeHandle } from "react-resizable-panels";

interface RichMarkdownEditorProps {
  value: string;
  onChange: (val: string) => void;
  onInsertImageRequest?: () => void;
  placeholder?: string;
  minHeight?: number;
}

marked.setOptions({ breaks: true });

function insertAround(
  el: HTMLTextAreaElement,
  before: string,
  after: string,
  defaultText = "text"
) {
  const start = el.selectionStart;
  const end = el.selectionEnd;
  const selected = el.value.slice(start, end) || defaultText;
  const newVal = el.value.slice(0, start) + before + selected + after + el.value.slice(end);
  return { newVal, cursor: start + before.length + selected.length + after.length };
}

function insertLine(el: HTMLTextAreaElement, prefix: string) {
  const start = el.selectionStart;
  const before = el.value.slice(0, start);
  const after = el.value.slice(start);
  const lineStart = before.lastIndexOf("\n") + 1;
  const newVal = before.slice(0, lineStart) + prefix + before.slice(lineStart) + after;
  return { newVal, cursor: start + prefix.length };
}

export function RichMarkdownEditor({
  value,
  onChange,
  onInsertImageRequest,
  placeholder = "Write your content here. Markdown is supported…",
  minHeight = 320,
}: RichMarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [rendered, setRendered] = useState("");

  useEffect(() => {
    Promise.resolve(marked.parse(value || "")).then((html) => {
      setRendered(DOMPurify.sanitize(html as string));
    });
  }, [value]);

  function applyFormat(type: string) {
    const el = textareaRef.current;
    if (!el) return;
    let result: { newVal: string; cursor: number } | null = null;

    switch (type) {
      case "bold":   result = insertAround(el, "**", "**"); break;
      case "italic": result = insertAround(el, "_", "_"); break;
      case "code":   result = insertAround(el, "`", "`"); break;
      case "h2":     result = insertLine(el, "## "); break;
      case "link":   result = insertAround(el, "[", "](url)", "link text"); break;
      case "ul":     result = insertLine(el, "- "); break;
      case "ol":     result = insertLine(el, "1. "); break;
      case "hr": {
        const pos = el.selectionStart;
        const newVal = el.value.slice(0, pos) + "\n---\n" + el.value.slice(pos);
        result = { newVal, cursor: pos + 5 };
        break;
      }
    }

    if (result) {
      onChange(result.newVal);
      setTimeout(() => {
        if (el) {
          el.focus();
          el.setSelectionRange(result!.cursor, result!.cursor);
        }
      }, 0);
    }
  }

  const ToolBtn = ({
    icon: Icon,
    title,
    action,
  }: {
    icon: React.ElementType;
    title: string;
    action: string;
  }) => (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => {
        e.preventDefault();
        applyFormat(action);
      }}
      className="h-7 w-7 flex items-center justify-center rounded text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors"
    >
      <Icon size={13} />
    </button>
  );

  return (
    <div
      className="border border-gray-300 rounded-lg overflow-hidden focus-within:border-blue-400 focus-within:ring-1 focus-within:ring-blue-200 transition-colors flex flex-col"
      style={{ minHeight }}
    >
      {/* Toolbar */}
      <div className="flex items-center gap-0.5 px-2 py-1 bg-gray-50 border-b border-gray-200 flex-wrap shrink-0">
        <ToolBtn icon={Heading2} title="Heading" action="h2" />
        <ToolBtn icon={Bold} title="Bold" action="bold" />
        <ToolBtn icon={Italic} title="Italic" action="italic" />
        <ToolBtn icon={Code} title="Inline Code" action="code" />
        <div className="w-px h-4 bg-gray-200 mx-1 self-center" />
        <ToolBtn icon={Link} title="Link" action="link" />
        <ToolBtn icon={List} title="Bullet list" action="ul" />
        <ToolBtn icon={ListOrdered} title="Numbered list" action="ol" />
        <ToolBtn icon={Minus} title="Divider" action="hr" />
        {onInsertImageRequest && (
          <button
            type="button"
            title="Insert Image from Media Library"
            onMouseDown={(e) => {
              e.preventDefault();
              onInsertImageRequest();
            }}
            className="h-7 w-7 flex items-center justify-center rounded text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors"
          >
            <Image size={13} />
          </button>
        )}
        <div className="flex-1" />
        <span className="text-[10px] text-muted-foreground pr-1 hidden sm:block">
          Editor · Preview
        </span>
      </div>

      {/* Split pane: editor on left, live HTML preview on right */}
      <PanelGroup direction="horizontal" className="flex-1">
        <Panel defaultSize={50} minSize={25}>
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full h-full resize-none p-3 text-sm font-mono bg-white text-foreground outline-none"
            style={{ minHeight: minHeight - 40 }}
          />
        </Panel>

        <PanelResizeHandle className="w-1 bg-gray-200 hover:bg-blue-300 transition-colors cursor-col-resize" />

        <Panel defaultSize={50} minSize={25}>
          <div
            className="w-full h-full overflow-auto p-3 bg-gray-50 text-sm"
            style={{ minHeight: minHeight - 40 }}
          >
            {value ? (
              <div
                className="prose prose-sm max-w-none"
                dangerouslySetInnerHTML={{ __html: rendered }}
              />
            ) : (
              <p className="text-gray-400 text-sm italic">Live preview will appear here…</p>
            )}
          </div>
        </Panel>
      </PanelGroup>
    </div>
  );
}
