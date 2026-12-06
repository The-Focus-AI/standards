// Build Vercel Build Output API v3 for standards.thefocus.ai in .vercel/output
// at the repository root:
//   - static/: the rendered handbook (out/handbook, built here from this commit), plus
//     the repository files skills reference (see src/standards.mjs)
//   - functions/_skills-server.func: the skills server, bundled with esbuild, with this
//     commit's skills/ and the repository files they reference copied beside it
//   - config.json: the server paths go to the function; everything else is static.
// Deploy with `vercel deploy --prebuilt` from the repository root.

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { SERVER_ROUTES } from "../src/app.mjs";
import { listStandardFiles } from "../src/standards.mjs";

const repo = fileURLToPath(new URL("../..", import.meta.url));
const out = join(repo, ".vercel/output");
const fn = join(out, "functions/_skills-server.func");

execFileSync("npm", ["run", "build", "--prefix", "site"], { cwd: repo, stdio: "inherit" });

// The commit install_skill pins. Vercel sets VERCEL_GIT_COMMIT_SHA for Git builds;
// a local build uses HEAD, which must be pushed before anyone installs from it.
const ref =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  (() => {
    try {
      return execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    } catch {
      return "";
    }
  })();
console.log(`[build-vercel] install_skill pins ${ref || "no commit (install_skill will refuse)"}`);

await rm(out, { recursive: true, force: true });
await mkdir(fn, { recursive: true });
await cp(join(repo, "out/handbook"), join(out, "static"), { recursive: true });
await build({
  entryPoints: [join(repo, "server/src/vercel.mjs")],
  outfile: join(fn, "index.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  sourcemap: true,
  logLevel: "warning",
  // pi-a2a (pulled in by the umwelten root entry) imports the pi coding agent
  // dynamically, as an optional peer. The skills server never reaches it.
  external: ["@earendil-works/pi-coding-agent"],
  define: { __STANDARDS_REF__: JSON.stringify(ref) },
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
await cp(join(repo, "skills"), join(fn, "skills"), { recursive: true, filter: (src) => !src.endsWith("VENDORED.md") });
// The repository files skills reference by path: bundled for read_standard, and
// published statically where the handbook build has not already rendered them.
for (const path of listStandardFiles(repo)) {
  await mkdir(dirname(join(fn, "standards", path)), { recursive: true });
  await cp(join(repo, path), join(fn, "standards", path));
  if (!existsSync(join(out, "static", path))) {
    await mkdir(dirname(join(out, "static", path)), { recursive: true });
    await cp(join(repo, path), join(out, "static", path));
  }
}
await writeFile(
  join(fn, ".vc-config.json"),
  JSON.stringify(
    { runtime: "nodejs22.x", handler: "index.mjs", launcherType: "Nodejs", shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: 30 },
    null,
    2,
  ),
);
await writeFile(
  join(out, "config.json"),
  JSON.stringify(
    {
      version: 3,
      routes: [
        ...SERVER_ROUTES.map((src) => ({ src, dest: "/_skills-server" })),
        {
          src: "^/feed\\.xml$",
          headers: { "Content-Type": "application/xml; charset=utf-8" },
          continue: true,
        },
        { handle: "filesystem" },
      ],
    },
    null,
    2,
  ),
);
console.log(`Vercel output → ${out}`);
