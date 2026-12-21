export function CountBadge({ n }: { n: number }) {
  return (
    <span className="absolute end-0.5 top-0.5 grid min-w-[18px] place-items-center rounded-full bg-accent-bright px-1 text-[10px] font-bold leading-[18px] tabular-nums text-white">
      {n > 99 ? "99+" : n}
    </span>
  );
}
