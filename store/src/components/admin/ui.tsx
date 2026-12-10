import Link from "next/link";
import { cn } from "@/lib/utils";

export function AdminHeader({ title, intro, actions }: { title: string; intro?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">{title}</h1>
        {intro ? <p className="mt-2 max-w-2xl text-sm text-muted">{intro}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-[22px] border border-line bg-surface p-5 md:p-6", className)}>{children}</div>;
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <Card>
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-faint">{label}</p>
      <p className="mt-2 font-display text-2xl font-bold text-ink">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </Card>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-[22px] border border-line">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-surface text-[11px] uppercase tracking-[0.12em] text-faint">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {empty ? (
            <tr>
              <td colSpan={head.length} className="px-4 py-10 text-center text-muted">
                Nothing here yet.
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3 align-middle text-ink", className)}>{children}</td>;
}

export function Pill({ children, tone = "muted" }: { children: React.ReactNode; tone?: "gold" | "muted" | "success" | "danger" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em]",
        tone === "gold" && "border-gold/60 text-gold",
        tone === "muted" && "border-line-strong text-muted",
        tone === "success" && "border-success/60 text-success",
        tone === "danger" && "border-danger/60 text-danger",
      )}
    >
      {children}
    </span>
  );
}

export function Notice({ kind, children }: { kind: "ok" | "error"; children: React.ReactNode }) {
  return (
    <p role={kind === "error" ? "alert" : "status"} className={cn("rounded-xl border px-4 py-3 text-sm", kind === "ok" ? "border-success/50 text-success" : "border-danger/50 text-danger")}>
      {children}
    </p>
  );
}

/** Prev / next links for long admin lists. `href(page)` builds the URL for a page number (1-based). */
export function Pager({ page, pageSize, total, href }: { page: number; pageSize: number; total: number; href: (page: number) => string }) {
  if (total <= pageSize && page === 1) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(total, page * pageSize);
  const link = "inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-sm font-semibold text-ink transition hover:border-gold hover:text-gold";
  const off = "inline-flex h-10 items-center rounded-full border border-line px-4 text-sm text-faint";
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <p>
        {from}–{to} of {total}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} className={link} rel="prev">
            ← Previous
          </Link>
        ) : (
          <span className={off}>← Previous</span>
        )}
        {page < pages ? (
          <Link href={href(page + 1)} className={link} rel="next">
            Next →
          </Link>
        ) : (
          <span className={off}>Next →</span>
        )}
      </div>
    </nav>
  );
}
