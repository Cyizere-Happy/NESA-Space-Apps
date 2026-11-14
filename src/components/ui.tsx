"use client";

import { type ReactNode, useState } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-white/[0.03] shadow-sm p-5 ${className}`}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "good" | "warn" | "info" | "illustrative";
}) {
  const toneClasses: Record<string, string> = {
    neutral: "bg-black/5 text-black/70 dark:bg-white/10 dark:text-white/70",
    good: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    warn: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    info: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
    illustrative: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  };
  return (
    <span className={`text-[11px] font-medium uppercase tracking-wide rounded-full px-2 py-0.5 ${toneClasses[tone]}`}>
      {children}
    </span>
  );
}

export function SectionHeading({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string }) {
  return (
    <div className="mb-4">
      {eyebrow && <div className="text-xs font-semibold uppercase tracking-wide text-[var(--brand)]">{eyebrow}</div>}
      <h2 className="text-xl font-bold mt-0.5">{title}</h2>
      {description && <p className="text-sm text-black/60 dark:text-white/60 mt-1">{description}</p>}
    </div>
  );
}

export function StatTile({
  label,
  value,
  caption,
  tone = "neutral",
}: {
  label: string;
  value: string;
  caption?: string;
  tone?: "neutral" | "warn";
}) {
  return (
    <div className="rounded-lg border border-black/10 dark:border-white/10 p-3">
      <div className="text-xs text-black/50 dark:text-white/50">{label}</div>
      <div className={`text-xl font-semibold mt-0.5 ${tone === "warn" ? "text-amber-600 dark:text-amber-400" : ""}`}>
        {value}
      </div>
      {caption && <div className="text-[11px] text-black/40 dark:text-white/40 mt-0.5">{caption}</div>}
    </div>
  );
}

export function ExpandableDetails({ summary, children }: { summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-black/10 dark:border-white/10 pt-2 mt-2">
      <button
        onClick={() => setOpen((o) => !o)}
        className="text-xs font-medium text-black/60 dark:text-white/60 flex items-center gap-1"
        aria-expanded={open}
      >
        <span className={`inline-block transition-transform ${open ? "rotate-90" : ""}`}>&#9656;</span>
        {summary}
      </button>
      {open && <div className="mt-2 text-xs text-black/60 dark:text-white/60 space-y-1">{children}</div>}
    </div>
  );
}

export function Checklist({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2 text-sm">
          <input type="checkbox" className="mt-1 shrink-0" aria-label={item} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
