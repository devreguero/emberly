// Run: npm test
import assert from "node:assert/strict";
import { embedUrl, parseClipUrl, parseDiscordInvite, weekRange } from "./clip-url";

const accept: [string, string | null][] = [
  ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"],
  ["https://youtu.be/dQw4w9WgXcQ?t=10", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"],
  ["https://m.youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"],
  ["https://clips.twitch.tv/FunnySlug-abc123", "https://clips.twitch.tv/embed?clip=FunnySlug-abc123&parent=emberly.app&autoplay=false"],
  ["https://www.twitch.tv/shroud/clip/FunnySlug-abc123", "https://clips.twitch.tv/embed?clip=FunnySlug-abc123&parent=emberly.app&autoplay=false"],
  ["https://www.twitch.tv/videos/123456789", "https://player.twitch.tv/?video=123456789&parent=emberly.app&autoplay=false"],
  ["https://twitch.tv/shroud", "https://player.twitch.tv/?channel=shroud&parent=emberly.app&autoplay=false"],
  ["https://kick.com/xqc", "https://player.kick.com/xqc"],
  ["https://kick.com/xqc/clips/clip_01ABC", null], // valid, link fallback
  ["https://kick.com/xqc?clip=clip_01ABC", null],
];
for (const [url, embed] of accept) {
  const parsed = parseClipUrl(url);
  assert.ok(parsed, `should accept ${url}`);
  assert.equal(embedUrl(parsed, "emberly.app"), embed, url);
}

const reject = [
  "not a url", "javascript:alert(1)", "https://example.com/watch?v=dQw4w9WgXcQ",
  "https://evilyoutube.com/watch?v=dQw4w9WgXcQ", "https://youtube.com/", "https://youtube.com/watch",
  "https://youtube.com/watch?v=short", "https://youtube.com/@channel", "https://twitch.tv/",
  "https://twitch.tv/directory", "https://twitch.tv/a", "https://kick.com/", "https://notkick.com/xqc",
];
for (const url of reject) assert.equal(parseClipUrl(url), null, `should reject ${url}`);

// Weekly Top window: Monday 00:00 UTC to next Monday.
const iso = (d: Date) => d.toISOString().slice(0, 10);
assert.equal(iso(weekRange(new Date("2026-12-10T12:00:00Z")).start), "2026-12-07"); // Thursday
assert.equal(iso(weekRange(new Date("2026-12-13T23:59:00Z")).start), "2026-12-07"); // Sunday
assert.equal(iso(weekRange(new Date("2026-12-14T00:00:00Z")).start), "2026-12-14"); // Monday
assert.equal(iso(weekRange(new Date("2027-01-01T08:00:00Z"), -1).start), "2026-12-21"); // previous week, across year
assert.equal(iso(weekRange(new Date("2026-12-10T12:00:00Z")).end), "2026-12-14");

// Discord invites are normalized to https://discord.gg/<code>.
for (const [url, expected] of [
  ["https://discord.gg/abcDEF12", "https://discord.gg/abcDEF12"],
  ["http://www.discord.gg/abc-12?event=1", "https://discord.gg/abc-12"],
  ["https://discord.com/invite/valorant", "https://discord.gg/valorant"],
  ["https://discordapp.com/invite/xyz99", "https://discord.gg/xyz99"],
  ["https://discord.com/channels/123/456", null],
  ["https://discord.gg/", null],
  ["https://discord.gg.evil.com/abc", null],
  ["https://evil.com/discord.gg/abc", null],
  ["https://discord.gg/bad code", null],
  ["javascript:alert(1)", null],
] as const) assert.equal(parseDiscordInvite(url), expected, url);

console.log(`clip-url: ${accept.length + reject.length} cases passed`);
