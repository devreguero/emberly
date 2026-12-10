"use client";

import { useState } from "react";
import { Ban, Flag } from "lucide-react";
import { api } from "@/trpc/react";

const REASONS = [
  ["spam", "Spam"],
  ["harassment", "Harassment or bullying"],
  ["inappropriate", "Inappropriate content"],
  ["impersonation", "Pretending to be someone else"],
  ["other", "Something else"],
] as const;
type Reason = (typeof REASONS)[number][0];

/** Block/unblock and report a user. */
export function SafetyActions({ userId, name, blocked, onChange }: { userId: string; name: string; blocked: boolean; onChange?: () => unknown }) {
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState<Reason>("spam");
  const [details, setDetails] = useState("");
  const block = api.safety.block.useMutation({ onSuccess: () => onChange?.() });
  const report = api.safety.report.useMutation({ onSuccess: () => setReporting(false) });
  const button = "flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-zinc-400 transition hover:bg-white/[.06] hover:text-zinc-100 disabled:opacity-50";

  return <div className="text-sm">
    <div className="flex flex-wrap gap-1">
      <button onClick={() => { if (blocked || confirm(`Block ${name}? They won't be able to message you or follow you.`)) block.mutate({ userId }); }} disabled={block.isPending} className={button}><Ban size={14} />{blocked ? "Unblock" : "Block"}</button>
      <button onClick={() => setReporting(!reporting)} aria-expanded={reporting} className={button}><Flag size={14} />Report</button>
    </div>
    {report.isSuccess && !reporting && <p role="status" className="mt-2 text-xs text-emerald-300">Thanks. We’ll review your report.</p>}
    {reporting && <form onSubmit={e => { e.preventDefault(); report.mutate({ userId, reason, details: details || undefined }); }} className="mt-3 space-y-2 rounded-xl border border-white/[.08] bg-black/20 p-3">
      <label htmlFor={`reason-${userId}`} className="block text-xs font-semibold text-zinc-400">Why are you reporting {name}?</label>
      <select id={`reason-${userId}`} value={reason} onChange={e => setReason(e.target.value as Reason)} className="h-10 w-full rounded-lg border border-white/10 bg-[#12121b] px-3 text-sm">{REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <textarea aria-label="Details (optional)" maxLength={500} rows={2} value={details} onChange={e => setDetails(e.target.value)} placeholder="Details (optional)" className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm outline-none" />
      {report.error && <p role="alert" className="text-xs text-rose-300">Could not send the report. Please try again.</p>}
      <button disabled={report.isPending} className="h-9 rounded-lg bg-rose-500/80 px-4 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60">{report.isPending ? "Sending…" : "Send report"}</button>
    </form>}
  </div>;
}
