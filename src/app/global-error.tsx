"use client";

/** Last-resort boundary when the root layout itself fails (no providers available). */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ margin: 0, minHeight: "100svh", background: "#0f1a2e", color: "#fff", fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", padding: 16 }}>
        <div style={{ maxWidth: 480 }}>
          <h1 style={{ fontSize: 28, margin: 0 }}>حدث خطأ غير متوقع</h1>
          <p dir="ltr" style={{ opacity: 0.75 }}>Something went wrong. Please try again.</p>
          <button onClick={reset} style={{ minHeight: 48, padding: "0 24px", background: "#1e6fb8", color: "#fff", border: 0, fontWeight: 600, cursor: "pointer" }}>
            إعادة المحاولة / Try again
          </button>
        </div>
      </body>
    </html>
  );
}
