import Image from "next/image";
import Link from "next/link";

/** Branded full-height message screen shared by not-found and error pages. */
export function SystemScreen({
  code,
  title,
  text,
  logo,
  storeName,
  homeLabel,
  action,
}: {
  code?: string;
  title: string;
  text: string;
  logo: string;
  storeName: string;
  homeLabel: string;
  action?: React.ReactNode;
}) {
  return (
    <main className="flex min-h-svh flex-col bg-ink text-white">
      <div className="mx-auto flex w-full max-w-7xl items-center gap-2 px-4 py-4">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <Image src={logo} alt="" width={36} height={36} className="shrink-0 rounded-full ring-1 ring-accent" />
          <span className="truncate font-bold">{storeName}</span>
        </Link>
      </div>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center px-4 pb-16">
        <p className="eyebrow mb-3 text-accent-sky">ISTANBUL MODA{code ? ` • ${code}` : ""}</p>
        <h1 className="text-3xl font-bold leading-tight md:text-5xl">{title}</h1>
        <p className="mt-4 text-base leading-relaxed text-white/75">{text}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {action}
          <Link href="/" className="inline-flex min-h-12 items-center border border-accent px-6 text-sm font-semibold text-white hover:bg-accent">
            {homeLabel}
          </Link>
        </div>
      </div>
    </main>
  );
}
