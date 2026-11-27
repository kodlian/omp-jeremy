import { ArrowRight, Copy, MessageSquare } from "lucide-react";
import { Button } from "omp-web-design-system/ui/button";
import { Spinner } from "omp-web-design-system/ui/spinner";
import { useEffect, useLayoutEffect, useRef } from "react";
import { DiffSlots } from "./Cards.jsx";
import { useReview, useStore } from "./context.jsx";
import { createDiff } from "./diff.js";
import { filteredFiles, noMatch } from "./model.js";
import { GHOST, PRIMARY } from "./ui.js";

export function DiffView() {
  const review = useReview();
  const wrap = useStore((s) => s.wrap);
  const scroller = useRef(null);
  const files = useRef(null);
  const selToolbar = useRef(null);

  useLayoutEffect(() => {
    const diff = createDiff(review, { scroller: scroller.current, files: files.current, selToolbar: selToolbar.current });
    review.diff = diff;
    return () => {
      review.diff = null;
      diff.dispose();
    };
  }, [review]);

  useEffect(() => {
    review.diff?.updateSelectionUi();
  }, [review, wrap]);

  return (
    <div className={wrap ? "scroller wrap" : "scroller"} tabIndex={-1} ref={scroller}>
      <DiffEmpty />
      <div className="files" ref={files} />
      <SelectionToolbar ref={selToolbar} />
      <DiffSlots />
    </div>
  );
}

function SelectionToolbar({ ref }) {
  const review = useReview();
  return (
    <div className="sel-toolbar" hidden ref={ref}>
      <Button variant="ghost" size="sm" className={GHOST} title="Comment (c)" onClick={() => review.diff.openComposer()}>
        <MessageSquare data-icon="inline-start" />
        Comment
      </Button>
      <Button variant="ghost" size="sm" className={GHOST} title="Insert the reference into the omp prompt" onClick={() => review.diff.pasteSelection()}>
        <ArrowRight data-icon="inline-start" />
        Add to prompt
      </Button>
      <Button variant="ghost" size="icon-sm" className={GHOST} aria-label="Copy reference (⌘C)" title="Copy reference (⌘C)" onClick={() => review.diff.copySelection()}>
        <Copy />
      </Button>
    </div>
  );
}

function DiffEmpty() {
  const review = useReview();
  const error = useStore((s) => s.error);
  const loading = useStore((s) => s.loading);
  const notRepo = useStore((s) => s.notRepo);
  const files = useStore((s) => s.files);
  const filter = useStore((s) => s.filter);
  const visible = useStore((s) => (s.error ? 0 : filteredFiles(s).length));
  if (visible) return null;

  let body;
  if (error) {
    body = (
      <>
        <strong>Couldn’t load the diff</strong>
        <pre>{error}</pre>
      </>
    );
  } else if (loading) {
    body = (
      <>
        <Spinner />
        <span>Loading…</span>
      </>
    );
  } else if (notRepo) {
    body = (
      <>
        <strong>Not a git repository</strong>
        <span>Initialize one to review every file here and track changes as your agent edits.</span>
        <Button size="sm" className={PRIMARY} onClick={() => review.send({ type: "init" })}>
          Initialize git repository
        </Button>
      </>
    );
  } else if (files.length) {
    body = <span>{noMatch(filter)}</span>;
  } else {
    body = (
      <>
        <strong>Nothing to review</strong>
        <span>Changes appear here as your agent edits files.</span>
      </>
    );
  }
  return <div className="empty-state">{body}</div>;
}
