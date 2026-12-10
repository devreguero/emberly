"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft } from "lucide-react";
import { api } from "@/trpc/react";

type GameChoice = { platform: string; level: string };
const PLATFORMS = ["PC", "PlayStation", "Xbox", "Switch", "Mobile"];
const field = "h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-sm outline-none focus:border-violet-400/50";

export default function EditProfilePage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const id = session?.user?.id ?? "";
  const profile = api.user.profile.useQuery({ id }, { enabled: Boolean(id) });
  const games = api.game.all.useQuery();
  const utils = api.useUtils();
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [chosen, setChosen] = useState<Record<string, GameChoice>>({});
  const save = api.user.updateProfile.useMutation({
    onSuccess: async () => { await utils.user.invalidate(); router.push(`/profile/${id}`); },
  });

  // Fill the form once with the current profile.
  const loaded = profile.data;
  useEffect(() => {
    if (!loaded) return;
    setName(loaded.name ?? "");
    setBio(loaded.bio ?? "");
    setChosen(Object.fromEntries(loaded.games.map(g => [g.gameId, { platform: g.platform ?? "", level: g.level ?? "" }])));
  }, [loaded]);

  useEffect(() => { if (status === "unauthenticated") router.replace("/login?callbackUrl=/profile/edit"); }, [status, router]);
  if (status !== "authenticated" || profile.isLoading || games.isLoading) return <div role="status" aria-label="Loading" className="mx-auto h-64 max-w-2xl animate-pulse rounded-3xl bg-white/[.04]" />;
  if (profile.isError || games.isError) return <div role="alert" className="py-24 text-center text-sm text-zinc-300">Could not load your profile. <button onClick={() => { profile.refetch(); games.refetch(); }} className="font-bold text-violet-300 underline">Try again</button></div>;

  const toggle = (gameId: string) => setChosen(({ [gameId]: current, ...rest }) => current ? rest : { ...rest, [gameId]: { platform: "", level: "" } });
  const update = (gameId: string, patch: Partial<GameChoice>) => setChosen(c => ({ ...c, [gameId]: { ...c[gameId], ...patch } }));

  return <div className="mx-auto max-w-2xl">
    <Link href={`/profile/${id}`} className="mb-5 inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-white"><ArrowLeft size={14} /> Back to profile</Link>
    <h1 className="mb-6 text-2xl font-black">Edit profile</h1>
    <form onSubmit={e => { e.preventDefault(); save.mutate({ name, bio, games: Object.entries(chosen).map(([gameId, g]) => ({ gameId, platform: g.platform || undefined, level: g.level || undefined })) }); }} className="space-y-6">
      <div>
        <label htmlFor="name" className="mb-1.5 block text-xs font-semibold text-zinc-400">Name</label>
        <input id="name" required minLength={2} maxLength={40} value={name} onChange={e => setName(e.target.value)} className={field} />
      </div>
      <div>
        <label htmlFor="bio" className="mb-1.5 block text-xs font-semibold text-zinc-400">Bio <span className="text-zinc-600">({bio.length}/160)</span></label>
        <textarea id="bio" maxLength={160} rows={3} value={bio} onChange={e => setBio(e.target.value)} placeholder="What do you play? When are you online?" className={`${field} h-auto py-2.5`} />
      </div>
      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-zinc-400">Your games <span className="text-zinc-600">(used to suggest people like you)</span></legend>
        {!games.data?.length ? <p className="text-xs text-zinc-500">The game catalog is empty for now.</p> :
          <ul className="space-y-2">{games.data.map(g => {
            const choice = chosen[g.id];
            return <li key={g.id} className={`rounded-xl border p-3 ${choice ? "border-violet-400/30 bg-violet-500/[.05]" : "border-white/[.07]"}`}>
              <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={Boolean(choice)} onChange={() => toggle(g.id)} className="size-4 accent-violet-500" />{g.name}</label>
              {choice && <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <select aria-label={`${g.name} platform`} value={choice.platform} onChange={e => update(g.id, { platform: e.target.value })} className={`${field} bg-[#12121b]`}><option value="">Platform</option>{PLATFORMS.map(p => <option key={p}>{p}</option>)}</select>
                <input aria-label={`${g.name} rank or level`} maxLength={30} value={choice.level} onChange={e => update(g.id, { level: e.target.value })} placeholder="Rank or level (e.g. Diamond)" className={field} />
              </div>}
            </li>;
          })}</ul>}
      </fieldset>
      {save.error && <p role="alert" className="text-xs text-rose-300">{save.error.message}</p>}
      <button disabled={save.isPending} className="h-12 w-full rounded-xl bg-violet-500 text-sm font-bold hover:bg-violet-400 disabled:opacity-60">{save.isPending ? "Saving…" : "Save profile"}</button>
    </form>
  </div>;
}
