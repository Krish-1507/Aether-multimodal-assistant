import { ImageResponse } from "next/og";

export const alt = "Aether Agent — your self-hosted, agentic AI assistant";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background:
            "linear-gradient(135deg,#0a0a0c 0%,#16161f 55%,#1c1c2b 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 40,
            color: "#a0a0ab",
          }}
        >
          <span
            style={{
              display: "flex",
              width: 72,
              height: 72,
              borderRadius: 18,
              background: "linear-gradient(135deg,#6366f1,#a855f7)",
              color: "white",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 44,
              marginRight: 24,
            }}
          >
            Æ
          </span>
          Aether Agent
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 76,
            fontWeight: 700,
            marginTop: 44,
            lineHeight: 1.08,
          }}
        >
          <span>Your self-hosted,</span>
          <span>agentic AI assistant.</span>
        </div>
        <div
          style={{
            fontSize: 32,
            color: "#a0a0ab",
            marginTop: 30,
            lineHeight: 1.3,
          }}
        >
          Multi-provider chat · MCP tools · Grounded web research · Long-term
          memory
        </div>
      </div>
    ),
    { ...size },
  );
}
