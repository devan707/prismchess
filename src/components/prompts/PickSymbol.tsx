import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { PieceAvatarPicker } from "@/components/profile/PieceAvatarPicker";
import { updateMyAvatar } from "@/lib/profile.functions";
import { SYMBOLS } from "@/lib/symbols";
import { accountChanged } from "@/hooks/useAccountName";

/** Twelve symbols and every piece, one tap to wear one. A picture of their own is a link away. */
export function PickSymbol({ onPicked, onLeave }: { onPicked: (sign: string) => void; onLeave?: () => void }) {
  const save = useServerFn(updateMyAvatar);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const pick = async (sign: string) => {
    if (busy) return;
    setBusy(sign);
    setFailed(false);
    try {
      await save({ data: { avatar: sign, avatar_url: null } });
      accountChanged();
      onPicked(sign);
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div role="group" aria-label="Pick a symbol" className="grid grid-cols-6 gap-2">
        {SYMBOLS.map(({ sign, name }) => (
          <button
            key={sign}
            type="button"
            aria-label={name}
            aria-pressed={busy === sign}
            disabled={!!busy}
            onClick={() => void pick(sign)}
            className="pick min-h-11 px-0 text-xl"
          >
            <span aria-hidden>{sign}</span>
          </button>
        ))}
      </div>
      <div className="mt-2">
        <PieceAvatarPicker onPick={(a) => void pick(a)} disabled={!!busy} />
      </div>
      {failed && <p role="alert" className="mt-2 text-sm text-destructive">Couldn't save that. Please try again.</p>}
      <Link to="/profile" onClick={onLeave} className="mt-1 inline-flex min-h-11 items-center text-sm text-muted-foreground underline hover:text-foreground">
        Use a picture of your own
      </Link>
    </div>
  );
}
