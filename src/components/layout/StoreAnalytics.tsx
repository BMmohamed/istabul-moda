"use client";

import { Analytics, type BeforeSend } from "@vercel/analytics/next";

/**
 * Admin visits are not store traffic. Order links carry the secret `edit_token` (CLAUDE.md §5.5),
 * so neither the token nor the order code may leave the browser.
 */
const beforeSend: BeforeSend = (event) => {
  const url = new URL(event.url);
  if (/^\/admin(\/|$)/.test(url.pathname)) return null;
  if (/^\/order(\/|$)/.test(url.pathname)) return { ...event, url: `${url.origin}/order` };
  return event;
};

/** Vercel Web Analytics (visitors + page views). */
export function StoreAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
