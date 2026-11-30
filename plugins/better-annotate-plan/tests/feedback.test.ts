import { expect, test } from "bun:test";
import { refineFeedback } from "../src/feedback";

const PLAN = ["# Ship it", "Intro line", "## Build", "```bash", "# not a heading", "bun run build", "```", "Then test", "## Release", "Tag it"].join("\n");

test("Notes go under the section their line sits in, ignoring # lines inside code blocks", () => {
	expect(
		refineFeedback(PLAN, [
			{ scope: "line", line: 6, quote: "bun run build", note: "use the cache" },
			{ scope: "line", line: 8, quote: "Then test", note: "only the changed packages" },
			{ scope: "line", line: 2, quote: "Intro line", note: "too vague" },
			{ scope: "text", note: "too long overall" },
			{ scope: "line", line: 10, quote: "Tag it", note: "line one\nline two" },
		]),
	).toBe(
		[
			"Refinement feedback on the plan:",
			"",
			"## Build",
			"> Line: bun run build",
			"- use the cache",
			"> Line: Then test",
			"- only the changed packages",
			"",
			"## Ship it",
			"> Line: Intro line",
			"- too vague",
			"",
			"## The whole plan",
			"- too long overall",
			"",
			"## Release",
			"> Line: Tag it",
			"```md",
			"line one",
			"line two",
			"```",
			"",
		].join("\n"),
	);
});
