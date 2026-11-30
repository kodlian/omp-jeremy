import { useState } from "react";
import { GitBranchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useBoard } from "./store.jsx";

const submitOnCommandEnter = submit => e => {
  if (!e.defaultPrevented && e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); }
};
const closer = onClose => open => { if (!open) onClose(); };

export function NewWorktreeDialog({ after, prompt: initial, onClose }) {
  const { view, actions } = useBoard();
  const project = view.project;
  const [prompt, setPrompt] = useState(initial || "");
  const [branch, setBranch] = useState("");
  const [slice, setSlice] = useState("");
  const [parent, setParent] = useState(after || "");
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const text = prompt.trim(), name = branch.trim(), part = slice.trim();
    if (busy) return;
    if (!text && !name) { setMissing(true); document.getElementById("nw-branch")?.focus(); return; }
    setBusy(true);
    try { await actions.createWorktree({ branch: name, prompt: text, after: parent, slice: part }); onClose(); }
    catch { setBusy(false); }
  };
  return (
    <Dialog defaultOpen onOpenChange={closer(onClose)}>
      <DialogContent className="sm:max-w-2xl" onKeyDown={submitOnCommandEnter(submit)}>
        <DialogHeader><DialogTitle>New worktree</DialogTitle><DialogDescription>{project.name}</DialogDescription></DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="nw-prompt">Prompt</FieldLabel>
            <Textarea id="nw-prompt" autoFocus rows={5} className="min-h-28" value={prompt} onChange={e => { setPrompt(e.target.value); setMissing(false); }}
              placeholder="What should change, and why? Its omp plans this first and you review the plan in its terminal." />
            <FieldDescription>Optional. With a prompt its omp starts there in plan mode</FieldDescription>
          </Field>
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_6.5rem]">
            <Field data-invalid={missing || undefined}>
              <FieldLabel htmlFor="nw-branch">Branch</FieldLabel>
              <InputGroup>
                <InputGroupAddon><GitBranchIcon /></InputGroupAddon>
                <InputGroupInput id="nw-branch" className="font-mono" value={branch} autoComplete="off" spellCheck={false} aria-invalid={missing || undefined}
                  placeholder={prompt.trim() ? "feature/… from the prompt" : "feature/my-change"}
                  onChange={e => { setBranch(e.target.value); setMissing(false); }} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); submit(); } }} />
              </InputGroup>
              {missing ? <FieldError>Give it a branch name or a prompt</FieldError> : <FieldDescription>Optional with a prompt: named from it</FieldDescription>}
            </Field>
            <Field>
              <FieldLabel htmlFor="nw-after">After</FieldLabel>
              <NativeSelect id="nw-after" className="w-full" value={parent} onChange={e => setParent(e.target.value)}>
                <NativeSelectOption value="">None, from {project.defaultBranch}</NativeSelectOption>
                {view.worktrees.filter(w => w.branch).map(w => <NativeSelectOption key={w.key} value={w.key}>{w.slice ? `${w.slice} ` : ""}{w.key}</NativeSelectOption>)}
              </NativeSelect>
              <FieldDescription>Branches from that checkout's branch and depends on it</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="nw-slice">Slice</FieldLabel>
              <Input id="nw-slice" className="font-mono" value={slice} autoComplete="off" spellCheck={false} placeholder="N4"
                onChange={e => setSlice(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); submit(); } }} />
              <FieldDescription>Shown before its name</FieldDescription>
            </Field>
          </div>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? <Spinner /> : null}Create worktree<span className="ml-1 flex gap-0.5 opacity-70"><Kbd>⌘</Kbd><Kbd>↩</Kbd></span></Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TagRulesDialog({ onClose }) {
  const { view, actions } = useBoard();
  const project = view.project;
  const [text, setText] = useState(() => project.tagRules.map(r => `${r.pattern} ${r.tags.join(" ")}`).join("\n"));
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    const rules = text.split("\n").map(l => l.trim().split(/\s+/)).filter(([pattern]) => pattern).map(([pattern, ...tags]) => ({ pattern, tags }));
    setBusy(true);
    try { await actions.setTagRules(rules); onClose(); }
    catch { setBusy(false); }
  };
  return (
    <Dialog defaultOpen onOpenChange={closer(onClose)}>
      <DialogContent className="sm:max-w-lg" onKeyDown={submitOnCommandEnter(submit)}>
        <DialogHeader>
          <DialogTitle>Tag rules</DialogTitle>
          <DialogDescription>Worktrees carry the tags of every rule matching their branch name or their folder name.</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="tag-rules">Rules</FieldLabel>
          <Textarea id="tag-rules" autoFocus rows={6} className="font-mono" value={text} spellCheck={false} onChange={e => setText(e.target.value)}
            placeholder={"feature/nutrition-* nutrition\n*onboarding* onboarding ui"} />
          <FieldDescription>One per line: a pattern, then its tags. * matches anything, ? one character; case is ignored</FieldDescription>
        </Field>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={submit} disabled={busy}>{busy ? <Spinner /> : null}Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ScriptsDialog({ onClose }) {
  const { view, actions } = useBoard();
  const project = view.project;
  const [setup, setSetup] = useState(project.setupScript || "");
  const [teardown, setTeardown] = useState(project.teardownScript || "");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try { await actions.setScripts(setup.trim(), teardown.trim()); onClose(); }
    catch { setBusy(false); }
  };
  const onEnter = e => { if (e.key === "Enter") { e.preventDefault(); submit(); } };
  return (
    <Dialog defaultOpen onOpenChange={closer(onClose)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Scripts</DialogTitle>
          <DialogDescription>Run with bash in a worktree: setup after New worktree creates it, teardown before Remove worktree deletes it.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field><FieldLabel htmlFor="setup-script">Setup script</FieldLabel><Input id="setup-script" autoFocus className="font-mono" value={setup} placeholder="None" autoComplete="off" spellCheck={false} onChange={e => setSetup(e.target.value)} onKeyDown={onEnter} /></Field>
          <Field><FieldLabel htmlFor="teardown-script">Teardown script</FieldLabel><Input id="teardown-script" className="font-mono" value={teardown} placeholder="None" autoComplete="off" spellCheck={false} onChange={e => setTeardown(e.target.value)} onKeyDown={onEnter} /></Field>
          <FieldDescription>Paths may start with ~. Leave a field empty for none; a value equal to the default in config.json keeps following it.</FieldDescription>
        </FieldGroup>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={submit} disabled={busy}>{busy ? <Spinner /> : null}Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
