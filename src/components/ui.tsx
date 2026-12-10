import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import Link from "next/link";
export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }
// Cover art shipped in public/games (3:4, 240x320). New games without a file fall back to initials.
const GAME_IMAGES = new Set(["apex-legends", "call-of-duty", "counter-strike-2", "fortnite", "genshin-impact", "league-of-legends", "minecraft", "overwatch-2", "rocket-league", "valorant"]);
export const gameImage = (slug: string) => GAME_IMAGES.has(slug) ? `/games/${slug}.jpg` : null;
const initials = (name: string) => name.split(/[\s:-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();

/** Game cover cropped to a circle or squircle; initials when there is no image. */
export function GameIcon({ slug, name, className = "size-6 rounded-full" }: { slug: string; name: string; className?: string }) {
  const src = gameImage(slug);
  return src
    ? <img src={src} alt="" loading="lazy" className={`${className} shrink-0 bg-raised object-cover object-[center_30%]`} />
    : <span aria-hidden className={`${className} grid shrink-0 place-items-center bg-raised font-display text-[.6em] font-bold text-fg`}>{initials(name)}</span>;
}

export function GameTag({ children, slug }: { children: React.ReactNode; slug?: string }) { return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand/10 py-1 pr-3 text-xs font-bold text-brand-text ${slug ? "pl-1" : "pl-3"}`}>{slug && <GameIcon slug={slug} name={String(children)} className="size-5 rounded-full" />}{children}</span>; }
export function Avatar({ name, image, size="size-9" }: { name?: string | null; image?: string | null; size?: string }) { return <img src={image ?? `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(name ?? "player")}`} alt={name ?? "Player"} className={`${size} shrink-0 rounded-full bg-raised object-cover`} />; }
/** The profile banner: art from the player's main game (public/banners, 1200x480), or their avatar
 *  blurred under a purple tint when they have no game yet. Custom banners need uploads (SCRUM-26). */
export function ProfileBanner({ name, image, game, className = "" }: { name?: string | null; image?: string | null; game?: string; className?: string }) {
  if (game && GAME_IMAGES.has(game)) return <div aria-hidden className={cn("relative overflow-hidden bg-raised", className)}>
    <img src={`/banners/${game}.jpg`} alt="" className="absolute inset-0 size-full object-cover" />
    <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
  </div>;
  return <div aria-hidden className={cn("relative overflow-hidden bg-brand", className)}>
    <img src={image ?? `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(name ?? "player")}`} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-60 blur-2xl" />
    <div className="absolute inset-0 bg-brand/45 mix-blend-multiply" />
  </div>;
}
export function PageTitle({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) { return <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><h1 className="text-[1.9rem] font-extrabold leading-[1.05] tracking-[-.035em] sm:text-[2.3rem]">{title}</h1><p className="mt-1.5 max-w-lg text-sm text-muted">{description}</p></div>{children&&<div className="flex shrink-0 flex-wrap gap-2">{children}</div>}</div>; }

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
          <span className="block size-full overflow-hidden rounded-full border-[3px] border-bg"><GameIcon slug={g.slug} name={g.name} className="size-full text-[1.6rem]" /></span>
        </span>
        <span className={`w-full truncate text-center text-xs ${active ? "font-bold text-fg" : "text-muted"}`}>{g.name}</span>
      </button>;
    })}
  </div>;
}
