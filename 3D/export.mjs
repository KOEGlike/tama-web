#!/usr/bin/env node
/**
 * 3D/tama.blend -> static/tama.glb + src/routes/Tama.svelte
 *
 *   npm run export:model                    export from Blender, then regenerate the component
 *   npm run export:model -- --svelte-only   keep static/tama.glb, only regenerate the component
 *
 * Uses the .blend as last saved. Everything is made and checked in a temp folder;
 * the two project files are only replaced once all of it has worked.
 *
 * The hand-written code in Tama.svelte survives:
 * - its <script> is kept as it is now, except for the two types that describe the
 *   model (ActionName, GLTFResult), which come from the new export;
 * - its markup is replaced by the new export's, with MARKUP_PATCHES applied. A
 *   hand-written change to the markup must be added there, or it is lost.
 *
 * Set BLENDER to use another Blender (it needs the pcb3d importer add-on).
 */
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  CAMERA_NODE,
  PIVOT_NODE,
  SWITCH_NODES,
} from "../src/routes/tama-nodes.ts";

const ROOT = resolve(import.meta.dirname, "..");
const BLEND = join(ROOT, "3D/tama.blend");
const GLB = join(ROOT, "static/tama.glb");
const COMPONENT = join(ROOT, "src/routes/Tama.svelte");
const BLENDER =
  process.env.BLENDER ??
  join(homedir(), "Applications/blender-5.1.2-linux-x64/blender");

/** Hand-written changes to the generated markup. Each `find` must match exactly once. */
const MARKUP_PATCHES = [
  {
    what: "lights prop on the point light",
    find: /<T\.PointLight\s+name="Light"/g,
    replace: "$& visible={lights}",
  },
  {
    what: "lights prop on the sun",
    find: /<T\.DirectionalLight\s+name="Sun"/g,
    replace: "$& visible={lights}",
  },
  {
    what: "the sun's target",
    find: /(<T\.DirectionalLight\s+name="Sun"[^>]*>\s*)<T\.Group position=\{\[0, 0, -1\]\} \/>/g,
    replace: `$1<!-- Hand-written: make this child the light's target, so the sun points
             along its own rotation (as in Blender) instead of at the world origin. -->
        <T.Group
          position={[0, 0, -1]}
          oncreate={(target) => {
            (target.parent as THREE.DirectionalLight).target = target;
          }}
        />`,
  },
];

const ACTION_TYPE = /\btype ActionName =[^;]*;/g;
const RESULT_TYPE = /\btype GLTFResult = \{[\s\S]*?\n {2}\};/g;

class ExportError extends Error {}

function run(what, command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", ...options });
  if (result.error)
    throw new ExportError(`${what}: ${result.error.message}`);
  if (result.status !== 0)
    throw new ExportError(
      `${what} failed (${result.signal ?? `exit code ${result.status}`})\n${result.stdout ?? ""}${result.stderr ?? ""}`,
    );
  return result.stdout;
}

const bin = (name) => join(ROOT, "node_modules/.bin", name);

/** The only match of `pattern` (a /g regex) in `text`. */
function only(text, pattern, what) {
  const matches = [...text.matchAll(pattern)];
  if (matches.length !== 1)
    throw new ExportError(
      `Expected ${what} exactly once, found it ${matches.length} times.`,
    );
  return matches[0][0];
}

/** Splits a formatted component into its leading comment, <script> and markup. */
function split(source, what) {
  const start = source.indexOf("<script");
  const close = source.indexOf("</script>");
  if (start < 0 || close < 0)
    throw new ExportError(`No <script> found in ${what}.`);
  const end = close + "</script>".length;
  return {
    header: source.slice(0, start),
    script: source.slice(start, end),
    markup: source.slice(end),
  };
}

function exportGlb(out) {
  if (!existsSync(BLENDER))
    throw new ExportError(
      `Blender not found at ${BLENDER}. Set BLENDER to its path.`,
    );
  // Without --python-exit-code, Blender exits with 0 even if the script fails.
  const log = run("Blender export", BLENDER, [
    "-b",
    BLEND,
    "--python-exit-code",
    "1",
    "--python",
    join(ROOT, "3D/export_glb.py"),
    "--",
    out,
  ]);
  for (const line of log.split("\n"))
    if (/^\[tama\] (merged|.*fallback)/.test(line)) console.log(`  ${line}`);
  if (!existsSync(out))
    throw new ExportError(`Blender did not write the model:\n${log}`);
}

/** The checks from AGENTS.md. Throws if the page would break with this model. */
function checkGlb(file, script) {
  const data = readFileSync(file);
  const gltf = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
  const problems = [];

  const materials = gltf.materials ?? [];
  const empty = materials.filter(
    (m) => !m.pbrMetallicRoughness && !m.emissiveFactor,
  );
  if (empty.length)
    problems.push(
      `materials without data, which render black (in Blender's Shading tab, is a shader connected to their Material Output?): ${empty.map((m) => m.name).join(", ")}`,
    );

  // three.js drops these characters from node names.
  const threeName = (name = "") =>
    name.replace(/\s/g, "_").replace(/[[\].:/]/g, "");
  const nodes = new Map(gltf.nodes.map((n) => [threeName(n.name), n]));
  for (const name of [...SWITCH_NODES, PIVOT_NODE, CAMERA_NODE])
    if (!nodes.has(name))
      problems.push(`node "${name}" is missing (see src/routes/tama-nodes.ts)`);
  for (const name of SWITCH_NODES) {
    const mesh = gltf.meshes[nodes.get(name)?.mesh];
    if (nodes.has(name) && !mesh?.primitives.every((p) => p.targets?.length))
      problems.push(`switch "${name}" lost its shape key`);
  }

  const clips = (gltf.animations ?? []).map((a) => a.name);
  const faces = [
    ...only(script, /\btype Face =[^;]*;/g, "`type Face`").matchAll(/"(.+?)"/g),
  ].map((m) => m[1]);
  for (const clip of ["intro", ...faces])
    if (!clips.includes(clip)) problems.push(`clip "${clip}" is missing`);

  if (problems.length)
    throw new ExportError(
      `The exported model has problems:\n${problems.map((p) => `  - ${p}`).join("\n")}`,
    );
  console.log(`  ${materials.length} materials, clips: ${clips.join(", ")}`);
}

function generateComponent(glb, temp, current) {
  // The generator puts the path it is given in the header comment, so run it from
  // the temp folder with a relative one. 6 decimals: with the default 2 the parts
  // are misaligned (the Case and PCB groups are scaled x100).
  mkdirSync(join(temp, "3D"));
  copyFileSync(glb, join(temp, "3D/tama.glb"));
  const generated = join(temp, "Tama.svelte");
  const args = ["3D/tama.glb", "-tks", "-p", "6"];
  const log = run("@threlte/gltf", bin("gltf"), [...args, "-o", generated], {
    cwd: temp,
  });
  if (!existsSync(generated))
    throw new ExportError(`@threlte/gltf did not write the component:\n${log}`);

  const fresh = split(
    format(readFileSync(generated, "utf8")),
    "the generated component",
  );

  let script = current.script;
  for (const [pattern, name] of [
    [ACTION_TYPE, "`type ActionName`"],
    [RESULT_TYPE, "`type GLTFResult`"],
  ]) {
    const type = only(fresh.script, pattern, `${name} in the generated component`);
    only(script, pattern, `${name} in Tama.svelte`);
    script = script.replace(pattern, () => type);
  }

  let markup = fresh.markup;
  for (const { what, find, replace } of MARKUP_PATCHES) {
    only(markup, find, `the place for "${what}" (MARKUP_PATCHES)`);
    markup = markup.replace(find, replace);
  }

  const header = fresh.header.replace(/ -o .*$/m, "");
  return format(header + script + markup);
}

function format(source) {
  return run(
    "prettier",
    bin("prettier"),
    ["--plugin", "prettier-plugin-svelte", "--parser", "svelte"],
    { cwd: ROOT, input: source, maxBuffer: 64 * 1024 * 1024 },
  );
}

function main() {
  const flags = process.argv.slice(2);
  const unknown = flags.filter((f) => f !== "--svelte-only");
  if (unknown.length)
    throw new ExportError(
      `Unknown option: ${unknown.join(" ")} (the only one is --svelte-only)`,
    );
  const svelteOnly = flags.includes("--svelte-only");

  const temp = mkdtempSync(join(tmpdir(), "tama-export-"));
  try {
    const current = split(readFileSync(COMPONENT, "utf8"), "Tama.svelte");

    let glb = GLB;
    if (!svelteOnly) {
      console.log("Exporting tama.blend with Blender...");
      glb = join(temp, "tama.glb");
      exportGlb(glb);
    }
    console.log("Checking the model...");
    checkGlb(glb, current.script);

    console.log("Generating Tama.svelte...");
    const component = generateComponent(glb, temp, current);

    if (!svelteOnly) copyFileSync(glb, GLB);
    writeFileSync(COMPONENT, component);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }

  console.log("Type-checking...");
  try {
    run("npm run check", "npm", ["run", "--silent", "check"], { cwd: ROOT });
  } catch (error) {
    error.message += `\nThe files were already written: see \`git diff\`. If packages are missing, run \`npm install\`.`;
    throw error;
  }
  console.log(
    `Done: ${svelteOnly ? "" : "static/tama.glb and "}src/routes/Tama.svelte`,
  );
}

try {
  main();
} catch (error) {
  if (!(error instanceof ExportError)) throw error;
  console.error(`\n${error.message}`);
  process.exitCode = 1;
}
