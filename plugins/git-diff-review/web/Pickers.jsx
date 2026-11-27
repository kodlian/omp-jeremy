import { ChevronDown, GitCommitHorizontal } from "lucide-react";
import { Button } from "omp-web-design-system/ui/button";
import { Input } from "omp-web-design-system/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "omp-web-design-system/ui/popover";
import { Spinner } from "omp-web-design-system/ui/spinner";
import { useEffect, useState } from "react";
import { useReview, useStore } from "./context.jsx";
import { compareKey, relative } from "./model.js";
import { api } from "./review.js";

const AUTO = "__auto__";

const matches = (item, q) => `${item.text} ${item.description ?? ""}`.toLowerCase().includes(q.toLowerCase());

// Loads its items when opened, filters them as you type, and picks a typed ref when nothing matches.
function Picker({ title, placeholder, label, anchorTitle, leadingVisual, width, load, failure, onPick }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState(0);
  const review = useReview();
  const shown = items?.filter((item) => !filter.trim() || matches(item, filter.trim())) ?? [];
  const current = Math.min(active, shown.length - 1);

  async function onOpenChange(next) {
    setOpen(next);
    if (!next) return;
    setFilter("");
    setActive(0);
    setItems(null);
    try {
      setItems(await load());
    } catch (error) {
      setOpen(false);
      review.toast(`${failure}: ${error.message}`, true);
    }
  }

  function pick(id) {
    setOpen(false);
    onPick(id);
  }

  function onKeyDown(e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (shown.length) setActive((current + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (shown.length) pick(shown[current].id);
      else if (filter.trim()) pick(filter.trim());
    }
  }

  useEffect(() => {
    if (open) document.querySelector(`[data-picker-option="${current}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, current]);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger render={<Button variant="outline" size="sm" className="picker" title={anchorTitle} />}>
        {leadingVisual}
        <span className="chip-label">{label}</span>
        <ChevronDown data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent align="start" className={`picker-panel ${width}`} aria-label={title}>
        <Input
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded="true"
          aria-controls="picker-options"
          aria-activedescendant={shown.length ? `picker-option-${current}` : undefined}
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        <div className="picker-options" id="picker-options" role="listbox" aria-label={title}>
          {items == null ? (
            <div className="picker-note">
              <Spinner />
            </div>
          ) : shown.length ? (
            shown.map((item, i) => (
              <div
                key={item.id}
                id={`picker-option-${i}`}
                data-picker-option={i}
                role="option"
                aria-selected={i === current}
                className="picker-option"
                onMouseMove={() => i !== current && setActive(i)}
                onClick={() => pick(item.id)}
              >
                <span className="picker-text">{item.text}</span>
                {item.description ? <span className="picker-description">{item.description}</span> : null}
                {item.trailingVisual ? <span className="picker-trailing">{item.trailingVisual}</span> : null}
              </div>
            ))
          ) : (
            <div className="picker-note">
              <strong>No matches</strong>
              <span>{filter.trim() ? "Press Enter to use it as typed." : "Nothing to choose from."}</span>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function BasePicker() {
  const review = useReview();
  const base = useStore((s) => s.compare.base ?? s.base?.ref ?? (s.loadedKey === compareKey(s.compare) ? "choose a base" : "…"));
  const branch = useStore((s) => s.branch);
  return (
    <Picker
      title="Compare against"
      placeholder="Compare against… (any ref)"
      label={base}
      anchorTitle={`Change the comparison base: ${base}`}
      width="w-96"
      failure="Couldn't list branches"
      load={async () => [{ id: AUTO, text: "Automatic", description: "where this branch forked", }, ...(await api("/api/branches")).filter((n) => n !== branch).map((n) => ({ id: n, text: n }))]}
      onPick={(id) => review.setCompare({ kind: "branch", base: id === AUTO ? null : id })}
    />
  );
}

export function CommitPicker() {
  const review = useReview();
  const commit = useStore((s) => s.commit);
  const fresh = useStore((s) => s.loadedKey === compareKey(s.compare));
  return (
    <Picker
      title="Choose a commit"
      placeholder="Find a commit…"
      label={commit ? <><span className="mono">{commit.short}</span> {commit.subject}</> : fresh ? "No commits" : "…"}
      anchorTitle="Choose another commit"
      leadingVisual={<GitCommitHorizontal data-icon="inline-start" />}
      width="w-96"
      failure="Couldn't list commits"
      load={async () => (await api("/api/commits")).map((c) => ({ id: c.sha, text: `${c.short}  ${c.subject}`, trailingVisual: relative(c.date) }))}
      onPick={(sha) => review.setCompare({ kind: "commit", sha })}
    />
  );
}
