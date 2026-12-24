import { ask } from "@/components/ui/ask";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PRESETS, type UserPreset } from "@/game/design";
import { Pencil, Save, Trash2, X, Check } from "@/components/icons";

interface Props {
  onApply: (presetId: string) => void;
  userPresets: UserPreset[];
  onSaveCurrentAsPreset: (name: string) => void;
  onRenameUserPreset: (id: string, name: string) => void;
  onDeleteUserPreset: (id: string) => void;
}

export function PresetPicker({
  onApply,
  userPresets,
  onSaveCurrentAsPreset,
  onRenameUserPreset,
  onDeleteUserPreset,
}: Props) {
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const startEdit = (p: UserPreset) => { setEditingId(p.id); setEditName(p.name); };
  const commitEdit = () => {
    if (editingId && editName.trim()) onRenameUserPreset(editingId, editName.trim());
    setEditingId(null);
  };

  const saveCurrent = () => {
    const name = newName.trim();
    if (!name) return;
    onSaveCurrentAsPreset(name);
    setNewName("");
  };

  return (
    <div className="prism-panel rounded-lg border p-3 space-y-2">
      <h3 className="title-card">Starting layout</h3>
      <p className="text-xs text-muted-foreground">
        Pick one to fill the board, then change it. It fits any board size.
      </p>
      <div className="grid grid-cols-1 gap-1.5">
        {PRESETS.map((p) => (
          <Button
            key={p.id}
            variant="outline"
            className="h-auto justify-start py-2 text-left"
            onClick={() => onApply(p.id)}
          >
            <div className="flex flex-col items-start gap-0.5">
              <span className="title-card">{p.name}</span>
              <span className="whitespace-normal text-xs font-normal text-muted-foreground">{p.description}</span>
            </div>
          </Button>
        ))}
      </div>

      {userPresets.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t">
          <p className="text-sm font-medium">Your layouts</p>
          {userPresets.map((p) => (
            <div key={p.id} className="flex items-center gap-1">
              {editingId === p.id ? (
                <>
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") commitEdit(); if (e.key === "Escape") setEditingId(null); }}
                    className="flex-1"
                    autoFocus
                  />
                  <Button size="sm" variant="ghost" className="h-11 w-11 p-0" onClick={commitEdit} title="Save">
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" className="h-11 w-11 p-0" onClick={() => setEditingId(null)} title="Cancel">
                    <X className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-11 flex-1 justify-start"
                    onClick={() => onApply(`user:${p.id}`)}
                  >
                    {p.name}
                  </Button>
                  <Button size="sm" variant="ghost" className="h-11 w-11 p-0" onClick={() => startEdit(p)} title="Rename">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-11 w-11 p-0 text-destructive hover:text-destructive"
                    onClick={() => {
                      void ask({ title: `Delete ${p.name}?`, yes: "Delete", danger: true }).then((yes) => { if (yes) onDeleteUserPreset(p.id); });
                    }}
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="pt-2 border-t space-y-1.5">
        <p className="text-sm font-medium">Keep this layout</p>
        <div className="flex items-center gap-1">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") saveCurrent(); }}
            placeholder="Layout name"
            className="flex-1"
          />
          <Button size="sm" variant="outline" className="h-11" onClick={saveCurrent} disabled={!newName.trim()}>
            <Save className="h-4 w-4 mr-1" /> Save
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Keeps your first two rows, just for you.
        </p>
      </div>
    </div>
  );
}
