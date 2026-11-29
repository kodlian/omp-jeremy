import { useDeferredValue, useEffect, useRef, useState } from "react";
import {
  ActivityIcon, ChevronDownIcon, EyeIcon, EyeOffIcon, FolderGitIcon, FolderTreeIcon, GitBranchIcon, KanbanIcon, PlayIcon, PlusIcon, RefreshCwIcon,
  RocketIcon, SearchIcon, SettingsIcon, TagIcon, Trash2Icon, WorkflowIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { LS, THEMES, applyTheme, decodeTheme, useBoard, useStored } from "./store.jsx";
import { matchesFilter, plural } from "./model.js";
import { TagBadge, Tip, decodeGroup, encodeGroup } from "./parts.jsx";
import { Board } from "./Board.jsx";
import { Graph } from "./Graph.jsx";
import { Live } from "./Live.jsx";
import { Panel } from "./Panel.jsx";
import { ScriptsDialog, TagRulesDialog } from "./Dialogs.jsx";
import { CleanupButton, CleanupDialog } from "./Cleanup.jsx";

const VIEWS = [
  { id: "board", label: "Board", icon: KanbanIcon, description: "Every worktree by where it stands" },
  { id: "pipeline", label: "Graph", icon: WorkflowIcon, description: "Which branch each worktree comes from" },
  { id: "live", label: "Live", icon: ActivityIcon, description: "What every omp is doing and what waits for you" },
];
const decodeView = v => VIEWS.some(x => x.id === v) ? v : "board";
const asIs = v => v;
const decodeList = v => { try { const list = JSON.parse(v); return Array.isArray(list) ? list : []; } catch { return []; } };
const decodeFlag = v => v === "1";
const encodeFlag = v => v ? "1" : "0";
const scriptName = path => path ? path.split("/").pop() : "None";
const typingIn = target => target.closest?.("input, textarea, select, [contenteditable]");

export function App() {
  const { board, view, openKey, setOpenKey, actions } = useBoard();
  const [shownKey, setShownKey] = useState(openKey);
  if (openKey && openKey !== shownKey) setShownKey(openKey);
  const [cleaning, setCleaning] = useState(false);
  const project = view.project, scope = project?.id || "";
  const [mode, setMode] = useStored("boardView", decodeView, asIs);
  const [chosenTags, setChosenTags] = useStored(`tags.${scope}`, decodeList, JSON.stringify);
  const [showHidden, setShowHidden] = useStored(`showHidden.${scope}`, decodeFlag, encodeFlag);
  const [theme, setTheme] = useStored("theme", decodeTheme, asIs);
  const [grouped, setGrouped] = useStored("group", decodeGroup, encodeGroup);
  useEffect(() => applyTheme(theme), [theme]);
  const [filter, setFilter] = useState("");
  const query = useDeferredValue(filter.trim().toLowerCase());
  const search = useRef(null);

  const tags = chosenTags.filter(t => project?.tags.includes(t));
  const hiddenCount = view.worktrees.filter(view.isHidden).length;
  const trees = view.worktrees.filter(w => (showHidden || !view.isHidden(w)) && (!tags.length || w.tags.some(t => tags.includes(t))) && matchesFilter(w, query));
  const filtered = !!query || tags.length > 0;

  useEffect(() => {
    const onKey = e => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("[role=dialog], [role=alertdialog]")) return;
      const typing = typingIn(e.target);
      if (e.key === "Escape" && typing) e.target.blur();
      else if (e.key === "Escape" && openKey) setOpenKey(null);
      else if (typing) return;
      else if (e.key === "/") search.current?.focus();
      else if (e.key === "n" || e.key === "N") actions.newWorktree();
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const closeOnEmpty = e => {
    if (!openKey || !e.currentTarget.contains(e.target) || !getSelection().isCollapsed) return;
    if (!e.target.closest("[data-key], .panel, .resizer, .graph, a, button, input, textarea, label, [role=button], [role=separator]")) setOpenKey(null);
  };

  const content = !board ? <div className="grid flex-1 place-items-center"><Spinner className="size-6" /></div>
    : mode === "pipeline" ? <Graph key={scope} trees={trees} filtered={filtered} />
    : mode === "live" ? <Live trees={trees} total={view.worktrees.length} onShowBoard={() => setMode("board")} />
    : <Board trees={trees} filtered={filtered} grouped={grouped} />;
  return (
    <div className="relative h-full" ref={measureAppBar}>
      <div className={cn("absolute inset-x-0 top-0 z-30 bg-background/85 backdrop-blur-md", mode !== "board" && "progressive-edge")} data-app-bar>
      <header className="grid h-14 shrink-0 grid-cols-[minmax(max-content,1fr)_minmax(10rem,20rem)_minmax(max-content,1fr)] items-center gap-3 overflow-x-auto px-3 sm:px-4">
        <div className="flex items-center gap-2">
        <ToggleGroup variant="outline" size="sm" spacing={0} aria-label="View" value={[mode]} onValueChange={v => { if (v[0]) setMode(v[0]); }}>
          {VIEWS.map(v => (
            <Tooltip key={v.id}>
              <TooltipTrigger render={<ToggleGroupItem value={v.id} aria-label={v.label} />}><v.icon /></TooltipTrigger>
              <TooltipContent><b className="font-medium">{v.label}</b> · {v.description}</TooltipContent>
            </Tooltip>
          ))}
        </ToggleGroup>
        <span className="hidden items-center gap-2 font-semibold whitespace-nowrap lg:flex"><RocketIcon className="size-4" />Mission Control</span>
        <Separator orientation="vertical" className="hidden h-5 lg:block" />
        <ProjectMenu />
        <ConnectionDot />
        </div>
        <InputGroup className="w-full">
          <InputGroupAddon><SearchIcon /></InputGroupAddon>
          <InputGroupInput ref={search} placeholder="Filter worktrees…" aria-label="Filter worktrees" autoComplete="off" spellCheck={false} value={filter}
            onChange={e => setFilter(e.target.value)} onKeyDown={e => { if (e.key === "Escape" && filter) { e.preventDefault(); setFilter(""); } }} />
          {filter ? null : <InputGroupAddon align="inline-end"><Kbd>/</Kbd></InputGroupAddon>}
        </InputGroup>
        <div className="flex items-center justify-end gap-2">
        <CleanupButton onClick={() => setCleaning(true)} />
        <DropdownMenu>
          <Tip label="Settings"><DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Settings" />}><SettingsIcon /></DropdownMenuTrigger></Tip>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuGroup>
              <DropdownMenuLabel>View</DropdownMenuLabel>
              <DropdownMenuCheckboxItem checked={grouped} onCheckedChange={setGrouped}><FolderTreeIcon />Group by folder</DropdownMenuCheckboxItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Color theme</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
                {THEMES.map(t => (
                  <DropdownMenuRadioItem key={t.id} value={t.id}><span className="size-3 rounded-full" style={{ background: t.swatch }} />{t.label}</DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={actions.restart} className="items-start">
              <RocketIcon className="mt-0.5" />
              <span className="flex flex-col">Restart Mission Control<span className="text-xs text-muted-foreground">Runs its latest code and reads every checkout again</span></span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Tip label="Refresh omp sessions, git and pull requests"><Button variant="ghost" size="icon-sm" aria-label="Refresh" onClick={actions.refresh}><RefreshCwIcon /></Button></Tip>
        <Button size="sm" className="shrink-0" onClick={() => actions.newWorktree()}><PlusIcon />New worktree<Kbd className="ml-1 bg-primary-foreground/15 text-primary-foreground">N</Kbd></Button>
        </div>
      </header>
      {project && (project.tags.length || hiddenCount) ? (
        <nav className="flex shrink-0 flex-wrap items-center gap-1.5 px-4 pb-3" aria-label="Filter by tag">
          {project.tags.length ? <TagIcon className="mr-1 size-3.5 text-muted-foreground" /> : null}
          {project.tags.map(t => {
            const on = tags.includes(t);
            return (
              <TagBadge key={t} tag={t} aria-pressed={on} title={on ? `Stop filtering by ${t}` : `Show only worktrees tagged ${t}`}
                className={cn("h-6 cursor-pointer px-2.5 hover:bg-muted", on && "border-foreground/40 bg-accent text-accent-foreground")}
                render={<button type="button" onClick={() => setChosenTags(on ? tags.filter(x => x !== t) : [...tags, t])} />} />
            );
          })}
          <span className="flex-1" />
          {hiddenCount ? (
            <Button variant="ghost" size="xs" aria-pressed={showHidden} onClick={() => setShowHidden(!showHidden)}
              title={showHidden ? "Leave hidden worktrees out again" : "Show the worktrees hidden from the board"}>
              {showHidden ? <EyeIcon /> : <EyeOffIcon />}{hiddenCount} hidden
            </Button>
          ) : null}
        </nav>
      ) : null}
      </div>
      <div className="flex h-full" onClick={closeOnEmpty}>
        {content}
        {shownKey && view.byKey.has(shownKey) ? (
          <div className="panel-slot flex shrink-0 pt-(--app-bar-h)" data-closing={openKey ? undefined : ""}
            onAnimationEnd={e => { if (!openKey && e.target === e.currentTarget) setShownKey(null); }}>
            <PanelResizer /><Panel key={shownKey} worktreeKey={shownKey} />
          </div>
        ) : null}
      </div>
      <TruncatedText />
      {cleaning ? <CleanupDialog onClose={() => setCleaning(false)} /> : null}
    </div>
  );
}

const measureAppBar = root => {
  const bar = root?.querySelector("[data-app-bar]");
  if (!bar) return;
  const update = () => root.style.setProperty("--app-bar-h", `${bar.offsetHeight}px`);
  update();
  const observer = new ResizeObserver(update);
  observer.observe(bar);
  return () => observer.disconnect();
};

// MARK: full text of truncated lines
const CLIPPED = ".truncate, [class*='line-clamp'], .text-ellipsis";
const TIP_DELAY = 350, TIP_WIDTH = 448, TIP_GAP = 6, TIP_FLIP_ABOVE = 120;
const isClipped = el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;

function TruncatedText() {
  const [tip, setTip] = useState(null);
  useEffect(() => {
    const events = new AbortController(), { signal } = events;
    let timer = 0, current = null;
    const hide = () => { clearTimeout(timer); current = null; setTip(null); };
    document.addEventListener("pointerover", e => {
      const el = e.target.closest?.(CLIPPED);
      if (el === current) return;
      hide();
      if (!el || !isClipped(el)) return;
      current = el;
      timer = setTimeout(() => setTip({ text: el.textContent, rect: el.getBoundingClientRect() }), TIP_DELAY);
    }, { signal });
    document.addEventListener("pointerdown", hide, { signal });
    document.addEventListener("scroll", hide, { signal, capture: true });
    return () => { clearTimeout(timer); events.abort(); };
  }, []);
  if (!tip) return null;
  const { rect } = tip;
  const vertical = rect.top < TIP_FLIP_ABOVE ? { top: rect.bottom + TIP_GAP } : { bottom: innerHeight - rect.top + TIP_GAP };
  return (
    <div role="tooltip" className="truncated-tip pointer-events-none fixed z-50 rounded-md border bg-popover px-2.5 py-1.5 text-xs break-words whitespace-pre-wrap text-popover-foreground shadow-md"
      style={{ maxWidth: TIP_WIDTH, left: Math.max(TIP_GAP, Math.min(rect.left, innerWidth - TIP_WIDTH - TIP_GAP)), ...vertical }}>
      {tip.text}
    </div>
  );
}

function ProjectMenu() {
  const { board, view } = useBoard();
  const [dialog, setDialog] = useState(null);
  const project = view.project, close = () => setDialog(null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="sm" className="gap-2" />}
          title={project ? `${project.repo}: new worktrees start from ${project.defaultBranch}` : undefined}>
          <FolderGitIcon />
          {project
            ? <><span className="font-semibold">{project.name}</span><span className="flex items-center gap-1 text-xs text-muted-foreground"><GitBranchIcon className="size-3" />{project.defaultBranch}</span></>
            : board ? "Project unavailable" : "Loading…"}
          <ChevronDownIcon className="text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          {project ? (
            <DropdownMenuGroup>
              <DropdownMenuLabel>Project settings</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setDialog("tags")}><TagIcon />Tag rules<DropdownMenuShortcut>{project.tagRules.length ? plural(project.tagRules.length, "rule") : "None"}</DropdownMenuShortcut></DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDialog("scripts")}><PlayIcon />Setup script<DropdownMenuShortcut>{scriptName(project.setupScript)}</DropdownMenuShortcut></DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDialog("scripts")}><Trash2Icon />Teardown script<DropdownMenuShortcut>{scriptName(project.teardownScript)}</DropdownMenuShortcut></DropdownMenuItem>
            </DropdownMenuGroup>
          ) : <DropdownMenuItem disabled>Project unavailable: run /mission in its checkout</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "tags" ? <TagRulesDialog onClose={close} /> : dialog === "scripts" ? <ScriptsDialog onClose={close} /> : null}
    </>
  );
}

function ConnectionDot() {
  const { connected } = useBoard();
  const label = connected ? "Connected" : "Disconnected";
  return (
    <Tooltip>
      <TooltipTrigger render={<span role="status" aria-label={label} className={cn("size-2 rounded-full", connected ? "bg-success shadow-[0_0_0_3px] shadow-success/20" : "bg-destructive")} />} />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

// MARK: panel width
const setPanelWidth = width => document.documentElement.style.setProperty("--panel-w", `${width}px`);
const clampWidth = width => Math.round(Math.min(Math.max(width, 280), innerWidth * (innerWidth <= 900 ? 0.6 : 0.72)));
const savedWidth = parseInt(LS.get("panelWidth"), 10);
if (savedWidth) setPanelWidth(savedWidth);

function PanelResizer() {
  const [dragging, setDragging] = useState(false);
  const commit = width => { setPanelWidth(width); LS.set("panelWidth", String(width)); };
  return (
    <div className="resizer group relative z-10 -mr-1.5 w-1.5 shrink-0 cursor-col-resize outline-none" role="separator" aria-orientation="vertical" aria-label="Resize the details panel" tabIndex={0}
      onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); }}
      onPointerMove={e => { if (dragging) setPanelWidth(clampWidth(innerWidth - e.clientX)); }}
      onPointerUp={e => { if (dragging) { setDragging(false); commit(clampWidth(innerWidth - e.clientX)); } }}
      onPointerCancel={() => setDragging(false)}
      onKeyDown={e => {
        const step = e.key === "ArrowLeft" ? 16 : e.key === "ArrowRight" ? -16 : 0;
        if (step) { e.preventDefault(); commit(clampWidth((document.querySelector(".panel")?.offsetWidth || 460) + step)); }
      }}>
      <span className={cn("absolute inset-y-0 right-0 w-0.5 bg-transparent transition-colors group-hover:bg-ring group-focus-visible:bg-ring", dragging && "bg-ring")} />
    </div>
  );
}
