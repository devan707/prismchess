import { ASK_NEW_ABILITY } from "@/lib/something-new";

/** Two jobs under the ability cards: ask for one the game does not have, or ask the Wizard to use one it does. */
export function AbilityAskPair({ wizard, onAsk, onWizard }: { wizard: string; onAsk: () => void; onWizard: () => void }) {
  return (
    <div className="flex flex-col items-center gap-1 pt-1">
      <button type="button" className="act mx-auto flex underline underline-offset-4" onClick={onAsk}>{ASK_NEW_ABILITY}</button>
      <button type="button" className="act mx-auto flex underline underline-offset-4" onClick={onWizard}>{wizard}</button>
    </div>
  );
}
