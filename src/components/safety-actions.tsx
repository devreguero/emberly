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
  const button = "flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-muted transition hover:bg-raised hover:text-fg disabled:opacity-50";

  return <div className="text-sm">
    <div className="flex flex-wrap gap-1">
      <button onClick={() => { if (blocked || confirm(`Block ${name}? They won't be able to message you or follow you.`)) block.mutate({ userId }); }} disabled={block.isPending} className={button}><Ban size={14} />{blocked ? "Unblock" : "Block"}</button>
      <button onClick={() => setReporting(!reporting)} aria-expanded={reporting} className={button}><Flag size={14} />Report</button>
    </div>
    {report.isSuccess && !reporting && <p role="status" className="mt-2 text-xs text-success">Thanks. We’ll review your report.</p>}
    {reporting && <form onSubmit={e => { e.preventDefault(); report.mutate({ userId, reason, details: details || undefined }); }} className="mt-3 space-y-2 rounded-xl border border-line bg-raised p-3">
      <label htmlFor={`reason-${userId}`} className="block text-xs font-semibold text-muted">Why are you reporting {name}?</label>
      <select id={`reason-${userId}`} value={reason} onChange={e => setReason(e.target.value as Reason)} className="h-10 w-full rounded-full border border-line bg-surface px-3 text-sm">{REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <textarea aria-label="Details (optional)" maxLength={500} rows={2} value={details} onChange={e => setDetails(e.target.value)} placeholder="Details (optional)" className="w-full rounded-lg border border-line bg-raised px-3 py-2 text-sm outline-none" />
      {report.error && <p role="alert" className="text-xs text-danger">Could not send the report. Please try again.</p>}
      <button disabled={report.isPending} className="h-9 rounded-full bg-raised px-4 text-xs font-bold text-fg hover:bg-heart disabled:opacity-60 press">{report.isPending ? "Sending…" : "Send report"}</button>
    </form>}
  </div>;
}
