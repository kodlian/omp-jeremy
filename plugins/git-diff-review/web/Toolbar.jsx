import { ChevronDown, ChevronUp, Columns2, Diff, GitBranch, GitCommitHorizontal, OctagonAlert, PanelRight, RefreshCw, Rows2, Search, TriangleAlert, X } from "lucide-react";
import { Button } from "omp-web-design-system/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "omp-web-design-system/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "omp-web-design-system/ui/toggle-group";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useReview, useStore } from "./context.jsx";
import { compareKey, reviewFiles } from "./model.js";
import { ReviewActions, ViewMenu } from "./Menus.jsx";
import { BasePicker, CommitPicker } from "./Pickers.jsx";
import { GHOST, SEGMENT } from "./ui.js";

const MODES = [
  { kind: "uncommitted", label: "Working tree", icon: Diff },
  { kind: "branch", label: "Branch comparison", icon: GitBranch },
  { kind: "commit", label: "Single commit", icon: GitCommitHorizontal },
];

export function ConnectionBanner() {
  const connected = useStore((s) => s.connected);
  const stale = useStore((s) => s.stale);
  if (connected && !stale) return null;
  return (
    <div className="banner" role="alert" data-variant={connected ? "warning" : "critical"}>
      {connected ? <TriangleAlert size={16} /> : <OctagonAlert size={16} />}
      <strong className="sr-only">{connected ? "Older review plugin" : "Disconnected"}</strong>
      <span>{connected ? "This omp session is running an older review plugin. Restart omp, then run /review to load the current version." : "Disconnected from omp. Comments can't be sent; run /review again if the session ended."}</span>
    </div>
  );
}

export function CompareBar() {
  const review = useReview();
  const kind = useStore((s) => s.compare.kind);
  const root = useStore((s) => s.root);
  const session = useStore((s) => s.session);
  return (
    <header className="review-context" title={session ? `${root}\nSession: ${session}` : (root ?? undefined)}>
      <ToggleGroup
        className="comparison-mode"
        aria-label="Comparison mode"
        variant="outline"
        size="default"
        spacing={0}
        value={[kind]}
        onValueChange={(value) => {
          const next = value[0];
          if (next && next !== kind) review.setCompare(next === "branch" ? { kind: next, base: null } : next === "commit" ? { kind: next, sha: null } : { kind: next });
        }}
      >
        {MODES.map((m) => (
          <ToggleGroupItem key={m.kind} value={m.kind} aria-label={m.label} title={m.label} className={SEGMENT}>
            <m.icon />
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <CompareContext />
    </header>
  );
}

function CompareContext() {
  const review = useReview();
  const kind = useStore((s) => s.compare.kind);
  const branch = useStore((s) => s.branch);
  const fresh = useStore((s) => s.loadedKey === compareKey(s.compare));
  const name = (
    <span className="ctx-branch">
      <GitBranch size={16} />
      <span>{branch ?? (fresh ? "detached HEAD" : "")}</span>
    </span>
  );
  return (
    <div className="compare-context">
      {kind === "commit" ? (
        <CommitPicker />
      ) : (
        <>
          {name}
          {kind === "branch" ? (
            <>
              <span className="muted">→</span>
              <BasePicker />
            </>
          ) : (
            <span className="muted">→ HEAD</span>
          )}
        </>
      )}
      <span className="spacer" />
      <Button variant="ghost" size="icon" className={GHOST} aria-label="Refresh (r)" onClick={() => review.refresh()}>
        <RefreshCw />
      </Button>
    </div>
  );
}

function Totals() {
  const files = useStore((s) => s.files);
  const hideUnchanged = useStore((s) => s.hideUnchanged);
  const compare = useStore((s) => s.compare);
  const viewed = useStore((s) => s.viewed);
  const shown = useMemo(() => reviewFiles(files, hideUnchanged), [files, hideUnchanged]);
  if (!shown.length) return <span className="totals stats" />;
  const adds = shown.reduce((n, f) => n + (f.additions ?? 0), 0);
  const dels = shown.reduce((n, f) => n + (f.deletions ?? 0), 0);
  const key = compareKey(compare);
  const done = shown.filter((f) => viewed[`${key}|${f.path}`]).length;
  return (
    <span className="totals stats" title={`${done} of ${shown.length} files viewed, ${adds} lines added, ${dels} removed`}>
      <span className="muted">
        {done}/{shown.length} viewed
      </span>
      {adds ? <span className="add"> +{adds}</span> : null}
      {dels ? <span className="remove"> −{dels}</span> : null}
    </span>
  );
}

export function Toolbar() {
  const review = useReview();
  const layout = useStore((s) => s.layout);
  const sidebarHidden = useStore((s) => s.sidebarHidden);
  const findOpen = useStore((s) => s.find.open);
  const diff = () => review.diff;
  return (
    <header className="toolbar">
      <Totals />
      <ReviewActions />
      <span className="spacer" />
      {findOpen ? (
        <FindBar />
      ) : (
        <Button variant="ghost" size="icon" className={GHOST} aria-label="Find in diff (⌘F)" onClick={() => diff()?.openFind()}>
          <Search />
        </Button>
      )}
      <Button variant="ghost" size="icon" className={GHOST} aria-label="Previous change ([)" onClick={() => diff()?.jumpChange(-1)}>
        <ChevronUp />
      </Button>
      <Button variant="ghost" size="icon" className={GHOST} aria-label="Next change (])" onClick={() => diff()?.jumpChange(1)}>
        <ChevronDown />
      </Button>
      <span className="toolbar-divider" />
      <Button variant="ghost" size="icon" className={GHOST} aria-label={layout === "split" ? "Unified view" : "Side by side"} onClick={() => diff()?.setLayout(layout === "split" ? "unified" : "split")}>
        {layout === "split" ? <Rows2 /> : <Columns2 />}
      </Button>
      <ViewMenu />
      <Button
        variant="ghost"
        size="icon"
        className={GHOST}
        aria-label="Toggle file list (b or ⌘\)"
        aria-controls="file-sidebar"
        aria-expanded={!sidebarHidden}
        onClick={() => review.toggleSidebar()}
      >
        <PanelRight />
      </Button>
    </header>
  );
}

function FindBar() {
  const review = useReview();
  const { query, total, current, focus } = useStore((s) => s.find);
  const input = useRef(null);

  useLayoutEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, [focus]);

  const diff = review.diff;
  const noResults = query && total === 0;
  return (
    <div className={noResults ? "findbar no-results" : "findbar"}>
      <InputGroup className="find-input">
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          ref={input}
          placeholder="Find in diff"
          aria-label="Find in diff"
          spellCheck={false}
          autoComplete="off"
          value={query}
          onChange={(e) => diff.setFindQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              diff.stepFind(e.shiftKey ? -1 : 1);
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              diff.closeFind();
            }
          }}
        />
      </InputGroup>
      <span className="find-count">{!query ? "" : total ? `${current + 1}/${total}` : "No results"}</span>
      <Button variant="ghost" size="icon" className={GHOST} aria-label="Previous match (⇧↩)" onClick={() => diff.stepFind(-1)}>
        <ChevronUp />
      </Button>
      <Button variant="ghost" size="icon-sm" className={GHOST} aria-label="Next match (↩)" onClick={() => diff.stepFind(1)}>
        <ChevronDown />
      </Button>
      <Button variant="ghost" size="icon-sm" className={GHOST} aria-label="Close (Esc)" onClick={() => diff.closeFind()}>
        <X />
      </Button>
    </div>
  );
}
