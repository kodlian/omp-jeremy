import { useState } from "react";
import { ActivityIcon, CheckIcon, ClockIcon, FileTextIcon, GitBranchIcon, GitMergeIcon, GitPullRequestIcon, MoonIcon, PlayIcon, TerminalIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { useBoard } from "./store.jsx";
import { agentInfo, agentLines, isBusy, needsYou, plural } from "./model.js";
import { OpenButton, pathClass } from "./Card.jsx";
import { AgentDetails, Elapsed, IconAction, TimeAgo, TodoBar } from "./parts.jsx";

const FINISHED_FOR = 86_400_000;
const atWork = a => isBusy(a) || a.state === "waiting";
const time = iso => Date.parse(iso || "") || 0;

// What the worktree finished last: its omp's turn, its omp session, or its pull request opening or merging.
function lastFinish(w) {
  const running = w.agents || [];
  const events = running.filter(a => a.state === "idle" && a.since).map(a => ({ kind: "turn", at: a.since, a }));
  if (!running.length && w.agent?.state === "asleep" && w.agent.at) events.push({ kind: "ended", at: w.agent.at });
  if (w.pr?.at && w.pr.state !== "closed") events.push({ kind: w.pr.state === "merged" ? "merged" : "pr", at: w.pr.at });
  return events.sort((x, y) => time(y.at) - time(x.at))[0] || null;
}

// Each omp that needs you, longest waiting first; each one at work; then what finished in the last day, newest first.
function queue(trees) {
  const needs = [], working = [], finished = [], now = Date.now();
  for (const w of trees) {
    const running = w.agents || [];
    for (const a of running) {
      if (needsYou(a)) needs.push({ w, a });
      else if (atWork(a)) working.push({ w, a });
    }
    if (running.some(a => needsYou(a) || atWork(a))) continue;
    const done = lastFinish(w), age = done ? Math.max(0, now - time(done.at)) : Infinity;
    if (age < FINISHED_FOR) finished.push({ ...done, w, age });
  }
  needs.sort((x, y) => time(x.a.since) - time(y.a.since));
  working.sort((x, y) => Number(x.a.state === "waiting") - Number(y.a.state === "waiting") || time(x.a.startedAt || x.a.since) - time(y.a.startedAt || y.a.since));
  finished.sort((x, y) => x.age - y.age);
  return { needs, working, finished };
}

export function Live({ trees, total, onShowBoard }) {
  const { view, actions } = useBoard();
  const { needs, working, finished } = queue(trees);
  const listed = new Set([...needs, ...working, ...finished].map(x => x.w.key)).size;
  const quiet = trees.length - listed;
  const empty = !view.project ? ["Project unavailable", "Run /mission in this project's checkout to see its omp sessions here."]
    : total && !trees.length ? ["No matching worktrees", "Nothing in this project matches the filter. Clear it to see every checkout."]
    : !listed ? ["Nothing is going on", "No omp needs you or is at work, and nothing finished in the last day. Describe a change above to start one."]
    : null;
  const onDoubleClick = e => { if (e.target === e.currentTarget || e.target.dataset.empty) actions.newWorktree(); };
  return (
    <div className="min-w-0 flex-1 overflow-y-auto px-4 pt-(--app-bar-h) pb-6" onDoubleClick={onDoubleClick}>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6" data-empty>
        {view.project ? <Composer /> : null}
        {empty ? (
          <Empty className="flex-none border border-dashed py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon"><ActivityIcon /></EmptyMedia>
              <EmptyTitle>{empty[0]}</EmptyTitle>
              <EmptyDescription>{empty[1]}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : null}
        {needs.length ? (
          <Section title="Needs you" count={needs.length}>
            <div className="cascade grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-3">
              {needs.map(({ w, a }) => <NeedsCard key={a.id} w={w} a={a} />)}
            </div>
          </Section>
        ) : null}
        {working.length ? (
          <Section title="Working" count={working.length}>
            <ul className="cascade divide-y overflow-hidden rounded-xl border bg-card" style={{ "--group": 1 }} data-flat>
              {working.map(({ w, a }) => <WorkingLine key={a.id} w={w} a={a} />)}
            </ul>
          </Section>
        ) : null}
        {finished.length ? (
          <Section title="Just finished" count={finished.length} hint="in the last day">
            <ul className="cascade divide-y overflow-hidden rounded-xl border bg-card" style={{ "--group": 2 }} data-flat>
              {finished.map(f => <FinishedLine key={f.w.key} {...f} />)}
            </ul>
          </Section>
        ) : null}
        {view.project && quiet > 0 ? (
          <p className="text-xs text-muted-foreground">
            {plural(quiet, "other worktree")} with nothing going on. <button type="button" className="font-medium text-foreground underline-offset-2 hover:underline" onClick={onShowBoard}>Board</button> lists every one.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function Section({ title, count, hint, children }) {
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <h2 className="flex items-center gap-2 text-[13px] font-medium">
        {title}<Badge variant="secondary" className="tabular-nums">{count}</Badge>
        {hint ? <span className="text-xs font-normal text-muted-foreground">{hint}</span> : null}
      </h2>
      {children}
    </section>
  );
}

function NeedsCard({ w, a }) {
  const { view, pathOf, actions, pending } = useBoard();
  const plan = a.state === "plan_ready", opening = pending.has(`open:${w.path}`);
  return (
    <article data-key={w.key} className={cn("relative flex flex-col gap-2.5 rounded-xl border border-attention/40 bg-attention/10 p-3.5 text-[13px]", pathClass(view, pathOf, w))}>
      <div className="flex min-w-0 items-center gap-2">
        <h3 className="flex min-w-0 flex-1 font-semibold"><OpenButton w={w} /></h3>
        {plan ? <Badge variant="outline" className="border-attention/40 text-attention"><FileTextIcon />Plan ready</Badge> : null}
        <span className="text-xs"><Elapsed since={a.since} /></span>
      </div>
      {a.title ? <p className="-mt-1.5 truncate text-muted-foreground">{a.title}</p> : null}
      <AgentDetails lines={agentLines(a)} />
      <div className="relative z-10 mt-auto flex pt-0.5">
        <Button size="sm" disabled={opening} onClick={() => actions.openTerminal(w, a)}>
          {opening ? <Spinner /> : <TerminalIcon />}{plan ? "Review the plan" : "Answer"}
        </Button>
      </div>
    </article>
  );
}

const LINE = "relative px-3 py-2 text-[13px] ring-inset hover:bg-muted/40";
const NAME = "flex w-1/3 max-w-72 min-w-0 shrink-0 font-medium";

function WorkingLine({ w, a }) {
  const { view, pathOf, actions, pending } = useBoard();
  const info = agentInfo(a, view), waiting = a.state === "waiting";
  const detail = waiting ? null : agentLines(a)[0]?.text || a.title;
  return (
    <li data-key={w.key} className={cn(LINE, "flex min-w-0 items-center gap-3", pathClass(view, pathOf, w))}>
      {waiting ? <ClockIcon className="size-3.5 shrink-0 text-muted-foreground" /> : <Spinner className="size-3.5 shrink-0 text-info" />}
      <span className={NAME}><OpenButton w={w} /></span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground"><span className={waiting ? "text-foreground" : "text-info"}>{info.text}</span>{detail ? <> · {detail}</> : null}</span>
      <div className="hidden w-28 shrink-0 sm:block"><TodoBar todo={a.todo} /></div>
      <span className="w-14 shrink-0 text-right text-xs"><Elapsed since={info.since} /></span>
      <span className="relative z-10 flex shrink-0">
        <IconAction icon={TerminalIcon} label="Bring this omp's terminal forward" loading={pending.has(`open:${w.path}`)} onClick={() => actions.openTerminal(w, a)} />
      </span>
    </li>
  );
}

const FINISHED = {
  turn: [CheckIcon, "text-success", "Finished"],
  ended: [MoonIcon, "text-muted-foreground", "Session ended"],
  pr: [GitPullRequestIcon, "text-success", "Opened"],
  merged: [GitMergeIcon, "text-done", "Merged"],
};

// Fades with age over the last day; hovering brings it back.
function FinishedLine({ w, a, kind, at, age }) {
  const { view, pathOf, actions, pending } = useBoard();
  const [Icon, tone, verb] = FINISHED[kind];
  const pr = kind === "pr" || kind === "merged";
  const detail = pr ? `#${w.pr.number} ${w.pr.title}` : a?.title || w.agent?.title;
  const action = pr ? <IconAction icon={GitPullRequestIcon} label={`PR #${w.pr.number}`} href={w.pr.url} />
    : kind === "ended" ? (w.actions?.resume ? <IconAction icon={PlayIcon} label="Resume" loading={pending.has(`resume:${w.path}`)} onClick={() => actions.resume(w)} /> : null)
    : <IconAction icon={TerminalIcon} label="Bring this omp's terminal forward" loading={pending.has(`open:${w.path}`)} onClick={() => actions.openTerminal(w, a)} />;
  return (
    <li data-key={w.key} className={cn(LINE, pathClass(view, pathOf, w))}>
      <div className="flex min-w-0 items-center gap-3 opacity-(--fade) transition-opacity hover:opacity-100" style={{ "--fade": 1 - 0.55 * Math.min(1, age / FINISHED_FOR) }}>
        <Icon className={cn("size-3.5 shrink-0", tone)} />
        <span className={NAME}><OpenButton w={w} /></span>
        <span className="min-w-0 flex-1 truncate text-muted-foreground"><span className="text-foreground">{verb}</span>{detail ? <> · {detail}</> : null}</span>
        <span className="w-14 shrink-0 text-right text-xs text-muted-foreground tabular-nums"><TimeAgo at={at} /></span>
        <span className="relative z-10 flex size-6 shrink-0">{action}</span>
      </div>
    </li>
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
