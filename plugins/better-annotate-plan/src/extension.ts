import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";
import { nativeRendering } from "@oh-my-pi/pi-tui";
import { errorText } from "omp-integrations/text";
import { refineFeedback } from "./feedback";

export default function betterAnnotatePlan(pi: ExtensionAPI) {
	pi.on("plan_review_requested", (event, ctx) => {
		// Tern's own review already takes comments on any selection.
		if (ctx.agent?.kind === "sub" || nativeRendering()) return;
		// omp waits for this handler before the review can resolve, so the annotate view isn't awaited here.
		void ctx.annotations
			.open({ source: { kind: "text", text: event.planContent, label: event.title }, deliver: "none" })
			.then((result) => {
				if (result?.kind !== "text" || result.annotations.length === 0) return;
				const feedback = refineFeedback(result.editedText ?? event.planContent, result.annotations);
				if (!ctx.resolvePlanReview(event.reviewId, "refine", { feedback }))
					ctx.ui.notify("Better Annotate Plan: the review closed before your notes could go to Refine", "warning");
			})
			.catch((error) => ctx.ui.notify(`Better Annotate Plan: ${errorText(error)}`, "warning"));
	});
}
