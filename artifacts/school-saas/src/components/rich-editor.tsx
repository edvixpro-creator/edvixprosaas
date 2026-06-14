import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, Undo2, Redo2,
} from "lucide-react";

interface RichEditorProps {
  value?: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  dir?: "ltr" | "rtl";
}

const EMPTY = "<p></p>";

export function RichEditor({ value, onChange, placeholder, minHeight = 120, dir = "ltr" }: RichEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Link.configure({ openOnClick: false }),
    ],
    content: value || EMPTY,
    editorProps: {
      attributes: {
        class: `rich-editor-content${dir === "rtl" ? " rtl" : ""}`,
        dir,
      },
    },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      onChange(html === EMPTY ? "" : html);
    },
  });

  const T = ({
    active, title, onClick, children,
  }: { active?: boolean; title: string; onClick: () => void; children: React.ReactNode }) => (
    <button
      type="button"
      title={title}
      onMouseDown={e => { e.preventDefault(); onClick(); }}
      className={`p-1.5 rounded transition-colors ${
        active ? "bg-sky-100 text-sky-700" : "text-gray-600 hover:bg-gray-100"
      }`}
    >
      {children}
    </button>
  );

  const Sep = () => <div className="w-px h-4 bg-gray-200 mx-0.5 self-center shrink-0" />;

  const headingValue =
    editor?.isActive("heading", { level: 1 }) ? "1"
    : editor?.isActive("heading", { level: 2 }) ? "2"
    : editor?.isActive("heading", { level: 3 }) ? "3"
    : "p";

  return (
    <div className="border border-gray-300 rounded-lg overflow-hidden focus-within:border-sky-400 focus-within:ring-1 focus-within:ring-sky-200 transition-colors">
      <div className="flex flex-wrap items-center gap-0.5 px-1.5 py-1 bg-gray-50 border-b border-gray-200">
        <T title="Undo" onClick={() => editor?.chain().focus().undo().run()}><Undo2 size={13} /></T>
        <T title="Redo" onClick={() => editor?.chain().focus().redo().run()}><Redo2 size={13} /></T>
        <Sep />
        <select
          onMouseDown={e => e.preventDefault()}
          onChange={e => {
            const v = e.target.value;
            if (v === "p") editor?.chain().focus().setParagraph().run();
            else editor?.chain().focus().setHeading({ level: Number(v) as 1 | 2 | 3 }).run();
            editor?.commands.focus();
          }}
          value={headingValue}
          className="text-xs border border-gray-200 rounded px-1.5 py-0.5 bg-white text-gray-600 cursor-pointer h-7"
        >
          <option value="p">Normal</option>
          <option value="1">H1</option>
          <option value="2">H2</option>
          <option value="3">H3</option>
        </select>
        <Sep />
        <T active={editor?.isActive("bold")} title="Bold" onClick={() => editor?.chain().focus().toggleBold().run()}><Bold size={13} /></T>
        <T active={editor?.isActive("underline")} title="Underline" onClick={() => editor?.chain().focus().toggleUnderline().run()}><UnderlineIcon size={13} /></T>
        <T active={editor?.isActive("italic")} title="Italic" onClick={() => editor?.chain().focus().toggleItalic().run()}><Italic size={13} /></T>
        <T active={editor?.isActive("strike")} title="Strikethrough" onClick={() => editor?.chain().focus().toggleStrike().run()}><Strikethrough size={13} /></T>
        <Sep />
        <T active={editor?.isActive({ textAlign: "left" })} title="Align left" onClick={() => editor?.chain().focus().setTextAlign("left").run()}><AlignLeft size={13} /></T>
        <T active={editor?.isActive({ textAlign: "center" })} title="Align center" onClick={() => editor?.chain().focus().setTextAlign("center").run()}><AlignCenter size={13} /></T>
        <T active={editor?.isActive({ textAlign: "right" })} title="Align right" onClick={() => editor?.chain().focus().setTextAlign("right").run()}><AlignRight size={13} /></T>
        <T active={editor?.isActive({ textAlign: "justify" })} title="Justify" onClick={() => editor?.chain().focus().setTextAlign("justify").run()}><AlignJustify size={13} /></T>
        <Sep />
        <T active={editor?.isActive("bulletList")} title="Bullet list" onClick={() => editor?.chain().focus().toggleBulletList().run()}><List size={13} /></T>
        <T active={editor?.isActive("orderedList")} title="Numbered list" onClick={() => editor?.chain().focus().toggleOrderedList().run()}><ListOrdered size={13} /></T>
      </div>
      <div className="relative" style={{ minHeight }}>
        {editor?.isEmpty && placeholder && (
          <div className="absolute top-0 left-0 p-3 text-gray-400 text-sm pointer-events-none select-none">
            {placeholder}
          </div>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
