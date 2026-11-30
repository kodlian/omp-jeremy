import { Fragment, useSyncExternalStore } from "react";
import {
  BellIcon, BotIcon, CheckIcon, ChevronRightIcon, CircleHelpIcon, ClockIcon, DotIcon, EllipsisIcon, EyeIcon, EyeOffIcon, FileDiffIcon, FileTextIcon,
  FolderIcon, GitMergeIcon, GitPullRequestClosedIcon, GitPullRequestDraftIcon, GitPullRequestIcon, LinkIcon, ListTodoIcon,
  MessageSquareIcon, MoonIcon, PlayIcon, TerminalIcon, Trash2Icon, TriangleAlertIcon, UserIcon, WrenchIcon, XIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuShortcut, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useBoard } from "./store.jsx";
import { agentInfo, agentLines, ago, columnTitle, elapsed, needsYou, plural, subagentLines, waitText, worktreeName } from "./model.js";

// MARK: folders
export const decodeGroup = v => v !== "0";
export const encodeGroup = v => v ? "1" : "0";
export function groupByFolder(list) {
  const groups = new Map();
  for (const w of list) groups.set(w.folder || "", [...(groups.get(w.folder || "") || []), w]);
  return [...groups].sort(([a], [b]) => (a === "") === (b === "") ? a.localeCompare(b) : a === "" ? -1 : 1);
}
export function FolderHeading({ folder, count, sub = false }) {
  const { view, actions } = useBoard();
  const collapsed = isFolderCollapsed(view.project, folder);
  const label = <><FolderIcon className="size-3.5 text-muted-foreground" />{folder || "Top level"}<Badge variant="secondary" className="tabular-nums">{count}</Badge></>;
  return (
    <h2 className={cn("flex items-center", sub ? "text-xs text-muted-foreground" : "text-[13px] font-medium")}>
      {folder ? (
        <button type="button" className="-ml-1 flex items-center gap-2 rounded-md px-1 py-0.5 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          aria-expanded={!collapsed} title={collapsed ? `Show ${folder}` : `Collapse ${folder}`} onClick={() => actions.setFolderCollapsed(folder, !collapsed)}>
          <ChevronRightIcon className={cn("size-3.5 text-muted-foreground transition-transform", !collapsed && "rotate-90")} />{label}
        </button>
      ) : <span className="flex items-center gap-2">{label}</span>}
    </h2>
  );
}
export const isFolderCollapsed = (project, folder) => !!folder && (project?.collapsed || []).includes(folder);

// MARK: columns
const GLYPH = {
  planning: <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2.2 2.2" />,
  waiting: <><circle cx="8" cy="8" r="7" fill="currentColor" /><path d="M6 6.3C6 5 7 4.3 8 4.3S10 5 10 6.2C10 7.4 8 7.6 8 8.9v.4" fill="none" stroke="var(--color-background)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /><circle cx="8" cy="11.5" r="0.95" fill="var(--color-background)" /></>,
  doing: <><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M8 4.5a3.5 3.5 0 0 1 0 7z" fill="currentColor" /></>,
  uncommitted: <><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="8" cy="8" r="2" fill="currentColor" /></>,
  paused: <><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M6.6 6v4M9.4 6v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></>,
  pr: <><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="8" cy="8" r="3.5" fill="currentColor" /></>,
  idle: <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />,
  done: <><circle cx="8" cy="8" r="7" fill="currentColor" /><path d="M5 8.2l2 2 4-4.2" fill="none" stroke="var(--color-background)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></>,
};
const GLYPH_COLOR = { planning: "text-planning", waiting: "text-attention", doing: "text-info", uncommitted: "text-uncommitted", pr: "text-success", idle: "text-muted-foreground/50", done: "text-done" };
export const ColumnGlyph = ({ id, label = false }) => (
  <svg viewBox="0 0 16 16" className={cn("size-3.5 shrink-0 text-muted-foreground", GLYPH_COLOR[id])} {...(label ? { role: "img", "aria-label": columnTitle(id) } : { "aria-hidden": true })}>
    {label ? <title>{columnTitle(id)}</title> : null}{GLYPH[id]}
  </svg>
);
export const ColumnLabel = ({ id }) => <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap"><ColumnGlyph id={id} />{columnTitle(id)}</span>;

// MARK: clock
const ticker = { listeners: new Set(), timer: 0 };
function subscribe(fn) {
  ticker.listeners.add(fn);
  ticker.timer ||= setInterval(() => ticker.listeners.forEach(l => l()), 1000);
  return () => { ticker.listeners.delete(fn); if (!ticker.listeners.size) { clearInterval(ticker.timer); ticker.timer = 0; } };
}
const second = () => Math.floor(Date.now() / 1000);
const Num = ({ children }) => <span className="font-normal text-muted-foreground tabular-nums">{children}</span>;
export function Elapsed({ since }) { useSyncExternalStore(subscribe, second); return <Num>{elapsed(since)}</Num>; }
export const TimeAgo = ({ at }) => <time dateTime={at} title={new Date(at).toLocaleString()}>{ago(at)}</time>;

// MARK: tooltips
export function Tip({ label, children }) {
  return <Tooltip><TooltipTrigger render={children} /><TooltipContent>{label}</TooltipContent></Tooltip>;
}
export function IconAction({ icon: Icon, label, onClick, href, size = "icon-xs", loading = false }) {
  const button = href
    ? <Button variant="ghost" size={size} aria-label={label} nativeButton={false} render={<a href={href} target="_blank" rel="noopener" />}><Icon /></Button>
    : <Button variant="ghost" size={size} aria-label={label} onClick={onClick} disabled={loading}>{loading ? <Spinner /> : <Icon />}</Button>;
  return <Tip label={label}>{button}</Tip>;
}

// MARK: status
const MARK = { waiting: ClockIcon, plan: FileTextIcon, asleep: MoonIcon, dot: DotIcon, none: DotIcon };
const TONE = { busy: "text-info", idle: "text-success", faint: "font-normal text-muted-foreground" };
export function StatusLine({ info }) {
  const Mark = MARK[info.mark];
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-[13px] whitespace-nowrap" title={info.title}>
      {info.tone === "needs"
        ? <Badge className="attention-pulse border-attention/40 bg-attention/15 text-attention">{info.mark === "plan" ? <FileTextIcon /> : <BellIcon />}{info.text}</Badge>
        : <span className={cn("flex min-w-0 items-center gap-1.5 font-medium", TONE[info.tone])}>
            {info.mark === "busy" ? <Spinner className="size-3.5" /> : <Mark className="size-3.5 shrink-0" />}<span className="truncate">{info.text}</span>
          </span>}
      {info.since ? <Elapsed since={info.since} /> : null}
      {info.at ? <Num>{info.mark === "asleep" ? "· active " : ""}<TimeAgo at={info.at} /></Num> : null}
      {info.count > 1 ? <Num>{plural(info.count, "omp")}</Num> : null}
    </div>
  );
}

export function TodoBar({ todo }) {
  if (!todo?.total) return null;
  return (
    <div className="flex items-center gap-2" title={`${todo.done} of ${todo.total} to-dos done`}>
      <Progress value={Math.round(todo.done / todo.total * 100)} className="flex-1" aria-label="To-dos done" />
      <Num>{todo.done}/{todo.total}</Num>
    </div>
  );
}

// MARK: agent lines
const LINE_ICON = { asks: CircleHelpIcon, todo: ListTodoIcon, says: MessageSquareIcon, step: WrenchIcon, you: UserIcon, agent: BotIcon };
export function AgentLine({ line }) {
  const Icon = LINE_ICON[line.kind];
  return (
    <div className={cn("flex min-w-0 items-center gap-1.5 text-muted-foreground", line.tone === "attention" && "text-attention")} title={`${line.label}: ${line.text}`}>
      <Icon className="size-3.5 shrink-0" aria-label={line.label} />
      <span className="truncate">{line.kind === "agent" ? <><span className="text-foreground">{line.label}</span> {line.text}</> : line.text}</span>
    </div>
  );
}
export function AgentDetails({ lines }) {
  if (!lines.length) return null;
  return (
    <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-1.5">
      {lines.map((line, i) => {
        const Icon = LINE_ICON[line.kind];
        return (
          <Fragment key={i}>
            <dt className="flex h-lh items-center gap-1.5 text-muted-foreground"><Icon className="size-3.5" />{line.label}</dt>
            <dd className={cn("line-clamp-4 break-words", line.tone === "attention" && "text-attention")}>{line.text}</dd>
          </Fragment>
        );
      })}
    </dl>
  );
}
export function AgentBlock({ w, a }) {
  const { view, actions, pending } = useBoard();
  const status = <StatusLine info={agentInfo(a, view)} />;
  const loading = pending.has(`open:${w.path}`);
  return (
    <div className={cn("flex flex-col gap-2 rounded-lg border bg-background/40 p-3", needsYou(a) && "border-attention/40 bg-attention/10")}>
      <div className="flex min-w-0 items-center gap-2">
        {a.title ? <span className="flex-1 truncate font-medium" title={a.title}>{a.title}</span> : <div className="flex-1">{status}</div>}
        <IconAction icon={TerminalIcon} label={a.terminal ? "Bring this omp's terminal forward" : "Its terminal isn't known yet"} loading={loading} onClick={() => actions.openTerminal(w, a)} />
      </div>
      {a.title ? status : null}
      <TodoBar todo={a.todo} />
      <AgentDetails lines={[...agentLines(a), ...subagentLines(a)]} />
    </div>
  );
}

export function DepsLine({ w }) {
  const { view } = useBoard();
  const names = ws => ws.map((x, i) => <Fragment key={x.key}>{i ? ", " : ""}{x.slice ? <SliceChip slice={x.slice} /> : null}<span className="font-medium text-foreground">{worktreeName(x)}</span></Fragment>);
  const waiting = w.waitingFor || [];
  if (waiting.length) return <div className="flex min-w-0 items-center gap-1.5 text-muted-foreground" title={waitText(view, waiting)}><ClockIcon className="size-3.5 shrink-0" /><span className="truncate">Waiting for {names(waiting.map(k => view.byKey.get(k) || { key: k, title: k.split("/").pop() }))}</span></div>;
  const pre = view.prerequisites(w);
  if (!pre.length || pre.some(x => x.column !== "done")) return null;
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
      <LinkIcon className="size-3.5 shrink-0" /><span className="truncate">Builds on {names(pre)}</span><CheckIcon className="size-3.5 text-success" />
    </div>
  );
}

// MARK: git and pull request
const PR = {
  open: [GitPullRequestIcon, "text-success"],
  draft: [GitPullRequestDraftIcon, "text-muted-foreground"],
  merged: [GitMergeIcon, "text-done"],
  closed: [GitPullRequestClosedIcon, "text-destructive"],
};
const CHECKS = { passing: [CheckIcon, "text-success", "Checks pass"], failing: [XIcon, "text-destructive", "Checks fail"], pending: [DotIcon, "text-attention", "Checks running"] };
export function PrState({ pr }) {
  const [Icon, tone] = PR[pr.state] || PR.open, [Check, checkTone, checkText] = CHECKS[pr.checks] || [];
  return (
    <a className="relative z-10 inline-flex items-center gap-1.5 text-muted-foreground hover:underline" href={pr.url} target="_blank" rel="noopener" title={`${pr.state} pull request into ${pr.base}: ${pr.title}`}>
      <span className="inline-flex items-center gap-1"><Icon className={cn("size-3.5", tone)} />#{pr.number}</span>
      {Check ? <Check className={cn("size-3.5", checkTone)} aria-label={checkText} /> : null}
      {pr.review === "changes_requested" ? <FileDiffIcon className="size-3.5 text-attention" aria-label="Changes requested" /> : null}
      {pr.conflicts ? <TriangleAlertIcon className="size-3.5 text-destructive" aria-label="Conflicts" /> : null}
      {pr.unresolved > 0 ? <span className="inline-flex items-center gap-1 text-muted-foreground"><MessageSquareIcon className="size-3.5" />{pr.unresolved}</span> : null}
    </a>
  );
}

const Fact = ({ label, className, children }) => <Tip label={label}><span className={cn("whitespace-nowrap tabular-nums", className)}>{children}</span></Tip>;
export function GitFacts({ git, skipAge = false }) {
  if (!git) return null;
  const diff = git.added || git.removed;
  return (
    <div className="@container flex w-full flex-col gap-1.5">
      {diff ? (
        <span className="inline-flex items-center gap-1.5 text-xs tabular-nums" title={`${git.added} lines added, ${git.removed} removed, in ${plural(git.files, "file")} that differ from where this branch left its base`}>
          <span className="text-success">+{git.added}</span><span className="text-destructive">−{git.removed}</span>
        </span>
      ) : null}
      <div className="flex flex-nowrap items-center gap-x-3 empty:hidden">
        {git.dirty ? <Fact label={`${plural(git.dirty, "file")} with changes not yet committed (changed, staged or untracked)`} className="text-uncommitted">{git.dirty} uncommitted</Fact> : null}
        {git.commits ? <Fact label={`${plural(git.commits, "commit")} on this branch since it left its base`}>{plural(git.commits, "commit")} ahead</Fact> : null}
        {skipAge ? null : <span className="ml-auto"><CommitAge last={git.last} /></span>}
      </div>
    </div>
  );
}
const CommitAge = ({ last }) => last ? <Fact label={`Newest commit on this branch: ${last.subject}`}><span className="hidden @min-[22rem]:inline">last commit </span><TimeAgo at={last.at} /></Fact> : null;
// One compact chip that says the branch has work; the hover lists the details.
export function GitSummary({ git }) {
  if (!git || !(git.added || git.removed || git.dirty || git.commits)) return null;
  const diff = git.added || git.removed;
  const details = (
    <div className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1 py-0.5 tabular-nums">
      {diff ? <><span className="text-muted-foreground">Diff</span><span><span className="text-success">+{git.added}</span> <span className="text-destructive">−{git.removed}</span> <span className="text-muted-foreground">in {plural(git.files, "file")}</span></span></> : null}
      {git.dirty ? <><span className="text-muted-foreground">Uncommitted</span><span className="text-uncommitted">{plural(git.dirty, "file")}</span></> : null}
      {git.commits ? <><span className="text-muted-foreground">Ahead</span><span>{plural(git.commits, "commit")}</span></> : null}
      {git.last ? <><span className="text-muted-foreground">Last commit</span><span><span className="text-muted-foreground">{ago(git.last.at)} · </span>{git.last.subject}</span></> : null}
    </div>
  );
  return (
    <Tip label={details}>
      <span className="relative z-10 inline-flex items-center gap-1.5 text-xs whitespace-nowrap tabular-nums">
        {diff ? <><span className="text-success">+{git.added}</span><span className="text-destructive">−{git.removed}</span></> : <span>{plural(git.commits || 0, "commit")}</span>}
        {git.dirty ? <span className="size-1.5 rounded-full bg-attention" aria-label={`${git.dirty} uncommitted`} /> : null}
      </span>
    </Tip>
  );
}

// The slice of a plan a worktree's branch builds ("S4"), from its `branch.<name>.slice` setting: an outlined chip before its name, as in
// cmux's sidebar.
export function SliceChip({ slice }) {
  return (
    <span className="mr-1.5 inline-flex h-4 shrink-0 items-center rounded border border-foreground/20 px-1 align-[1px] font-mono text-[10px] leading-none font-semibold text-muted-foreground"
      aria-label={`Slice ${slice}`}>{slice}</span>
  );
}

const TAG_COLORS = ["#0075ca", "#008672", "#7057ff", "#d876e3", "#d73a4a", "#e99695", "#fbca04", "#0e8a16"];
export const tagColor = tag => TAG_COLORS[[...tag].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TAG_COLORS.length];
export function TagBadge({ tag, onRemove, ...props }) {
  return (
    <Badge variant="outline" {...props}>
      <span className="size-2 rounded-full" style={{ background: tagColor(tag) }} />{tag}
      {onRemove ? <button type="button" className="-mr-1 rounded-full opacity-60 hover:opacity-100" aria-label={`Remove ${tag}`} onClick={onRemove}><XIcon className="size-3" /></button> : null}
    </Badge>
  );
}
export function TagBadges({ w, onRemove }) {
  const own = new Set(w.ownTags || []);
  return (w.tags || []).map(t => <TagBadge key={t} tag={t} title={own.has(t) ? undefined : "From a tag rule"} onRemove={onRemove && own.has(t) ? () => onRemove(t) : undefined} />);
}

// MARK: actions
export function useWorktreeActions(w) {
  const { actions, pending } = useBoard();
  const a = w.actions || {};
  const list = [{ id: "open", label: "Open terminal", icon: TerminalIcon, loading: pending.has(`open:${w.path}`), onClick: () => actions.openTerminal(w) }];
  if (a.pr === "open" && w.pr) list.push({ id: "pr", label: `PR #${w.pr.number}`, icon: GitPullRequestIcon, href: w.pr.url });
  else if (a.pr === "create") list.push({ id: "pr", label: "Create PR", icon: GitPullRequestIcon, loading: pending.has(`pr:${w.path}`), onClick: () => actions.createPr(w) });
  if (a.resume) list.push({ id: "resume", label: "Resume", icon: PlayIcon, loading: pending.has(`resume:${w.path}`), onClick: () => actions.resume(w) });
  return list;
}
export function MoreMenu({ w, variant = "ghost", size = "icon-xs" }) {
  const { view, actions } = useBoard();
  const others = view.worktrees.filter(x => x.key !== w.key);
  const linked = new Set(view.prerequisites(w).map(x => x.key));
  const hidden = view.isHidden(w);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant={variant} size={size} aria-label="More actions" />}><EllipsisIcon /></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate">{worktreeName(w)}</DropdownMenuLabel>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger><LinkIcon />Depends on…{linked.size ? <DropdownMenuShortcut>{linked.size}</DropdownMenuShortcut> : null}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-80 w-72">
              {others.length ? others.map(x => (
                <DropdownMenuCheckboxItem key={x.key} checked={linked.has(x.key)} onCheckedChange={on => actions.setLink(x.key, w.key, on)}>
                  <ColumnGlyph id={x.column} /><span className="truncate">{worktreeName(x)}</span>
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">{view.madeFrom(x.key, w.key) ? "made from" : columnTitle(x.column)}</span>
                </DropdownMenuCheckboxItem>
              )) : <DropdownMenuItem disabled>The project has no other checkout</DropdownMenuItem>}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          {w.branch && !w.detached ? (
            <DropdownMenuItem onClick={() => actions.setHidden(w.branch, !hidden)}>{hidden ? <EyeIcon /> : <EyeOffIcon />}{hidden ? "Show on the board" : "Hide from the board"}</DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={!w.actions?.remove} onClick={() => actions.remove(w)}>
          <Trash2Icon />
          <span className="flex flex-col">Remove worktree…{w.actions?.remove ? null : <span className="text-xs text-muted-foreground">{w.main ? "The main checkout stays" : "End its omp to remove it"}</span>}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
