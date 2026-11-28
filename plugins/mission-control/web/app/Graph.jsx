import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDownIcon, ChevronRightIcon, CircleHelpIcon, FolderIcon, MaximizeIcon, XIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { useBoard } from "./store.jsx";
import { isBusy, needsYou, upstreamOf, worktreeName } from "./model.js";
import { NODE_H, NODE_W, PORT_X, SPAWN_MIN, edge, fitCamera, folderBoxes, halfDash, layout, placeMissing, spread } from "./graph.js";
import { Tip, isFolderCollapsed } from "./parts.jsx";
import { WorktreeNode } from "./Card.jsx";

const edgeKey = l => l.from + "\n" + l.to;
const FOLDER = "folder:";
const folderKey = folder => FOLDER + folder;
const isFolderKey = key => key.startsWith(FOLDER);
const STAGGER_MAX = 15;
const zoomAt = (c, sx, sy, factor) => {
  const zoom = Math.min(2, Math.max(0.15, c.zoom * factor));
  return { zoom, x: sx - (sx - c.x) * zoom / c.zoom, y: sy - (sy - c.y) * zoom / c.zoom };
};

// The dependency canvas; node places persist in the project.
export function Graph({ trees: matching, filtered }) {
  const { view, openKey, setOpenKey, actions } = useBoard();
  const [hideDone, setHideDone] = useState(false);
  const trees = hideDone ? matching.filter(w => w.column !== "done") : matching;
  const [local, setLocal] = useState(() => new Map());
  const [heights, setHeights] = useState(() => new Map());
  const [camera, setCamera] = useState({ x: 40, y: 60, zoom: 1 });
  const [selected, setSelected] = useState(null);
  const [ghost, setGhost] = useState(null);
  const [preview, setPreview] = useState(null);
  const root = useRef(null), gesture = useRef(null), first = useRef(true), nodes = useRef(new Map());
  const [observer] = useState(() => new ResizeObserver(entries => setHeights(h => {
    let next = null;
    for (const e of entries) {
      const key = e.target.dataset.key, height = e.target.offsetHeight;
      if (h.get(key) !== height) (next ??= new Map(h)).set(key, height);
    }
    return next || h;
  })));
  useEffect(() => () => observer.disconnect(), [observer]);
  const register = useCallback((key, el) => {
    nodes.current.set(key, el);
    observer.observe(el);
    return () => { observer.unobserve(el); if (nodes.current.get(key) === el) nodes.current.delete(key); };
  }, [observer]);

  const positions = view.project?.positions;
  const folded = w => !w.main && isFolderCollapsed(view.project, w.folder);
  const foldedGroups = new Map();
  for (const w of trees) if (folded(w)) foldedGroups.set(w.folder, [...(foldedGroups.get(w.folder) || []), w]);
  const shown = trees.filter(w => !folded(w));
  const placeOfTree = key => local.get(key) || positions?.[key] || null;
  // A collapsed folder sits where its members' top-left corner is.
  const placeOf = key => {
    if (!isFolderKey(key)) return placeOfTree(key);
    const ps = (foldedGroups.get(key.slice(FOLDER.length)) || []).map(w => placeOfTree(w.key)).filter(Boolean);
    return ps.length ? { x: Math.min(...ps.map(p => p.x)), y: Math.min(...ps.map(p => p.y)) } : null;
  };
  const heightOf = key => heights.get(key) || NODE_H;
  const measured = key => nodes.current.get(key)?.offsetHeight || NODE_H;
  // Shows `places` at once and saves them; the server's copy replaces them once saved.
  const save = async (places, reset = false) => {
    const entries = Object.entries(places);
    if (!entries.length) return;
    setLocal(m => { const n = new Map(m); for (const [k, p] of entries) n.set(k, p); return n; });
    if (await actions.savePositions(places, reset)) setLocal(m => {
      const n = new Map(m);
      for (const [k, p] of entries) if (n.get(k) === p) n.delete(k);
      return n;
    });
  };
  const fit = (readable, at = placeOf) => {
    const el = root.current, top = el ? parseFloat(getComputedStyle(el).getPropertyValue("--app-bar-h")) || 0 : 0;
    const next = el && fitCamera(trees.map(w => w.key), at, measured, el.clientWidth, el.clientHeight - top, readable);
    if (next) setCamera({ ...next, y: next.y + top });
  };
  const zoomBy = factor => { const el = root.current; setCamera(c => zoomAt(c, el.clientWidth / 2, el.clientHeight / 2, factor)); };

  useLayoutEffect(() => {
    const placed = placeMissing(trees, placeOf, measured);
    save(placed);
    if (!first.current || !trees.length) return;
    first.current = false;
    const at = key => placed[key] || placeOf(key);
    const moved = spread(trees.map(w => w.key), at, measured);
    save(moved);
    fit(true, key => moved[key] || at(key));
  });

  useEffect(() => {
    const el = root.current;
    const onWheel = e => {
      if (e.target.closest("[data-graph-ui]")) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setCamera(c => zoomAt(c, e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const nodeKeyOf = key => { const w = view.byKey.get(key); return w && folded(w) ? folderKey(w.folder) : key; };
  const visible = new Set([...shown.map(w => w.key), ...[...foldedGroups.keys()].map(folderKey)]);
  const links = [...new Map(view.links.map(l => ({ from: nodeKeyOf(l.from), to: nodeKeyOf(l.to), origin: l }))
    .filter(l => l.from !== l.to && visible.has(l.from) && visible.has(l.to) && placeOf(l.from) && placeOf(l.to))
    .map(l => [edgeKey(l), l])).values()];
  const selectedLink = links.find(l => edgeKey(l) === selected);
  const remove = l => { setSelected(null); actions.setLink(l.from, l.to, false); };

  useEffect(() => {
    if (!selectedLink) return;
    const onKey = e => {
      if (e.defaultPrevented || e.target.closest?.("input, textarea, [contenteditable], [role=dialog]")) return;
      if (e.key === "Delete" || e.key === "Backspace") remove(selectedLink);
      else if (e.key === "Escape") setSelected(null);
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  });

  // MARK: geometry
  const point = e => {
    const r = root.current.getBoundingClientRect();
    return { x: (e.clientX - r.left - camera.x) / camera.zoom, y: (e.clientY - r.top - camera.y) / camera.zoom };
  };
  const portAt = (key, side) => {
    const p = placeOf(key);
    return { x: side === "out" ? p.x + NODE_W - PORT_X : p.x + PORT_X, y: p.y + heightOf(key) / 2 };
  };
  const nodeElementAt = (e, except) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest(".graph-node");
    return el && el.dataset.key !== except ? el : null;
  };
  const nodeAt = e => nodeElementAt(e)?.dataset.key;
  const createAt = (p, from) => {
    const at = { x: Math.round(p.x - PORT_X), y: Math.round(p.y - NODE_H / 2) };
    const opened = actions.newWorktree({ after: from, onCreated: key => save({ [key]: at }), onClosed: () => setGhost(null) });
    if (opened) setGhost({ at, text: from ? `New worktree after ${worktreeName(view.byKey.get(from))}` : "New worktree" });
  };

  // MARK: gestures
  // Base UI's popups reach here through their portal; only the canvas's own events start a gesture.
  const onPointerDown = e => {
    if (e.button !== 0 || !root.current.contains(e.target) || e.target.closest("[data-graph-ui], .graph-edge")) return;
    const port = e.target.closest("[data-port]"), node = e.target.closest(".graph-node");
    if (!port && e.target.closest(":is(a, button, input, [role=button]):not(.card-open)")) return;
    const p = point(e);
    if (port) gesture.current = { kind: "connect", key: node.dataset.key, side: port.dataset.port, start: p };
    else if (node && isFolderKey(node.dataset.key)) {
      const members = foldedGroups.get(node.dataset.key.slice(FOLDER.length)).map(w => ({ key: w.key, from: placeOfTree(w.key) })).filter(m => m.from);
      gesture.current = { kind: "folder", key: node.dataset.key, el: node, start: p, members, moved: false };
      node.dataset.dragging = "";
    } else if (node) {
      gesture.current = { kind: "node", key: node.dataset.key, el: node, start: p, from: placeOf(node.dataset.key), moved: false };
      node.dataset.dragging = "";
    } else gesture.current = { kind: "pan", sx: e.clientX, sy: e.clientY, camera, moved: false };
    root.current.setPointerCapture(e.pointerId);
    if (port || node) e.preventDefault();
  };
  const onPointerMove = e => {
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "pan") {
      const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
      g.moved ||= Math.hypot(dx, dy) > 3;
      setCamera({ ...g.camera, x: g.camera.x + dx, y: g.camera.y + dy });
    } else if (g.kind === "folder") {
      const p = point(e);
      g.moved ||= Math.hypot(p.x - g.start.x, p.y - g.start.y) * camera.zoom > 3;
      if (!g.moved) return;
      g.to = Object.fromEntries(g.members.map(m => [m.key, { x: Math.round(m.from.x + p.x - g.start.x), y: Math.round(m.from.y + p.y - g.start.y) }]));
      setLocal(m => { const n = new Map(m); for (const [k, at] of Object.entries(g.to)) n.set(k, at); return n; });
    } else if (g.kind === "node") {
      const p = point(e);
      g.moved ||= Math.hypot(p.x - g.start.x, p.y - g.start.y) * camera.zoom > 3;
      if (!g.moved) return;
      g.to = { x: Math.round(g.from.x + p.x - g.start.x), y: Math.round(g.from.y + p.y - g.start.y) };
      setLocal(m => new Map(m).set(g.key, g.to));
    } else {
      const p = point(e), a = portAt(g.key, g.side), hit = nodeElementAt(e, g.key), target = hit && !("folder" in hit.dataset) ? hit : null;
      if (g.over !== target) {
        delete g.over?.dataset.drop;
        if (target) target.dataset.drop = "";
        g.over = target;
      }
      setPreview(g.side === "out" ? edge(a, p) : edge(p, a));
      const far = g.side === "out" && !nodeAt(e) && Math.hypot(p.x - g.start.x, p.y - g.start.y) > SPAWN_MIN;
      setGhost(far ? { at: { x: p.x - PORT_X, y: p.y - NODE_H / 2 }, text: `New worktree after ${worktreeName(view.byKey.get(g.key))}` } : null);
    }
  };
  const finish = (e, cancelled) => {
    const g = gesture.current;
    if (!g) return;
    gesture.current = null;
    setPreview(null);
    setGhost(null);
    if (root.current.hasPointerCapture(e.pointerId)) root.current.releasePointerCapture(e.pointerId);
    delete g.el?.dataset.dragging;
    delete g.over?.dataset.drop;
    if (cancelled) return;
    if (g.kind === "node" && g.moved) save({ [g.key]: g.to });
    if (g.kind === "folder") g.moved ? save(g.to) : actions.setFolderCollapsed(g.key.slice(FOLDER.length), false);
    else if (g.kind === "node" && !g.moved) setOpenKey(g.key);
    else if (g.kind === "pan" && !g.moved) { setSelected(null); setOpenKey(null); }
    else if (g.kind === "connect") {
      const target = nodeAt(e), p = point(e);
      if (target && isFolderKey(target)) return;
      if (target && target !== g.key) g.side === "out" ? actions.setLink(g.key, target, true) : actions.setLink(target, g.key, true);
      else if (!target && g.side === "out" && Math.hypot(p.x - g.start.x, p.y - g.start.y) > SPAWN_MIN) createAt(p, g.key);
    }
  };
  const onDoubleClick = e => {
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (!root.current.contains(hit) || hit.closest(".graph-node, [data-graph-ui], .graph-edge")) return;
    const p = point(e);
    createAt({ x: p.x - NODE_W / 2 + PORT_X, y: p.y });
  };

  // MARK: rendering
  const connected = side => new Set(view.links.map(l => nodeKeyOf(side === "in" ? l.to : l.from)));
  const hasIn = connected("in"), hasOut = connected("out");
  const upstream = upstreamOf(openKey, view.links);
  const edgePath = l => !openKey ? undefined : !upstream.has(l.to) ? "unrelated" : view.byKey.get(l.from)?.column === "done" ? "ready" : "blocked";
  const mid = selectedLink ? (() => { const a = portAt(selectedLink.from, "out"), b = portAt(selectedLink.to, "in"); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; })() : null;
  const boxes = folderBoxes(shown, placeOf, heightOf), boxed = new Set(boxes.flatMap(b => b.members));
  return (
    <div className="graph relative min-w-0 flex-1 touch-none overflow-hidden" ref={root} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
      onPointerUp={e => finish(e, false)} onPointerCancel={e => finish(e, true)} onDoubleClick={onDoubleClick}>
      <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})` }}>
        {boxes.map(b => (
          <div key={b.folder} className="pointer-events-none absolute top-0 left-0 rounded-xl border bg-foreground/[0.025]" style={{ transform: `translate(${b.x}px, ${b.y}px)`, width: b.width, height: b.height }}>
            <button type="button" data-graph-ui className="pointer-events-auto flex h-7 max-w-full items-center gap-1 truncate rounded-md px-2 pt-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              title={`Collapse ${b.folder}`} aria-expanded="true" onClick={() => actions.setFolderCollapsed(b.folder, true)}>
              <ChevronDownIcon className="size-3.5 shrink-0" />{b.folder}
            </button>
          </div>
        ))}
        <svg className="absolute size-px overflow-visible" aria-hidden={links.length ? undefined : true}>
          {links.map(l => {
            const from = view.byKey.get(l.origin.from), key = edgeKey(l), d = edge(portAt(l.from, "out"), portAt(l.to, "in"));
            const started = from.column === "pr", grouped = l.from !== l.origin.from || l.to !== l.origin.to;
            return (
              <g key={key} className="graph-edge" data-complete={from.column === "done" || undefined} data-active={(from.agents || []).some(isBusy) || undefined}
                data-selected={key === selected || undefined} data-path={edgePath(l.origin)}>
                <path className="edge-line" d={d} ref={el => { if (el) el.style.strokeDasharray = started ? halfDash(el.getTotalLength()) : ""; }} />
                {grouped ? null : <path className="edge-hit" d={d} role="button" tabIndex={0} aria-label={`${worktreeName(view.byKey.get(l.to))} depends on ${worktreeName(from)}`}
                  onClick={() => setSelected(key)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(key); } }} />}
              </g>
            );
          })}
          {preview ? <path className="graph-preview" d={preview} /> : null}
        </svg>
        {shown.map((w, index) => {
          const p = placeOf(w.key);
          return <GraphNode key={w.key} w={w} order={Math.min(index, STAGGER_MAX)} x={p?.x ?? 0} y={p?.y ?? 0} placed={!!p} boxed={boxed.has(w.key)} hasIn={hasIn.has(w.key)} hasOut={hasOut.has(w.key)} register={register} />;
        })}
        {[...foldedGroups].map(([folder, members]) => {
          const key = folderKey(folder), p = placeOf(key);
          return p ? <FolderNode key={key} nodeKey={key} folder={folder} members={members} x={p.x} y={p.y} hasIn={hasIn.has(key)} hasOut={hasOut.has(key)} register={register} /> : null;
        })}
        {ghost ? (
          <div className="pointer-events-none absolute top-0 left-0 flex items-center justify-center rounded-lg border-2 border-dashed border-info bg-info/10 p-2 text-center font-medium text-info"
            style={{ transform: `translate(${ghost.at.x}px, ${ghost.at.y}px)`, width: NODE_W, height: NODE_H }}>{ghost.text}</div>
        ) : null}
        {mid ? (
          <div className="absolute top-0 left-0 z-10" data-graph-ui style={{ transform: `translate(${mid.x}px, ${mid.y}px) translate(-50%, -50%) scale(${1 / camera.zoom})` }}>
            <Tip label="Remove the dependency (Delete)"><Button variant="outline" size="icon-sm" className="rounded-full shadow-sm" aria-label="Remove the dependency" onClick={() => remove(selectedLink)}><XIcon /></Button></Tip>
          </div>
        ) : null}
      </div>
      <div data-graph-ui className="absolute top-[calc(var(--app-bar-h)+0.75rem)] left-4 z-20 flex items-center gap-2 rounded-lg border bg-popover p-1 pr-2 text-popover-foreground shadow-sm">
        <Button variant="ghost" size="sm" onClick={() => { const places = layout(trees, measured); save(places, true); fit(true, key => places[key]); }}>Auto-layout</Button>
        <Separator orientation="vertical" className="h-4" />
        <Label className="gap-2 px-1 font-normal"><Checkbox checked={hideDone} onCheckedChange={setHideDone} />Hide done</Label>
        <Popover>
          <PopoverTrigger render={<Button variant="ghost" size="icon-xs" aria-label="How the graph works" />}><CircleHelpIcon /></PopoverTrigger>
          <PopoverContent align="start" className="w-80 text-sm text-pretty">
            Drag the background to pan and scroll to zoom. Drag a worktree to move it, or a handle onto another worktree to connect them. Drag a right handle onto empty space, or double-click it, for a new worktree.
          </PopoverContent>
        </Popover>
      </div>
      <ButtonGroup data-graph-ui className="absolute right-4 bottom-4 z-20 shadow-sm">
        <Tip label="Zoom out"><Button variant="outline" size="icon-sm" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.25)}><ZoomOutIcon /></Button></Tip>
        <Tip label="Zoom in"><Button variant="outline" size="icon-sm" aria-label="Zoom in" onClick={() => zoomBy(1.25)}><ZoomInIcon /></Button></Tip>
        <Tip label="Fit all"><Button variant="outline" size="icon-sm" aria-label="Fit all" onClick={() => fit(false)}><MaximizeIcon /></Button></Tip>
      </ButtonGroup>
      {trees.length ? null : <p className="pointer-events-none absolute top-1/2 left-1/2 max-w-sm -translate-1/2 text-center text-muted-foreground">{filtered ? "No matching worktrees. Change the filter to see them." : "No checkouts in this project."}</p>}
    </div>
  );
}

const nodeState = w => (w.agents || []).some(needsYou) ? "needs" : (w.agents || []).some(isBusy) ? "running" : w.column === "done" ? "done" : undefined;

const GraphNode = memo(function GraphNode({ w, order, x, y, placed, boxed, hasIn, hasOut, register }) {
  const ref = useCallback(el => el ? register(w.key, el) : undefined, [register, w.key]);
  return (
    <div className="graph-node absolute top-0 left-0 select-none" data-key={w.key} data-state={nodeState(w)} ref={ref}
      style={{ "--order": order, transform: `translate(${x}px, ${y}px)`, width: NODE_W, visibility: placed ? undefined : "hidden" }}>
      <WorktreeNode w={w} folder={!boxed} />
      <span className="graph-port" data-port="in" data-connected={hasIn || undefined} aria-hidden="true" title="Drag onto a checkout this one depends on" />
      <span className="graph-port" data-port="out" data-connected={hasOut || undefined} aria-hidden="true" title="Drag onto a checkout that depends on this one, or onto empty space for a new worktree after it" />
    </div>
  );
});

function FolderNode({ nodeKey, folder, members, x, y, hasIn, hasOut, register }) {
  const ref = useCallback(el => el ? register(nodeKey, el) : undefined, [register, nodeKey]);
  const needs = members.filter(w => (w.agents || []).some(needsYou)).length, running = members.filter(w => (w.agents || []).some(isBusy)).length;
  return (
    <div className="graph-node absolute top-0 left-0 select-none" data-key={nodeKey} data-folder data-state={needs ? "needs" : running ? "running" : undefined} ref={ref}
      style={{ transform: `translate(${x}px, ${y}px)`, width: NODE_W }} title={`${folder}: click to expand, drag to move`}>
      <div className="flex flex-col gap-1 rounded-lg border bg-card/80 px-3 py-2.5 shadow-sm">
        <span className="flex items-center gap-2 text-[13px] font-medium"><ChevronRightIcon className="size-3.5 text-muted-foreground" /><FolderIcon className="size-3.5 text-muted-foreground" />{folder}</span>
        <span className="pl-5.5 text-xs text-muted-foreground">
          {members.length} worktree{members.length === 1 ? "" : "s"}{needs ? <span className="text-attention"> · {needs} need you</span> : null}{running ? ` · ${running} working` : null}
        </span>
      </div>
      {hasIn ? <span className="graph-port pointer-events-none" data-port="in" data-connected aria-hidden="true" /> : null}
      {hasOut ? <span className="graph-port pointer-events-none" data-port="out" data-connected aria-hidden="true" /> : null}
    </div>
  );
}
