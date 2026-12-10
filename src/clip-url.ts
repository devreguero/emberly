// Shared by the tRPC router (validation) and ClipCard (embed). Embeds are built
// from extracted IDs only, never from the raw user URL.
export type ParsedClip =
  | { provider: "youtube"; id: string }
  | { provider: "twitch"; kind: "clip" | "video" | "channel"; id: string }
  | { provider: "kick"; kind: "channel" | "clip"; channel: string };

const isHost = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);
const YT_ID = /^[\w-]{11}$/;
const TWITCH_RESERVED = new Set(["directory", "videos", "settings", "search", "downloads", "p", "jobs", "turbo"]);

export function parseClipUrl(raw: string): ParsedClip | null {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtu.be") return YT_ID.test(parts[0] ?? "") ? { provider: "youtube", id: parts[0] } : null;
  if (isHost(host, "youtube.com")) {
    const id = parts[0] === "watch" ? url.searchParams.get("v") : ["shorts", "embed", "live"].includes(parts[0]) ? parts[1] : null;
    return id && YT_ID.test(id) ? { provider: "youtube", id } : null;
  }

  if (host === "clips.twitch.tv") {
    const slug = parts[0] === "embed" ? url.searchParams.get("clip") : parts[0];
    return slug && /^[\w-]+$/.test(slug) ? { provider: "twitch", kind: "clip", id: slug } : null;
  }
  if (isHost(host, "twitch.tv")) {
    if (parts[0] === "videos" && /^\d+$/.test(parts[1] ?? "")) return { provider: "twitch", kind: "video", id: parts[1] };
    const channel = parts[0]?.toLowerCase();
    if (!channel || TWITCH_RESERVED.has(channel) || !/^\w{3,25}$/.test(channel)) return null;
    if (parts[1] === "clip" && /^[\w-]+$/.test(parts[2] ?? "")) return { provider: "twitch", kind: "clip", id: parts[2] };
    if (parts[1] === "videos" && /^\d+$/.test(parts[2] ?? "")) return { provider: "twitch", kind: "video", id: parts[2] };
    return parts.length === 1 ? { provider: "twitch", kind: "channel", id: channel } : null;
  }

  if (isHost(host, "kick.com")) {
    const channel = parts[0]?.toLowerCase();
    if (!channel || !/^[\w-]{3,25}$/.test(channel)) return null;
    if (parts.length === 1 && url.searchParams.get("clip")) return { provider: "kick", kind: "clip", channel };
    if (parts[1] === "clips" && parts[2]) return { provider: "kick", kind: "clip", channel };
    return parts.length === 1 ? { provider: "kick", kind: "channel", channel } : null;
  }
  return null;
}

/** Embed URL, or null when the provider has no embeddable player for it (show a link instead). */
export function embedUrl(clip: ParsedClip, parentHost: string): string | null {
  if (clip.provider === "youtube") return `https://www.youtube-nocookie.com/embed/${clip.id}`;
  if (clip.provider === "twitch") {
    const parent = `parent=${encodeURIComponent(parentHost)}&autoplay=false`;
    if (clip.kind === "clip") return `https://clips.twitch.tv/embed?clip=${clip.id}&${parent}`;
    return `https://player.twitch.tv/?${clip.kind}=${clip.id}&${parent}`;
  }
  // ponytail: Kick has no documented clip embed; clips fall back to a link.
  return clip.kind === "channel" ? `https://player.kick.com/${clip.channel}` : null;
}

export const providerName = { youtube: "YouTube", twitch: "Twitch", kick: "Kick" } as const;

/** Monday 00:00 UTC of the week containing `now`, shifted by `offset` weeks (used by the weekly Top). */
export function weekRange(now: Date, offset = 0) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7) + offset * 7));
  return { start, end: new Date(start.getTime() + 7 * 86_400_000) };
}

/** Discord invite → normalized `https://discord.gg/<code>`, or null if it isn't one. */
export function parseDiscordInvite(raw: string): string | null {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  const code = host === "discord.gg" && parts.length === 1 ? parts[0]
    : (host === "discord.com" || host === "discordapp.com") && parts[0] === "invite" && parts.length === 2 ? parts[1]
    : null;
  return code && /^[\w-]{2,32}$/.test(code) ? `https://discord.gg/${code}` : null;
}
