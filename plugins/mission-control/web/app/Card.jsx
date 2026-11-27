import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import { useBoard } from "./store.jsx";
import { agentLines, ago, leadAgent, subagentLines, worktreeName, worktreeStatus } from "./model.js";
import { AgentBlock, AgentLine, ColumnGlyph, CommitAge, DepsLine, GitFacts, IconAction, MoreMenu, PrState, StatusLine, TagBadges, TodoBar, useWorktreeActions } from "./parts.jsx";

const PATH_BADGE = { ready: ["text-success border-success/30 bg-success/10", "Prerequisite done"], blocked: ["text-destructive border-destructive/30 bg-destructive/10", "Prerequisite open"] };
// Where the box stands to the open worktree, and whether it is hidden from the board.
export function pathClass(view, pathOf, w) {
  const path = pathOf(w);
  return cn("transition-[opacity,box-shadow]", path === "selected" && "ring-2 ring-info", (path === "unrelated" || view.isHidden(w)) && "opacity-45 hover:opacity-100");
}

export function OpenButton({ w, folder = true, wrap = false }) {
  const { setOpenKey } = useBoard();
  const name = worktreeName(w), shown = folder && w.folder;
  return (
    <button type="button" className={cn("card-open block min-w-0 cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring/60", wrap ? "break-words" : "truncate")}
      title={shown ? `${w.folder}/${name}` : undefined} onClick={() => setOpenKey(w.key)}>
      {shown ? <span className="font-normal text-muted-foreground">{w.folder}/</span> : null}{name}
    </button>
  );
}

function Shell({ w, className, children }) {
  const { view, pathOf } = useBoard();
  return <Card size="sm" data-key={w.key} className={cn("relative shrink-0 gap-3 hover:ring-foreground/20", pathClass(view, pathOf, w), className)} title={w.path}>{children}</Card>;
}

function Head({ w, folder = true }) {
  const { pathOf } = useBoard();
  const subtitle = leadAgent(w)?.title || w.agent?.title, badge = PATH_BADGE[pathOf(w)];
  return (
    <CardHeader>
      <CardTitle className="flex min-w-0 items-center gap-2 text-[13px] font-semibold"><ColumnGlyph id={w.column} label /><OpenButton w={w} folder={folder} /></CardTitle>
      {subtitle ? <CardDescription className="line-clamp-2">{subtitle}</CardDescription> : null}
      {w.main || badge ? (
        <CardAction className="flex gap-1">
          {w.main ? <Badge variant="secondary">main</Badge> : null}
          {badge ? <Badge variant="outline" className={badge[0]}>{badge[1]}</Badge> : null}
        </CardAction>
      ) : null}
    </CardHeader>
  );
}

function Facts({ w }) {
  const { view } = useBoard();
  return (
    <CardContent className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground empty:hidden">
      {w.pr ? <PrState pr={w.pr} /> : null}
      <GitFacts git={w.git} skipAge={!!w.git?.last && ago(worktreeStatus(w, view).at) === ago(w.git.last.at)} />
      <TagBadges w={w} />
    </CardContent>
  );
}

function Actions({ w }) {
  return (
    <CardFooter className="relative z-10 mt-auto gap-0.5 bg-transparent px-2 py-1">
      {useWorktreeActions(w).map(x => <IconAction key={x.id} {...x} />)}
      <span className="flex-1" />
      <MoreMenu w={w} />
    </CardFooter>
  );
}

export function WorktreeCard({ w, folder = true }) {
  const { view } = useBoard();
  const lead = leadAgent(w), first = lead ? agentLines(lead)[0] : null;
  return (
    <Shell w={w}>
      <Head w={w} folder={folder} />
      <CardContent className="flex flex-col gap-1.5">
        <StatusLine info={worktreeStatus(w, view)} />
        {lead ? <TodoBar todo={lead.todo} /> : null}
        {first ? <AgentLine line={first} /> : null}
        {(w.agents || []).flatMap(subagentLines).map((line, i) => <AgentLine key={i} line={line} />)}
        <DepsLine w={w} />
      </CardContent>
      <Facts w={w} />
      <Actions w={w} />
    </Shell>
  );
}

export function WorktreeTile({ w, folder = false }) {
  return (
    <Shell w={w} className="h-full">
      <Head w={w} folder={folder} />
      <CardContent className="flex flex-col gap-2">
        {w.agents.map(a => <AgentBlock key={a.id} w={w} a={a} />)}
        <DepsLine w={w} />
      </CardContent>
      <Facts w={w} />
      <Actions w={w} />
    </Shell>
  );
}

export function WorktreeRow({ w, folder = false }) {
  const { view, pathOf } = useBoard();
  return (
    <Item variant="outline" size="sm" data-key={w.key} className={cn("relative bg-card hover:border-foreground/20", pathClass(view, pathOf, w))}>
      <ItemMedia><ColumnGlyph id={w.column} label /></ItemMedia>
      <ItemContent className="min-w-0"><ItemTitle className="w-full text-[13px] font-semibold"><OpenButton w={w} folder={folder} /></ItemTitle></ItemContent>
      <ItemActions className="text-xs text-muted-foreground">
        <StatusLine info={worktreeStatus(w, view)} />
        {w.agent?.state === "asleep" ? null : <CommitAge last={w.git?.last} />}
      </ItemActions>
    </Item>
  );
}

export function WorktreeNode({ w, folder }) {
  const { view, pathOf } = useBoard();
  return (
    <div className={cn("relative flex flex-col gap-1 rounded-lg border bg-card px-3 py-2 text-card-foreground", pathClass(view, pathOf, w))}>
      <div className="flex min-w-0 items-center gap-2">
        <ColumnGlyph id={w.column} label />
        <h3 className="min-w-0 flex-1 text-[13px] font-semibold"><OpenButton w={w} folder={folder} wrap /></h3>
        {w.pr ? <PrState pr={w.pr} /> : null}
      </div>
      <StatusLine info={worktreeStatus(w, view)} />
    </div>
  );
}
