import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import Link from "next/link";
export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }
export function GameTag({ children }: { children: React.ReactNode }) { return <span className="inline-flex shrink-0 items-center rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand-text">{children}</span>; }
export function Avatar({ name, image, size="size-9" }: { name?: string | null; image?: string | null; size?: string }) { return <img src={image ?? `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(name ?? "player")}`} alt={name ?? "Player"} className={`${size} shrink-0 rounded-full bg-raised object-cover`} />; }
export function PageTitle({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) { return <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><h1 className="text-[1.9rem] font-extrabold leading-[1.05] tracking-[-.035em] sm:text-[2.3rem]">{title}</h1><p className="mt-1.5 max-w-lg text-sm text-muted">{description}</p></div>{children&&<div className="flex shrink-0 flex-wrap gap-2">{children}</div>}</div>; }
export function SelectGame({ games, value, onChange }: { games: {slug:string;name:string}[]; value:string; onChange:(v:string)=>void }) { return <select aria-label="Filter by game" value={value} onChange={e=>onChange(e.target.value)} className="h-11 min-w-36 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-fg outline-none transition focus:border-brand"><option value="">All games</option>{games.map(g=><option key={g.slug} value={g.slug}>{g.name}</option>)}</select>; }

/** Latest | Top switch at the top of the feed. */
export function FeedTabs({ active }: { active: "latest" | "top" }) {
  const tab = (key: "latest" | "top", href: string, label: string) => <Link href={href} aria-current={active === key ? "page" : undefined} className={`grid h-9 place-items-center rounded-full px-4 text-sm font-bold transition ${active === key ? "bg-fg text-bg" : "text-muted hover:bg-raised hover:text-fg"} press`}>{label}</Link>;
  return <nav aria-label="Feed" className="flex w-fit rounded-full bg-surface p-1">{tab("latest", "/", "Latest")}{tab("top", "/top", "Top")}</nav>;
}

/** Games as Instagram-style stories: the ring turns yellow on the picked game. Picking again clears it. */
export function GameStories({ games, value, onChange }: { games: { slug: string; name: string }[]; value: string; onChange: (v: string) => void }) {
  if (!games.length) return null;
  return <div role="group" aria-label="Filter by game" className="no-scrollbar -mx-4 -mt-2 mb-4 flex gap-4 overflow-x-auto px-4 pb-2 pt-2 sm:-mx-2 sm:px-2">
    {games.map(g => {
      const active = value === g.slug;
      return <button key={g.slug} onClick={() => onChange(active ? "" : g.slug)} aria-pressed={active} className="story flex w-[72px] shrink-0 flex-col items-center gap-1.5">
        <span data-active={active} className="story-ring grid size-[68px] place-items-center rounded-full p-[3px]">
          <span className="grid size-full place-items-center rounded-full border-[3px] border-bg bg-surface font-display text-lg font-bold text-fg">{initials(g.name)}</span>
        </span>
        <span className={`w-full truncate text-center text-xs ${active ? "font-bold text-fg" : "text-muted"}`}>{g.name}</span>
      </button>;
    })}
  </div>;
}
const initials = (name: string) => name.split(/[\s:-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
