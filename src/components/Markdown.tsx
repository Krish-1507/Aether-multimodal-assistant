"use client";

import { useEffect, useRef, useState } from "react";

// Lightweight markdown-ish renderer (no external deps).
// Supports: fenced code blocks ```lang ... ```, inline `code`, **bold**,
// - lists, and paragraphs. Safe-ish: escapes HTML then applies formatting.
function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderInline(s: string) {
  // code
  s = s.replace(
    /`([^`]+)`/g,
    "<code style='font-size:0.85em;padding:0.15em 0.4em;border-radius:6px;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.08);font-family:ui-monospace,Menlo,Consolas,monospace;color:#c7c9ff'>$1</code>",
  );
  // bold
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong style='font-weight:600;color:#fff'>$1</strong>");
  // links
  s = s.replace(
    /(https?:\/\/[^\s]+)/g,
    "<a href='$1' target='_blank' rel='noreferrer' style='color:#a5b4fc;text-decoration:underline;text-underline-offset:2px'>$1</a>",
  );
  return s;
}

type Block =
  | { type: "code"; lang: string; content: string }
  | { type: "list"; items: string[] }
  | { type: "text"; content: string };

function parseBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  const lines = md.split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const content: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        content.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      blocks.push({ type: "code", lang, content: content.join("\n") });
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      blocks.push({ type: "list", items });
      continue;
    }
    if (line.trim() === "") {
      i++;
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() !== "" && !lines[i].trim().startsWith("```") && !/^\s*[-*]\s+/.test(lines[i])) {
      para.push(lines[i]);
      i++;
    }
    blocks.push({ type: "text", content: para.join(" ") });
  }
  return blocks;
}

export function Markdown({ content }: { content: string }) {
  const blocks = parseBlocks(content);
  return (
    <div className="text-[15px] leading-relaxed space-y-3">
      {blocks.map((b, idx) => {
        if (b.type === "code") {
          return (
            <pre
              key={idx}
              className="overflow-x-auto rounded-xl bg-black/50 border border-[var(--border)] p-3.5 text-[13px] leading-relaxed text-[var(--text)]/90"
              style={{ fontFamily: "ui-monospace, Menlo, Consolas, monospace" }}
            >
              <code>{b.content}</code>
            </pre>
          );
        }
        if (b.type === "list") {
          return (
            <ul key={idx} className="list-disc pl-5 space-y-1">
              {b.items.map((it, j) => (
                <li key={j} dangerouslySetInnerHTML={{ __html: renderInline(escapeHtml(it)) }} />
              ))}
            </ul>
          );
        }
        return (
          <p
            key={idx}
            dangerouslySetInnerHTML={{ __html: renderInline(escapeHtml(b.content)) }}
          />
        );
      })}
    </div>
  );
}

// Copy-to-clipboard hook for tool results.
export function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  };
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return { copied, copy };
}
