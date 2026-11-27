import { MessageSquare, Pencil, Send, Trash2 } from "lucide-react";
import { Badge } from "omp-web-design-system/ui/badge";
import { Button } from "omp-web-design-system/ui/button";
import { Textarea } from "omp-web-design-system/ui/textarea";
import { memo, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useReview, useStore } from "./context.jsx";
import { GHOST, PRIMARY } from "./ui.js";
import { formatPin } from "../src/shared/reference.js";

// Threads and the composer render into the slots the diff body lays out between rows.
export function DiffSlots() {
  const slots = useStore((s) => s.slots);
  return slots.map(({ key, el, pinId, outdated }) => createPortal(key === "composer" ? <Composer /> : <Thread pinId={pinId} outdated={outdated} />, el, key));
}

const Thread = memo(function Thread({ pinId, outdated }) {
  const review = useReview();
  const pin = useStore((s) => s.pins.find((p) => p.id === pinId));
  if (!pin) return null;
  return (
    <>
      <div className="thread-head">
        <MessageSquare size={12} />
        <span className="thread-ref">{formatPin(pin)}</span>
        {outdated ? <Badge variant="secondary">outdated</Badge> : null}
        <span className="spacer" />
        <Button variant="ghost" size="icon-xs" className={GHOST} aria-label="Edit comment" onClick={() => review.diff.openComposer({ editing: pinId })}>
          <Pencil />
        </Button>
        <Button variant="ghost" size="icon-xs" className={GHOST} aria-label="Delete comment" onClick={() => review.setPins(review.state.pins.filter((p) => p.id !== pinId))}>
          <Trash2 />
        </Button>
      </div>
      <div className="thread-body">{pin.note || <span className="muted">No comment, reference only</span>}</div>
    </>
  );
});

function Composer() {
  const review = useReview();
  const composer = useStore((s) => s.composer);
  const area = useRef(null);
  const focus = composer?.focus;

  useLayoutEffect(() => {
    const el = area.current;
    if (!focus || !el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    el.closest(".composer")?.scrollIntoView({ block: "nearest" });
    review.set((s) => (s.composer ? { composer: { ...s.composer, focus: false } } : {}));
  }, [focus, review]);

  if (!composer) return null;
  const diff = review.diff;

  function onKeyDown(e) {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      diff.discardDraft();
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (e.altKey) diff.sendDraftNow();
      else diff.sendReview();
    }
  }

  return (
    <>
      <div className="thread-head">
        <MessageSquare size={12} />
        <span className="thread-ref">{composer.reference}</span>
      </div>
      <div className="composer-field">
        <Textarea
          ref={area}
          rows={3}
          className="field-sizing-fixed resize-y"
          aria-label="Comment"
          placeholder="Leave a comment for the agent"
          value={composer.note}
          onChange={(e) => review.set((s) => ({ composer: { ...s.composer, note: e.target.value } }))}
          onKeyDown={onKeyDown}
        />
      </div>
      <div className="composer-actions">
        <span className="hint">⌘↩ send review, ⌘⌥↩ send this now</span>
        <span className="spacer" />
        <Button variant="outline" size="sm" onClick={() => diff.closeComposer()}>
          Cancel
        </Button>
        <Button size="sm" className={PRIMARY} onClick={() => diff.sendReview()}>
          <Send data-icon="inline-start" />
          Send review
        </Button>
      </div>
    </>
  );
}
