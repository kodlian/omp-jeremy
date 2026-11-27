import { ChevronDown, Send, Settings } from "lucide-react";
import { Button } from "omp-web-design-system/ui/button";
import { ButtonGroup } from "omp-web-design-system/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "omp-web-design-system/ui/dropdown-menu";
import { useEffect, useMemo, useState } from "react";
import { reviewMessage } from "../src/shared/reference.js";
import { useReview, useStore } from "./context.jsx";
import { copyText } from "./dom.js";
import { api } from "./review.js";
import { GHOST, MENU_ITEM, PRIMARY } from "./ui.js";

const FONT_SIZES = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const DEFAULT_SIZE = "default";

export function ViewMenu() {
  const review = useReview();
  const wrap = useStore((s) => s.wrap);
  const ignoreWhitespace = useStore((s) => s.ignoreWhitespace);
  const hideUnchanged = useStore((s) => s.hideUnchanged);
  const syntaxColors = useStore((s) => s.syntaxColors);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className={GHOST} aria-label="View options" />}>
        <Settings />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuCheckboxItem className={MENU_ITEM} checked={wrap} onCheckedChange={(checked) => review.setWrap(checked)}>
          Wrap long lines
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem className={MENU_ITEM} checked={ignoreWhitespace} onCheckedChange={(checked) => review.setIgnoreWhitespace(checked)}>
          Ignore whitespace
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem className={MENU_ITEM} checked={hideUnchanged} onCheckedChange={(checked) => review.setHideUnchanged(checked)}>
          Hide renamed and unchanged files
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem className={MENU_ITEM} checked={syntaxColors} onCheckedChange={(checked) => review.setSyntaxColors(checked)}>
          Use omp syntax colors
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className={MENU_ITEM}>Text size</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <TextSizeItems />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem className={MENU_ITEM} onClick={() => review.diff?.stepFile(-1)}>
          Previous file
          <DropdownMenuShortcut>k</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem className={MENU_ITEM} onClick={() => review.diff?.stepFile(1)}>
          Next file
          <DropdownMenuShortcut>j</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function TextSizeItems() {
  const review = useReview();
  const fontSize = useStore((s) => s.fontSize);
  const terminal = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--terminal-font-size"));
  return (
    <DropdownMenuRadioGroup value={fontSize == null ? DEFAULT_SIZE : String(fontSize)} onValueChange={(value) => review.setFontSize(value === DEFAULT_SIZE ? null : Number(value))}>
      <DropdownMenuRadioItem className={MENU_ITEM} value={DEFAULT_SIZE}>
        {terminal ? "Terminal" : "Default"}
        {terminal ? <DropdownMenuShortcut>{terminal}</DropdownMenuShortcut> : null}
      </DropdownMenuRadioItem>
      {FONT_SIZES.map((size) => (
        <DropdownMenuRadioItem className={MENU_ITEM} key={size} value={String(size)}>
          {size}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

export function OpenInMenu() {
  const review = useReview();
  const menu = useStore((s) => s.openInMenu);
  const openIn = useStore((s) => s.openIn);
  const [targets, setTargets] = useState(null);
  const anchorRect = useMemo(() => menu?.anchor?.getBoundingClientRect(), [menu]);

  useEffect(() => {
    if (!menu) return;
    let live = true;
    api("/api/open-targets").then(
      (list) => live && setTargets(list),
      (error) => {
        review.toast(`Couldn't list editors: ${error.message}`, true);
        review.set({ openInMenu: null });
      },
    );
    return () => {
      live = false;
      setTargets(null);
    };
  }, [menu, review]);

  const ordered = targets && [...targets.filter((t) => t.id === openIn), ...targets.filter((t) => t.id !== openIn)];

  function pick(id) {
    review.setOpenIn(id);
    api("/api/open", { path: menu.path, target: id, line: String(menu.line ?? "") }).catch((error) => review.toast(`Open failed: ${error.message}`, true));
  }

  if (!menu) return null;
  return (
    <DropdownMenu open onOpenChange={(open) => !open && review.set({ openInMenu: null })}>
      <DropdownMenuTrigger
        nativeButton={false}
        tabIndex={-1}
        aria-hidden="true"
        className="menu-anchor"
        style={{ left: anchorRect?.left, top: anchorRect?.top, width: anchorRect?.width, height: anchorRect?.height }}
        render={<span />}
      />
      <DropdownMenuContent align="end" className="min-w-40">
        {ordered ? (
          ordered.map((t) => (
            <DropdownMenuItem className={MENU_ITEM} key={t.id} onClick={() => pick(t.id)}>
              {t.label}
            </DropdownMenuItem>
          ))
        ) : (
          <DropdownMenuItem className={MENU_ITEM} disabled>
            Loading…
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ReviewActions() {
  const review = useReview();
  const pinCount = useStore((s) => s.pins.length);
  const draft = useStore((s) => Boolean(s.composer && !s.composer.editing && s.composer.note.trim()));
  const session = useStore((s) => s.session);
  const count = pinCount + (draft ? 1 : 0);
  if (!count) return null;

  async function copyReview() {
    const ok = await copyText(reviewMessage(review.state.pins));
    review.toast(ok ? "Review copied" : "Copy failed", !ok);
  }

  return (
    <ButtonGroup className="review-actions">
      <Button size="sm" className={PRIMARY} title={`Send review to ${session ?? "omp"}`} onClick={() => review.diff.sendReview()}>
        <Send data-icon="inline-start" />
        Send review ({count})
      </Button>
      <DropdownMenu onOpenChange={(open) => open && review.diff?.commitDraft()}>
        <DropdownMenuTrigger render={<Button size="icon-sm" className={PRIMARY} aria-label="Review actions" />}>
          <ChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          <DropdownMenuItem
            className={MENU_ITEM}
            onClick={() => {
              if (review.send({ type: "paste", text: reviewMessage(review.state.pins) })) review.toast("Review added to the omp prompt");
            }}
          >
            Add review to prompt
          </DropdownMenuItem>
          <DropdownMenuItem className={MENU_ITEM} onClick={copyReview}>
            Copy review
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => review.setPins([])}>
            Clear all comments
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  );
}
