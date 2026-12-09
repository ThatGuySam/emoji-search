import { readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import { extname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { analyzeAstro, analyzeCss } from "./documents.mjs"
import { analyzeScript, applyEdits } from "./source.mjs"

const root = fileURLToPath(new URL("../../", import.meta.url))
const args = process.argv.slice(2).filter((arg) => arg !== "--")
const write = args.includes("--write")
const json = args.includes("--json")
const showInfo = args.includes("--info")
const paths = args.filter((arg) => !arg.startsWith("--"))
if (
  args.some(
    (arg) => arg.startsWith("--") && !["--write", "--json", "--check", "--info"].includes(arg),
  )
)
  throw new Error(
    "Usage: node tools/corners/cli.mjs [--write|--check] [--json|--info] [files or directories]",
  )
const supported = new Set([".tsx", ".jsx", ".ts", ".js", ".mjs", ".css", ".astro", ".json"])
const files = new Set()
function visit(path) {
  if (!realpathSync(path).startsWith(root))
    throw new Error("Corner tool only operates within this repository")
  const entries = readdirSync(path, { withFileTypes: true })
  for (const entry of entries) {
    if (
      ["node_modules", "dist", "dist-astro", ".astro", "build", "fixtures"].includes(entry.name) ||
      entry.isSymbolicLink()
    )
      continue
    const next = join(path, entry.name)
    if (entry.isDirectory()) visit(next)
    else if (supported.has(extname(next)) && !/\.(?:test|spec)\./.test(next)) files.add(next)
  }
}
for (const path of paths.length ? paths : ["src"]) {
  const absolute = resolve(path)
  if (!realpathSync(absolute).startsWith(root))
    throw new Error("Corner tool only operates within this repository")
  if (supported.has(extname(absolute))) files.add(absolute)
  else visit(absolute)
}
const results = []
let changed = 0
for (const path of [...files].sort()) {
  if (path.endsWith(".json")) continue
  const source = readFileSync(path, "utf8")
  const analyze = path.endsWith(".astro")
    ? analyzeAstro
    : path.endsWith(".css")
      ? analyzeCss
      : analyzeScript
  const options = { groups: true }
  const findings = analyze(source, path, options)
  const output = write ? applyEdits(source, findings) : source
  if (output !== source) {
    writeFileSync(path, output)
    changed++
  }
  const remaining = write ? analyze(output, path, options) : findings
  for (const finding of remaining) {
    const line = output.slice(0, finding.start).split("\n").length
    results.push({ file: relative(root, path), line, kind: finding.kind, message: finding.message })
  }
}
const summary = {
  files: files.size,
  changed,
  errors: results.filter((r) => r.kind === "error").length,
  info: results.filter((r) => r.kind === "info").length,
}
if (json) console.log(JSON.stringify({ summary, results }, null, 2))
else {
  for (const result of results)
    if (result.kind === "error" || showInfo)
      console.log(`${result.kind.toUpperCase()} ${result.file}:${result.line} ${result.message}`)
  console.log(
    `corners: ${summary.files} files, ${summary.changed} changed, ${summary.errors} fixable errors, ${summary.info} informational`,
  )
}
process.exitCode = summary.errors ? 1 : 0
