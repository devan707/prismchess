import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Under what he drew: say what's wrong with it, and he draws it once more for free. */
export function NotWhatIMeant({ onAgain, placeholder, open, onOpen }: {
  onAgain: (wrong: string) => void;
  placeholder: string;
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  const id = useId();
  const [wrong, setWrong] = useState("");
  const words = wrong.trim();
  if (!open) return <button type="button" className="act underline underline-offset-4" onClick={() => onOpen(true)}>Not what I meant</button>;
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (words.length > 1) onAgain(words); }} className="w-full space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">What did I get wrong?</label>
      <Input id={id} autoFocus value={wrong} onChange={(e) => setWrong(e.target.value)} maxLength={200} autoComplete="off" placeholder={placeholder} className="h-12 text-base md:text-base" />
      <Button type="submit" className="h-12 w-full text-[0.95rem] font-semibold" disabled={words.length < 2}>Draw it again for free</Button>
      <button type="button" className="act mx-auto flex underline underline-offset-4" onClick={() => onOpen(false)}>Never mind</button>
    </form>
  );
}
