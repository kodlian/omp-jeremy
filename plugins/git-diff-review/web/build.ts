import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import tailwind from "bun-plugin-tailwind";

const noticesPath = resolve(import.meta.dir, "dist/LICENSES.txt");
const notices = await Bun.file(noticesPath).text().catch(() => null);

await rm(resolve(import.meta.dir, "dist"), { recursive: true, force: true });
const result = await Bun.build({
  entrypoints: [resolve(import.meta.dir, "main.jsx")],
  outdir: resolve(import.meta.dir, "dist"),
  target: "browser",
  format: "esm",
  splitting: true,
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [tailwind],
});
if (!result.success) throw new AggregateError(result.logs, "Could not bundle the review page");
if (notices !== null) await Bun.write(noticesPath, notices);
