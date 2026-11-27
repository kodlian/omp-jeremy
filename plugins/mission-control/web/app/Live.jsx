import { useState } from "react";
import { ActivityIcon, GitBranchIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { useBoard, useStored } from "./store.jsx";
import { isBusy, needsYou, worktreeName } from "./model.js";
import { WorktreeRow, WorktreeTile } from "./Card.jsx";
import { FolderHeading, groupByFolder } from "./parts.jsx";

const byName = (a, b) => worktreeName(a).localeCompare(worktreeName(b));
const asleep = w => w.agent?.state === "asleep";
const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "needs", label: "Needs you", test: w => (w.agents || []).some(needsYou), none: "Nothing needs you" },
  { id: "working", label: "Working", test: w => (w.agents || []).some(isBusy), none: "No omp is at work" },
  { id: "waiting", label: "Waiting", test: w => w.column === "waiting", none: "Nothing waits" },
  { id: "uncommitted", label: "Uncommitted", test: w => w.column === "uncommitted", none: "No uncommitted work waits" },
  { id: "paused", label: "Paused", test: w => w.column === "paused", none: "Nothing is paused" },
  { id: "asleep", label: "Asleep", test: asleep, none: "No omp session sleeps" },
];
const decodeFilter = v => FILTERS.find(f => f.id === v) || FILTERS[0];
const encodeFilter = f => f.id;


export function Live({ trees, total, grouped }) {
  const { view, actions } = useBoard();
  const [filter, setFilter] = useStored("liveFilter", decodeFilter, encodeFilter);
  const groups = list => grouped ? groupByFolder(list) : [["", list]];
  const shown = trees.filter(filter.test);
  const running = shown.filter(w => w.agents?.length).sort((a, b) => Number(b.main) - Number(a.main) || byName(a, b));
  const rest = shown.filter(w => !w.agents?.length)
    .sort((a, b) => Number(asleep(b)) - Number(asleep(a)) || (Date.parse(b.agent?.at || "") || 0) - (Date.parse(a.agent?.at || "") || 0) || byName(a, b));
  const empty = !view.project ? ["Project unavailable", "Run /mission in this project's checkout to see its omp sessions here."]
    : total && !trees.length ? ["No matching worktrees", "Nothing in this project matches the filter. Clear it to see every checkout."]
    : filter.none ? (shown.length ? null : [filter.none, "All shows every worktree."])
    : !running.length ? ["No omp is running in this project", rest.some(asleep) ? "Resume a sleeping session below, or start omp in a worktree." : "Start omp in a worktree to see it here."]
    : null;
  const onDoubleClick = e => { if (e.target === e.currentTarget || e.target.dataset.empty) actions.newWorktree(); };
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-6" onDoubleClick={onDoubleClick}>
      {view.project ? <Composer /> : null}
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup variant="outline" size="sm" spacing={0} aria-label="Show" value={[filter.id]} onValueChange={v => { if (v[0]) setFilter(decodeFilter(v[0])); }}>
          {FILTERS.map(f => (
            <ToggleGroupItem key={f.id} value={f.id} className="gap-1.5">
              {f.label}<span className="text-xs text-muted-foreground tabular-nums">{trees.filter(f.test).length}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {empty ? (
        <Empty className="flex-none border border-dashed py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon"><ActivityIcon /></EmptyMedia>
            <EmptyTitle>{empty[0]}</EmptyTitle>
            <EmptyDescription>{empty[1]}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : null}
      {groups(running).map(([folder, list]) => (
        <section key={`run:${folder}`} className="flex flex-col gap-2" aria-label={folder || "Top level"}>
          {grouped ? <FolderHeading folder={folder} count={list.length} /> : null}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(340px,1fr))] items-stretch gap-3" data-empty>{list.map(w => <WorktreeTile key={w.key} w={w} folder={!grouped} />)}</div>
        </section>
      ))}
      {rest.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="live-rest-h">
          <h2 className="flex items-center gap-2 text-[13px] font-medium" id="live-rest-h">Other worktrees<Badge variant="secondary" className="tabular-nums">{rest.length}</Badge></h2>
          {groups(rest).map(([folder, list]) => (
            <div key={`rest:${folder}`} className="flex flex-col gap-2">
              {grouped && folder ? <FolderHeading folder={folder} count={list.length} sub /> : null}
              <div className="grid grid-cols-[repeat(auto-fit,minmax(420px,1fr))] gap-2" data-empty>{list.map(w => <WorktreeRow key={w.key} w={w} folder={!grouped} />)}</div>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}

function Composer() {
  const { view, actions } = useBoard();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const prompt = text.trim();
  const submit = async () => {
    if (!prompt || busy) return;
    setBusy(true);
    try { await actions.createWorktree({ prompt }); setText(""); }
    catch {}
    finally { setBusy(false); }
  };
  return (
    <form className="pt-1" onSubmit={e => { e.preventDefault(); submit(); }}>
      <InputGroup>
        <InputGroupTextarea rows={2} className="min-h-14 resize-none" value={text} aria-label="Prompt for a new worktree" onChange={e => setText(e.target.value)}
          placeholder={`Describe a change: a new worktree from ${view.project.defaultBranch} plans it`}
          onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); } }} />
        <InputGroupAddon align="block-end">
          <InputGroupButton variant="ghost" size="sm" onClick={() => actions.newWorktree({ prompt: text })}><GitBranchIcon />Branch and After…</InputGroupButton>
          <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground"><Kbd>⌘</Kbd><Kbd>↩</Kbd></span>
          <Button type="submit" size="sm" disabled={!prompt || busy}>{busy ? <Spinner /> : null}Create worktree</Button>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}
