/*
 * Plain values shared by server AND client components. Keep them out of `ui.tsx`: exports of a
 * "use client" file reach server components as references, so strings/objects would be lost.
 */

export const inputCls =
  "min-h-11 w-full rounded-none border border-line bg-card px-3 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-accent aria-[invalid=true]:border-red-600";
export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-accent bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-soft disabled:opacity-60";
export const btnOutline =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-line bg-card px-4 text-sm font-semibold text-ink hover:bg-mist disabled:opacity-60";
export const btnDanger =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-red-200 bg-card px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60";
export const btnIcon = "grid size-11 shrink-0 place-items-center border border-line bg-card text-ink hover:bg-mist disabled:opacity-40";

export const STATUS_TONE = {
  pending: "blue",
  confirmed: "ink",
  shipped: "violet",
  arrived: "amber",
  delivered: "green",
  cancelled: "red",
} as const;
