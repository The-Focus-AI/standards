// Build Vercel Build Output API v3 for standards.thefocus.ai in .vercel/output
// at the repository root:
//   - static/: the rendered handbook (out/handbook, built here from this commit)
//   - functions/_skills-server.func: the skills server, bundled with esbuild, with this
//     commit's skills/ copied beside it
//   - config.json: the server paths go to the function; everything else is static.
// Deploy with `vercel deploy --prebuilt` from the repository root.

import { execFileSync } from "node:child_process";
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { SERVER_ROUTES } from "../src/app.mjs";

const repo = fileURLToPath(new URL("../..", import.meta.url));
const out = join(repo, ".vercel/output");
const fn = join(out, "functions/_skills-server.func");

execFileSync(process.execPath, [join(repo, "scripts/build-handbook.mjs")], { cwd: repo, stdio: "inherit" });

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
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
await cp(join(repo, "skills"), join(fn, "skills"), { recursive: true, filter: (src) => !src.endsWith("VENDORED.md") });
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
      routes: [...SERVER_ROUTES.map((src) => ({ src, dest: "/_skills-server" })), { handle: "filesystem" }],
    },
    null,
    2,
  ),
);
console.log(`Vercel output → ${out}`);
