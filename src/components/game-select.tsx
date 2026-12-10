"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Gamepad2 } from "lucide-react";
import { GameIcon } from "@/components/ui";

type Game = { slug: string; name: string };

/** Game filter: a pill that opens a list with covers. Keyboard: arrows, Enter, Escape, type-free Home/End. */
export function GameSelect({ games, value, onChange, allLabel = "All games", align = "left" }: { games: Game[]; value: string; onChange: (v: string) => void; allLabel?: string; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const options: Game[] = [{ slug: "", name: allLabel }, ...games];
  const [cursor, setCursor] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const selected = games.find(g => g.slug === value);

  useEffect(() => {
    if (!open) return;
    setCursor(Math.max(0, options.findIndex(o => o.slug === value)));
    const close = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    list.current?.focus();
    return () => document.removeEventListener("pointerdown", close);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-index="${cursor}"]`)?.scrollIntoView({ block: "nearest" }); }, [cursor]);

  const pick = (slug: string) => { onChange(slug); setOpen(false); root.current?.querySelector("button")?.focus(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setCursor(c => Math.min(options.length - 1, c + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setCursor(c => Math.max(0, c - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setCursor(0); }
    else if (e.key === "End") { e.preventDefault(); setCursor(options.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(options[cursor].slug); }
    else if (e.key === "Escape" || e.key === "Tab") { setOpen(false); }
  };

  return <div ref={root} className="relative">
    <button type="button" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`} aria-label={`Filter by game: ${selected?.name ?? allLabel}`}
      className={`press flex h-11 min-w-44 items-center gap-2.5 rounded-full border bg-surface pl-1.5 pr-4 text-sm font-bold transition ${open ? "border-brand" : "border-line hover:border-brand/50"}`}>
      {selected ? <GameIcon slug={selected.slug} name={selected.name} className="size-8 rounded-full" /> : <span className="grid size-8 place-items-center rounded-full bg-brand/10 text-brand-text"><Gamepad2 size={16} /></span>}
      <span className="flex-1 truncate text-left">{selected?.name ?? allLabel}</span>
      <ChevronDown size={16} className={`text-muted transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
    </button>

    {open && <ul ref={list} id={`${id}-list`} role="listbox" tabIndex={-1} aria-activedescendant={`${id}-${cursor}`} onKeyDown={onKey}
      className={`dropdown-in absolute left-0 z-40 ${align === "right" ? "sm:left-auto sm:right-0 sm:origin-top-right" : ""} mt-2 max-h-80 w-64 overflow-y-auto rounded-[22px] border border-line bg-surface p-1.5 shadow-2xl shadow-black/40 outline-none`}>
      {options.map((o, i) => {
        const isSel = o.slug === value;
        return <li key={o.slug || "all"} id={`${id}-${i}`} data-index={i} role="option" aria-selected={isSel} onClick={() => pick(o.slug)} onPointerMove={() => setCursor(i)}
          className={`flex cursor-pointer items-center gap-3 rounded-[16px] p-1.5 pr-3 text-sm font-semibold ${i === cursor ? "bg-raised" : ""} ${isSel ? "text-brand-text" : ""}`}>
          {o.slug ? <GameIcon slug={o.slug} name={o.name} className="size-9 rounded-[12px]" /> : <span className="grid size-9 place-items-center rounded-[12px] bg-brand/10 text-brand-text"><Gamepad2 size={17} /></span>}
          <span className="flex-1 truncate">{o.name}</span>
          {isSel && <Check size={16} />}
        </li>;
      })}
    </ul>}
  </div>;
}
