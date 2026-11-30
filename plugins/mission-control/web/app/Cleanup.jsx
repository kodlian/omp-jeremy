import { BrushCleaningIcon, EyeOffIcon, SquareTerminalIcon, Trash2Icon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBoard } from "./store.jsx";
import { plural, worktreeName } from "./model.js";
import { IconAction, SliceChip, Tip } from "./parts.jsx";

const GROUPS = [
  { kind: "safe", title: "Safe to remove", text: "Their work landed and nothing is left in them." },
  { kind: "leftover", title: "Landed, with work left", text: "Their work landed, but uncommitted files or commits no other branch or remote has remain." },
  { kind: "stale", title: "Untouched for a month", text: "No commit or omp session in 30 days, and no pull request open." },
];

// Worktrees Clean up offers: those the server finds finished or forgotten, detached ones the board leaves off included, less the ones kept.
export const cleanupCandidates = (board, view) =>
  (board?.worktrees || []).filter(w => w.project === view.project?.id && w.cleanup && !view.isHidden(w));

export function CleanupButton({ onClick }) {
  const { board, view } = useBoard();
  const count = cleanupCandidates(board, view).length;
  if (!count) return null;
  return (
    <Tip label="Worktrees that look finished or forgotten">
      <Button variant="ghost" size="sm" className="shrink-0 tabular-nums" onClick={onClick}><BrushCleaningIcon />Clean up<Badge variant="secondary">{count}</Badge></Button>
    </Tip>
  );
}

export function CleanupDialog({ onClose }) {
  const { board, view, actions } = useBoard();
  const list = cleanupCandidates(board, view);
  return (
    <Dialog defaultOpen onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Clean up</DialogTitle>
          <DialogDescription>{list.length ? `${plural(list.length, "worktree")} look finished or forgotten.` : "Nothing left to clean up."}</DialogDescription>
        </DialogHeader>
        <div className="-mx-6 flex min-h-0 flex-col gap-5 overflow-y-auto px-6">
          {GROUPS.map(group => {
            const rows = list.filter(w => w.cleanup.kind === group.kind);
            return rows.length ? (
              <section key={group.kind} className="flex flex-col gap-2">
                <header className="flex items-center gap-2">
                  <h3 className="text-sm font-medium">{group.title}</h3><Badge variant="secondary">{rows.length}</Badge>
                  <span className="flex-1" />
                  {group.kind === "safe" && rows.length > 1 ? <Button size="xs" variant="destructive" onClick={() => actions.removeAll(rows)}>Remove all</Button> : null}
                </header>
                <p className="text-xs text-muted-foreground">{group.text}</p>
                <ul className="divide-y rounded-lg border">{rows.map(w => <CleanupRow key={w.key} w={w} />)}</ul>
              </section>
            ) : null;
          })}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Done</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CleanupRow({ w }) {
  const { actions, pending } = useBoard();
  const { reason, dirty, dirtyFiles, unique } = w.cleanup;
  const folder = w.detached ? w.path.split("/").slice(-2, -1)[0] : w.folder;
  return (
    <li className="flex items-start gap-3 px-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-medium" title={w.path}>{w.slice ? <SliceChip slice={w.slice} /> : null}{folder ? <span className="font-normal text-muted-foreground">{folder}/</span> : null}{worktreeName(w)}</span>
        <span className="text-xs text-muted-foreground">{reason}</span>
        {dirty ? (
          <span className="text-xs text-uncommitted">
            {plural(dirty, "uncommitted file")}: <span className="font-mono">{dirtyFiles.join(", ")}{dirty > dirtyFiles.length ? ", …" : ""}</span>
          </span>
        ) : null}
        {unique ? <span className="text-xs text-attention">{plural(unique, "commit")} no other branch or remote has</span> : null}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <IconAction icon={SquareTerminalIcon} label="Open a terminal in it" loading={pending.has(`open:${w.path}`)} onClick={() => actions.openTerminal(w)} />
        {w.branch ? <IconAction icon={EyeOffIcon} label="Keep it: hide it from the board and from Clean up" onClick={() => actions.setHidden(w.branch, true)} /> : null}
        <IconAction icon={Trash2Icon} label="Remove the worktree" loading={pending.has(`remove:${w.path}`)} onClick={() => actions.remove(w, dirty)} />
      </div>
    </li>
  );
}
