import { Badge } from "@/components/ui/badge";
import { useBoard } from "./store.jsx";
import { COLUMNS } from "./model.js";
import { ColumnLabel, FolderHeading, groupByFolder, isFolderCollapsed } from "./parts.jsx";
import { WorktreeCard } from "./Card.jsx";

export function Board({ trees, filtered, grouped }) {
  const { view, actions } = useBoard();
  const onDoubleClick = e => { if (e.target === e.currentTarget || e.target.dataset.empty) actions.newWorktree(); };
  const bands = grouped ? groupByFolder(trees) : [["", trees]];
  return (
    <div className="min-w-0 flex-1 overflow-auto px-4 pt-(--app-bar-h) pb-4" onDoubleClick={onDoubleClick}>
      <div className="grid w-max min-w-full content-start gap-x-3 gap-y-2" style={{ gridTemplateColumns: `repeat(${COLUMNS.length}, minmax(240px, 300px))` }} data-empty>
        <div aria-hidden className="progressive-edge sticky top-0 z-10 -mx-4 bg-background/85 backdrop-blur-md" style={{ gridRow: 1, gridColumn: "1 / -1" }} />
        {COLUMNS.map((col, index) => (
          <h2 key={col.id} style={{ gridRow: 1, gridColumn: index + 1 }} className={`sticky top-0 z-20 flex items-center gap-2 px-3 py-2 text-[13px] ${col.id === "idle" ? "*:opacity-60" : ""}`}>
            <ColumnLabel id={col.id} /><Badge variant="secondary" className="tabular-nums">{trees.filter(w => w.column === col.id).length}</Badge>
          </h2>
        ))}
        {bands.map(([folder, list]) => {
          const folded = grouped && isFolderCollapsed(view.project, folder);
          return (
            <div key={folder} className="contents" role="group" aria-label={grouped ? folder || "Top level" : undefined}>
              {grouped ? <div className="sticky left-0 col-span-full mt-3 w-fit"><FolderHeading folder={folder} count={list.length} /></div> : null}
              {COLUMNS.map((col, index) => {
                const cards = list.filter(w => w.column === col.id);
                return (
                  <section key={col.id} aria-label={col.title} data-empty inert={folded} data-folded={folded || undefined}
                    className={`fold min-h-16 rounded-[calc(var(--radius-xl)+0.5rem+1px)] border bg-foreground/[0.025] p-2 ${col.id === "idle" ? "opacity-60" : ""}`}>
                    <div className="cascade -m-1.5 flex min-h-0 flex-col gap-2 overflow-hidden p-1.5" style={{ "--group": index }} data-empty>
                      {cards.length ? cards.map(w => <WorktreeCard key={w.key} w={w} folder={!grouped} />)
                        : grouped ? null
                        : <p className="px-2 py-6 text-center text-xs text-pretty text-muted-foreground" data-empty>{filtered ? "No matching worktrees" : col.empty}</p>}
                    </div>
                  </section>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
