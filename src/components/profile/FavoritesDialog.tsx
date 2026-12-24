import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  listFavoriteChoices, saveFavorites, type FavoriteChoice, type PlayerPageFavorite,
} from "@/lib/player-page.functions";

const MAX = 3;
const keyOf = (f: { kind: string; id: string }) => `${f.kind}:${f.id}`;

/** Pick up to three things to show at the top of your page. */
export function FavoritesDialog({ current, onClose, onSaved }: {
  current: PlayerPageFavorite[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const fetchChoices = useServerFn(listFavoriteChoices);
  const save = useServerFn(saveFavorites);
  const [choices, setChoices] = useState<FavoriteChoice[] | null>(null);
  const [picked, setPicked] = useState<string[]>(() => current.map(keyOf));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchChoices({})
      .then((list) => {
        // Keep showing a pinned item even if its like was taken back since.
        const known = new Set(list.map(keyOf));
        setChoices([...current.filter((f) => !known.has(keyOf(f))).map(({ kind, id, name }) => ({ kind, id, name })), ...list]);
      })
      .catch(() => {
        toast.error("Couldn't load your list. Please try again.");
        onClose();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (key: string) =>
    setPicked((now) => (now.includes(key) ? now.filter((k) => k !== key) : now.length < MAX ? [...now, key] : now));

  const submit = async () => {
    setBusy(true);
    try {
      const byKey = new Map((choices ?? []).map((c) => [keyOf(c), c]));
      const favorites = picked.flatMap((k) => byKey.get(k) ?? []).map(({ kind, id }) => ({ kind, id }));
      await save({ data: { favorites } });
      onSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save that.");
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Pick your favorites</DialogTitle>
          <DialogDescription>Up to three pieces or games, yours or ones you liked.</DialogDescription>
        </DialogHeader>
        {choices === null ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : choices.length === 0 ? (
          <p className="text-sm text-muted-foreground">Share a piece or a game, or like someone else's, and it shows up here.</p>
        ) : (
          <ul className="max-h-72 space-y-1 overflow-y-auto">
            {choices.map((c) => {
              const key = keyOf(c);
              const checked = picked.includes(key);
              return (
                <li key={key}>
                  <label className="flex items-center gap-3 rounded-md p-2 text-sm hover:bg-accent">
                    <Checkbox checked={checked} disabled={!checked && picked.length >= MAX} onCheckedChange={() => toggle(key)} />
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    <span className="text-xs text-muted-foreground">{c.kind === "piece" ? "Piece" : "Game"}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        <DialogFooter>
          <Button onClick={submit} disabled={busy || !choices?.length}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
