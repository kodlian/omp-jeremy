/** A note omp's annotate view returns: on one line of the plan, or on the whole plan. */
export type PlanNote = { scope: "text"; note: string } | { scope: "line"; line: number; quote: string; note: string };

const HEADING = /^#{1,6}\s+(.+?)\s*#*\s*$/;
const FENCE = /^\s*(`{3,}|~{3,})/;

/** The section title each line of `plan` sits under, by 0-based line; headings inside code fences don't count. */
function sectionTitles(plan: string): string[] {
	const titles: string[] = [];
	let current = "Plan preamble";
	let fence: string | null = null;
	for (const line of plan.split("\n")) {
		const marker = FENCE.exec(line)?.[1];
		if (marker && (fence === null || (marker[0] === fence[0] && marker.length >= fence.length))) {
			fence = fence === null ? marker : null;
		} else if (fence === null) {
			const heading = HEADING.exec(line);
			if (heading) current = heading[1]!;
		}
		titles.push(current);
	}
	return titles;
}

function noteText(note: string): string {
	if (!note.includes("\n")) return `- ${note}\n`;
	let fence = "```";
	while (note.includes(fence)) fence += "`";
	return `${fence}md\n${note}\n${fence}\n`;
}

/** `notes` worded as omp's own plan review words Refine feedback, grouped under the section each line sits in. */
export function refineFeedback(plan: string, notes: readonly PlanNote[]): string {
	const titles = sectionTitles(plan);
	const groups = new Map<string, string>();
	for (const note of notes) {
		const title = note.scope === "line" ? (titles[note.line - 1] ?? "Plan preamble") : "The whole plan";
		const entry = (note.scope === "line" ? `> Line: ${note.quote}\n` : "") + noteText(note.note);
		groups.set(title, (groups.get(title) ?? "") + entry);
	}
	let feedback = "Refinement feedback on the plan:\n";
	for (const [title, entries] of groups) feedback += `\n## ${title}\n${entries}`;
	return feedback;
}
