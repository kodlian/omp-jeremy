import { useState } from "react";
import { GitBranchIcon, GitCommitHorizontalIcon, PlusIcon, TagIcon, XIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { useBoard } from "./store.jsx";
import { columnTitle, slicedName, worktreeName, worktreeStatus } from "./model.js";
import { AgentBlock, ColumnGlyph, ColumnLabel, DepsLine, GitFacts, IconAction, MoreMenu, PrState, SliceChip, StatusLine, TagBadges, Tip, useWorktreeActions } from "./parts.jsx";

export function Panel({ worktreeKey }) {
  const { view, setOpenKey, actions } = useBoard();
  const w = view.byKey.get(worktreeKey), status = worktreeStatus(w, view);
  const pre = view.prerequisites(w), after = view.dependents(w), agents = w.agents || [];
  return (
    <aside className="panel mr-3 mb-3 flex w-(--panel-w,460px) shrink-0 flex-col overflow-hidden rounded-xl border bg-card shadow-lg" aria-label={`${worktreeName(w)} details`}>
      <header className="flex h-12 shrink-0 items-center gap-3 border-b px-4">
        <ColumnLabel id={w.column} />
        <StatusLine info={status} />
        <span className="flex-1" />
        <Tip label={<>Close <Kbd>Esc</Kbd></>}><Button variant="ghost" size="icon-sm" aria-label="Close" onClick={() => setOpenKey(null)}><XIcon /></Button></Tip>
      </header>
      <div className="flex-1 overflow-y-auto">
        <div className="flex flex-col gap-3 p-4">
          <h2 className="text-base font-semibold break-all">{w.slice ? <SliceChip slice={w.slice} /> : null}{w.folder ? <span className="font-normal text-muted-foreground">{w.folder}/</span> : null}{worktreeName(w)}</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {w.branch ? <Badge variant="secondary"><GitBranchIcon />{w.branch}</Badge> : <span>detached {w.detached}</span>}
            <span className="truncate" title={w.path}>{w.path}</span>
          </div>
          <DepsLine w={w} />
          <div className="flex flex-wrap gap-2">
            {useWorktreeActions(w).map(x => x.href
              ? <Button key={x.id} variant="outline" size="sm" nativeButton={false} render={<a href={x.href} target="_blank" rel="noopener" />}><x.icon />{x.label}</Button>
              : <Button key={x.id} variant={x.id === "open" ? "default" : "outline"} size="sm" onClick={x.onClick} disabled={x.loading}>{x.loading ? <Spinner /> : <x.icon />}{x.label}</Button>)}
            <MoreMenu w={w} variant="outline" size="icon-sm" />
          </div>
        </div>
        <Section title="omp" count={agents.length}>
          {agents.length ? <div className="flex flex-col gap-2">{agents.map(a => <AgentBlock key={a.id} w={w} a={a} />)}</div> : <None>{status.text}</None>}
        </Section>
        <Section title="Git">
          {w.git ? (
            <div className="flex flex-col gap-2">
              {w.git.last ? <div className="flex min-w-0 items-center gap-1.5" title={w.git.last.subject}><GitCommitHorizontalIcon className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate text-xs">{w.git.last.subject}</span></div> : null}
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground"><GitFacts git={w.git} /></div>
            </div>
          ) : <None>No git information yet</None>}
        </Section>
        {w.pr ? <Section title="Pull request"><PrDetails pr={w.pr} /></Section> : null}
        <Section title="Depends on" count={pre.length} action={<AddDependency w={w} />}>
          {pre.length ? <DepList list={pre} made={x => view.madeFrom(x.key, w.key)} onRemove={x => actions.setLink(x.key, w.key, false)} /> : <None>Nothing</None>}
        </Section>
        {after.length ? <Section title="Needed by" count={after.length}><DepList list={after} made={x => view.madeFrom(w.key, x.key)} onRemove={x => actions.setLink(w.key, x.key, false)} /></Section> : null}
        <Section title="Tags" action={<AddTag w={w} />}>
          {w.tags?.length ? <div className="flex flex-wrap gap-1.5"><TagBadges w={w} onRemove={t => actions.setTags(w, (w.ownTags || []).filter(x => x !== t))} /></div> : <None>None</None>}
        </Section>
      </div>
    </aside>
  );
}

const None = ({ children }) => <p className="text-muted-foreground">{children}</p>;

function Section({ title, count, action, children }) {
  return (
    <section className="flex flex-col gap-2 border-t px-4 py-3">
      <div className="flex h-7 items-center gap-2">
        <h3 className="text-[13px] font-medium text-muted-foreground">{title}</h3>
        {count ? <Badge variant="secondary" className="tabular-nums">{count}</Badge> : null}
        <span className="flex-1" />{action}
      </div>
      {children}
    </section>
  );
}

function PrDetails({ pr }) {
  const facts = [pr.checks ? `checks ${pr.checks}` : null, pr.review ? pr.review.replace(/_/g, " ") : null,
    pr.conflicts ? "conflicts" : null, pr.unresolved > 0 ? `${pr.unresolved} unresolved` : null].filter(Boolean);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex min-w-0 items-center gap-2"><PrState pr={pr} /><a className="truncate font-medium hover:underline" href={pr.url} target="_blank" rel="noopener">{pr.title}</a></div>
      <p className="text-xs text-muted-foreground">into <span className="text-foreground">{pr.base}</span>{facts.map(f => `, ${f}`).join("")}</p>
    </div>
  );
}

function DepList({ list, made, onRemove }) {
  const { setOpenKey } = useBoard();
  return (
    <ItemGroup className="gap-1">
      {list.map(x => (
        <Item key={x.key} size="sm" variant="outline" className="relative py-1.5">
          <ItemMedia><ColumnGlyph id={x.column} /></ItemMedia>
          <ItemContent className="min-w-0">
            <ItemTitle className="w-full text-[13px]">
              <button type="button" className="truncate text-left after:absolute after:inset-0 after:content-['']" onClick={() => setOpenKey(x.key)}>{x.slice ? <SliceChip slice={x.slice} /> : null}{worktreeName(x)}</button>
            </ItemTitle>
            <ItemDescription className="text-xs">{made(x) ? "made from its branch" : columnTitle(x.column)}</ItemDescription>
          </ItemContent>
          <ItemActions className="relative z-10"><IconAction icon={XIcon} label={`Remove the dependency with ${slicedName(x)}`} onClick={() => onRemove(x)} /></ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}

function AddDependency({ w }) {
  const { view, actions } = useBoard();
  const has = new Set(view.prerequisites(w).map(x => x.key)), below = new Set(), todo = [w.key];
  while (todo.length) { const k = todo.pop(); for (const l of view.links) if (l.from === k && !below.has(l.to)) { below.add(l.to); todo.push(l.to); } }
  const others = view.worktrees.filter(x => x.key !== w.key && !has.has(x.key) && !below.has(x.key));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-xs" aria-label="Add a dependency" />}><PlusIcon /></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 w-72">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate">{slicedName(w)} depends on</DropdownMenuLabel>
          {others.length ? others.map(x => (
            <DropdownMenuItem key={x.key} onClick={() => actions.setLink(x.key, w.key, true)}>
              <ColumnGlyph id={x.column} /><span className="truncate">{x.slice ? <SliceChip slice={x.slice} /> : null}{worktreeName(x)}</span><DropdownMenuShortcut>{columnTitle(x.column)}</DropdownMenuShortcut>
            </DropdownMenuItem>
          )) : <DropdownMenuItem disabled>No other checkout can be a prerequisite</DropdownMenuItem>}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AddTag({ w }) {
  const { view, actions } = useBoard();
  const [naming, setNaming] = useState(false);
  const own = w.ownTags || [], unused = (view.project?.tags || []).filter(x => !own.includes(x));
  const add = tags => actions.setTags(w, [...new Set([...own, ...tags])]);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-xs" aria-label="Add a tag" />}><PlusIcon /></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={() => setNaming(true)}><PlusIcon />New tag…</DropdownMenuItem>
          {unused.length ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>Tags in this project</DropdownMenuLabel>
                {unused.map(x => <DropdownMenuItem key={x} onClick={() => add([x])}><TagIcon />{x}</DropdownMenuItem>)}
              </DropdownMenuGroup>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <NewTagDialog open={naming} onAdd={add} onClose={() => setNaming(false)} />
    </>
  );
}

function NewTagDialog({ open, onAdd, onClose }) {
  const [text, setText] = useState("");
  const submit = () => {
    const tags = text.toLowerCase().split(/[\s,]+/).filter(Boolean);
    if (tags.length) { onAdd(tags); setText(""); onClose(); }
  };
  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>New tag</DialogTitle><DialogDescription>Tags group worktrees in the tag bar.</DialogDescription></DialogHeader>
        <Field>
          <FieldLabel htmlFor="new-tag">Tags</FieldLabel>
          <Input id="new-tag" autoFocus value={text} placeholder="nutrition ui…" autoComplete="off" spellCheck={false}
            onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); submit(); } }} />
          <FieldDescription>Separate several with spaces or commas</FieldDescription>
        </Field>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={submit}>Add tag</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
