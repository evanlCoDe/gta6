import { cp, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = resolve(process.argv[2] ?? process.env.GODOT_WEB_EXPORT ??
  join(homedir(), "Documents", "gta6_mini", "build", "web"));
const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
const destination = join(publicDir, "game");
if (source === destination || source.startsWith(destination + "/")) {
  throw new Error("Choose the original Godot export outside public/game.");
}

function replaceOnce(html, original, replacement) {
  const first = html.indexOf(original);
  if (first < 0 || html.indexOf(original, first + original.length) >= 0) {
    throw new Error("The export shell changed. Review the integration hook for " + original);
  }
  return html.replace(original, replacement);
}

await mkdir(publicDir, { recursive: true });
const staging = await mkdtemp(join(publicDir, ".game-sync-"));
const copy = join(staging, "export");
const backup = join(staging, "previous");
let preserveBackup = false;
try {
  await cp(source, copy, { recursive: true });
  for (const file of ["index.html", "index.js", "index.wasm", "index.pck"]) {
    if ((await stat(join(copy, file))).size === 0) throw new Error("Empty export file " + file);
  }
  let html = await readFile(join(copy, "index.html"), "utf8");
  const description = html.match(/<meta name="description" content="[^"]*">/)?.[0];
  if (description) {
    html = replaceOnce(html, description,
      '<meta name="description" content="GTA 6 Free Trial is an open-world browser sandbox.">');
  }
  html = replaceOnce(html, '    <p>Unofficial fan-made game</p>\n',
    '    <p>GTA 6 Free Trial</p>\n');
  await writeFile(join(copy, "index.html"), html);
  let embedded = html;
  embedded = replaceOnce(embedded, '<script src="index.js"></script>',
    '<script src="../stillwater-embed.js"></script>\n  <script src="index.js"></script>');
  embedded = replaceOnce(embedded, '"focusCanvas":true', '"focusCanvas":false');
  embedded = replaceOnce(embedded, 'if (ready) canvas.focus', 'if (ready && stillwaterEmbed.active) canvas.focus');
  embedded = replaceOnce(embedded, 'if (intro.hidden) canvas.focus', 'stillwaterEmbed.ready();');
  embedded = replaceOnce(embedded, 'if (!diagnostic &&', 'if (!stillwaterEmbed.embedded && !diagnostic &&');
  embedded = replaceOnce(embedded, 'onProgress(current, total) {',
    'onProgress(current, total) {\n          stillwaterEmbed.progress(current, total);');
  embedded = replaceOnce(embedded, 'status.textContent = message;',
    'status.textContent = message;\n      stillwaterEmbed.error(message);');
  embedded = replaceOnce(embedded, 'const engine = new Engine(config);',
    'const engine = new Engine(config);\n      stillwaterEmbed.attach(window.stillwater, engine);');
  await writeFile(join(copy, "embedded.html"), embedded);

  // Move the previous export aside only after the new copy and hooks are ready.
  let hadPrevious = false;
  try {
    await rename(destination, backup);
    hadPrevious = true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  try {
    await rename(copy, destination);
  } catch (error) {
    if (hadPrevious) {
      preserveBackup = true;
      await rename(backup, destination);
      preserveBackup = false;
    }
    throw error;
  }
  console.log("Synced the Godot web export into public/game.");
} finally {
  if (preserveBackup) console.error("The previous export is available at " + backup);
  else await rm(staging, { recursive: true, force: true });
}
