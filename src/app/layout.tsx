import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadataBase = new URL(
  process.env.SITE_URL ?? "http://localhost:3000",
);

export const metadata: Metadata = {
  title: "Aether — Agentic AI Assistant",
  description:
    "A powerful agentic LLM assistant with conversational memory, multi-tool routing, and context-aware reasoning.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
