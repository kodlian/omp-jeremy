// @bun
// plugins/better-annotate-plan/src/extension.ts
import { nativeRendering } from "@oh-my-pi/pi-tui";

// packages/integrations/src/text.ts
var errorText = (e) => e instanceof Error ? e.message : String(e);

// plugins/better-annotate-plan/src/feedback.ts
var HEADING = /^#{1,6}\s+(.+?)\s*#*\s*$/;
var FENCE = /^\s*(`{3,}|~{3,})/;
function sectionTitles(plan) {
  const titles = [];
  let current = "Plan preamble";
  let fence = null;
  for (const line of plan.split(`
`)) {
    const marker = FENCE.exec(line)?.[1];
    if (marker && (fence === null || marker[0] === fence[0] && marker.length >= fence.length)) {
      fence = fence === null ? marker : null;
    } else if (fence === null) {
      const heading = HEADING.exec(line);
      if (heading)
        current = heading[1];
    }
    titles.push(current);
  }
  return titles;
}
function noteText(note) {
  if (!note.includes(`
`))
    return `- ${note}
`;
  let fence = "```";
  while (note.includes(fence))
    fence += "`";
  return `${fence}md
${note}
${fence}
`;
}
function refineFeedback(plan, notes) {
  const titles = sectionTitles(plan);
  const groups = new Map;
  for (const note of notes) {
    const title = note.scope === "line" ? titles[note.line - 1] ?? "Plan preamble" : "The whole plan";
    const entry = (note.scope === "line" ? `> Line: ${note.quote}
` : "") + noteText(note.note);
    groups.set(title, (groups.get(title) ?? "") + entry);
  }
  let feedback = `Refinement feedback on the plan:
`;
  for (const [title, entries] of groups)
    feedback += `
## ${title}
${entries}`;
  return feedback;
}

// plugins/better-annotate-plan/src/extension.ts
function betterAnnotatePlan(pi) {
  pi.on("plan_review_requested", (event, ctx) => {
    if (ctx.agent?.kind === "sub" || nativeRendering())
      return;
    ctx.annotations.open({ source: { kind: "text", text: event.planContent, label: event.title }, deliver: "none" }).then((result) => {
      if (result?.kind !== "text" || result.annotations.length === 0)
        return;
      const feedback = refineFeedback(result.editedText ?? event.planContent, result.annotations);
      if (!ctx.resolvePlanReview(event.reviewId, "refine", { feedback }))
        ctx.ui.notify("Better Annotate Plan: the review closed before your notes could go to Refine", "warning");
    }).catch((error) => ctx.ui.notify(`Better Annotate Plan: ${errorText(error)}`, "warning"));
  });
}
export {
  betterAnnotatePlan as default
};
