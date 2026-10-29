import React from "react";

// Pure-markup placeholders for the preview surfaces. No hooks and no
// "use client": they render in the consumer's server route (the skeleton is
// handed to the client canvas as `children`, the unauthorized notice is returned
// directly), and ship no CSS of their own beyond inline styles (design rule 7).

/**
 * Shown in the full-page canvas until the editor pushes blocks. The editor's
 * boot loader usually covers this; it's the graceful fallback for an empty or
 * slow page rather than grey text.
 */
export function PagePreviewSkeleton() {
  return (
    <div aria-hidden style={{ padding: "56px clamp(24px, 8vw, 120px)" }}>
      <style>{`
        @keyframes np-shimmer { 100% { background-position: -200% 0; } }
        .np-sk {
          border-radius: 8px;
          background: linear-gradient(90deg, #eef0f4 0%, #f6f7fb 40%, #eef0f4 80%);
          background-size: 200% 100%;
          animation: np-shimmer 1.3s ease-in-out infinite;
        }
      `}</style>
      <div className="np-sk" style={{ height: 40, width: "55%", marginBottom: 20 }} />
      <div className="np-sk" style={{ height: 18, width: "90%", marginBottom: 12 }} />
      <div className="np-sk" style={{ height: 18, width: "80%", marginBottom: 12 }} />
      <div className="np-sk" style={{ height: 18, width: "86%", marginBottom: 40 }} />
      <div className="np-sk" style={{ height: 260, width: "100%", marginBottom: 24 }} />
      <div style={{ display: "flex", gap: 24 }}>
        <div className="np-sk" style={{ height: 160, flex: 1 }} />
        <div className="np-sk" style={{ height: 160, flex: 1 }} />
        <div className="np-sk" style={{ height: 160, flex: 1 }} />
      </div>
    </div>
  );
}

/**
 * Returned by the preview route when the token is missing or not bound to the
 * requested post — closes the public-draft leak the old unauthenticated store
 * had. The consumer can render its own instead; this is the generic default.
 */
export function PreviewUnauthorized() {
  return (
    <div style={{ padding: 40, font: "14px/1.5 sans-serif", color: "#b91c1c" }}>
      Unauthorized — open this preview from the editor.
    </div>
  );
}
