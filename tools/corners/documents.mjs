import { parse as parseAstro } from "@astrojs/compiler/sync"
import postcss from "postcss"
import { additions, hazard } from "./classes.mjs"
import { classifyGroup } from "./groups.mjs"
import { analyzeNesting, mergeNesting } from "./nesting.mjs"
import { analyzeRelationships } from "./relationships.mjs"
import { analyzeScript } from "./source.mjs"

export function analyzeCss(source, filename = "file.css") {
  const findings = []
  const root = postcss.parse(source, { from: filename })
  root.walkRules((rule) => {
    const radii = rule.nodes.filter(
      (node) => node.type === "decl" && /^border-(?:[a-z]+-)*radius$/.test(node.prop),
    )
    const apply = rule.nodes.filter(
      (node) => node.type === "atrule" && node.name === "apply" && additions(node.params).length,
    )
    if (!radii.length && !apply.length) return
    const nonzero = radii.filter((node) => !/^(?:0(?:px|rem|em|%)?\s*)+$/.test(node.value))
    if (!nonzero.length && !apply.length) return
    const start = rule.source.start.offset
    const end = rule.source.end.offset
    const shapes = rule.nodes.filter(
      (node) => node.type === "decl" && /^(?:corner(?:-.*)?|all)$/.test(node.prop),
    )
    if (
      shapes.length === 1 &&
      shapes[0].prop === "corner-shape" &&
      ["squircle", "superellipse(2)"].includes(shapes[0].value) &&
      !nonzero.some((n) => n.important)
    )
      return
    let parent = rule.parent
    while (parent?.type !== "root" && parent?.type !== "atrule") parent = parent?.parent
    const uncertain =
      shapes.length ||
      nonzero.some((n) => /var\(|calc\(|50%|999/.test(n.value) || n.important) ||
      apply.some((n) => hazard(n.params)) ||
      parent?.name?.endsWith("keyframes")
    if (uncertain)
      findings.push({
        start,
        end,
        kind: "info",
        message:
          "CSS radius with overrides, dynamic value, possible circle or animation; left unchanged",
      })
    else {
      const last = [...nonzero, ...apply]
        .sort((a, b) => a.source.end.offset - b.source.end.offset)
        .at(-1)
      const after = last.source.end.offset
      const semicolon = source[after - 1] === ";" ? "" : ";"
      findings.push({
        start,
        end,
        kind: "error",
        message: "Add CSS corner-shape",
        edit: { start: after, end: after, text: `${semicolon} corner-shape: squircle;` },
      })
    }
  })
  return findings
}

export function analyzeAstro(source, filename = "file.astro", { groups = true } = {}) {
  const { ast } = parseAstro(source)
  const findings = []
  // The compiler's positions are UTF-8 byte offsets; edits use JavaScript UTF-16 offsets.
  const bytes = Buffer.from(source)
  const offset = (position) => bytes.subarray(0, position).toString().length
  const remap = (item, base) => ({
    ...item,
    start: item.start + base,
    end: item.end + base,
    ...(item.edit
      ? { edit: { ...item.edit, start: item.edit.start + base, end: item.edit.end + base } }
      : {}),
  })
  function walk(node) {
    for (const attr of node.attributes ?? []) {
      if (!["class", "className", "class:list", "style"].includes(attr.name)) continue
      const start = offset(attr.position.start.offset)
      if (attr.name === "style") {
        if (/border.*radius/i.test(attr.value))
          findings.push({
            start,
            end: start + attr.name.length,
            kind: "info",
            message: "Astro style radius; left unchanged",
          })
        continue
      }
      if (attr.kind === "quoted" && attr.raw) {
        const quote = source.indexOf(attr.raw, start + attr.name.length)
        if (quote < 0 || attr.raw.slice(1, -1) !== attr.value) {
          findings.push({
            start,
            end: start + attr.name.length,
            kind: "info",
            message: "Encoded Astro classes; left unchanged",
          })
          continue
        }
        const missing = additions(attr.value, [], node.type === "component")
        const group = groups ? classifyGroup(attr.value) : {}
        if (group.group) missing.push(`corner-${group.group}`)
        if (group.reason)
          findings.push({
            start,
            end: start + attr.name.length,
            kind: "info",
            message: group.reason,
          })
        if (!missing.length) continue
        const reason = hazard(attr.value)
        const end = quote + attr.raw.length
        findings.push(
          reason
            ? { start, end, kind: "info", message: reason }
            : {
                start,
                end,
                kind: "error",
                message: `Add ${missing.join(" ")}`,
                edit: { start: end - 1, end: end - 1, text: ` ${missing.join(" ")}` },
              },
        )
      } else if (attr.kind === "expression") {
        const base = source.indexOf("{", start + attr.name.length) + 1
        if (base > 0 && source.slice(base, base + attr.value.length) === attr.value)
          findings.push(
            ...analyzeScript(attr.value, filename, { expression: true, groups }).map((item) =>
              remap(item, base),
            ),
          )
        else
          findings.push({
            start,
            end: start + attr.name.length,
            kind: "info",
            message: "Astro expression could not be located; left unchanged",
          })
      } else
        findings.push({
          start,
          end: start + attr.name.length,
          kind: "info",
          message: "Dynamic Astro class attribute; left unchanged",
        })
    }
    if (node.type === "element" && node.name === "style") {
      for (const child of node.children ?? [])
        if (child.type === "text" && child.position) {
          const base = offset(child.position.start.offset)
          findings.push(...analyzeCss(child.value, filename).map((item) => remap(item, base)))
        }
    }
    for (const child of node.children ?? []) walk(child)
  }
  walk(ast)
  if (!groups) return findings
  const roots = []
  function nesting(node, ancestor) {
    const element = ["element", "component"].includes(node.type) && node.position?.start
    let box = ancestor
    if (element) {
      const attrs = node.attributes ?? []
      const attr = (name) => attrs.find((a) => a.name === name)
      const cls = attr("class") ?? attr("className")
      const quoted = cls?.kind === "quoted" && cls.raw?.slice(1, -1) === cls.value
      const start = quoted
        ? source.indexOf(cls.raw, offset(cls.position.start.offset) + cls.name.length) + 1
        : offset(node.position.start.offset)
      const children = (node.children ?? []).filter(
        (child) => !(child.type === "text" && !child.value.trim()) && child.type !== "comment",
      )
      box = {
        value: quoted ? cls.value : "",
        tag: node.name,
        editable:
          quoted &&
          !attrs.some((a) => a.kind === "spread") &&
          attrs.filter((a) => ["class", "className"].includes(a.name)).length === 1,
        inputType: attr("type")?.value ?? "",
        start,
        end: quoted ? start + cls.value.length : start + node.name.length,
        native:
          node.type === "element" &&
          /^(div|section|article|aside|main|nav|header|footer)$/.test(node.name),
        safe:
          quoted &&
          attrs.filter((a) => ["class", "className"].includes(a.name)).length === 1 &&
          attrs.every((a) => ["quoted", "empty"].includes(a.kind) && a.name !== "style"),
        marker: attr("data-corner-nest")?.kind === "empty",
        independent: Boolean(attr("data-corner-independent")),
        sole: children.length === 1 && children[0].type === "element",
        children: [],
      }
      if (ancestor) ancestor.children.push(box)
      else roots.push(box)
    }
    for (const child of node.children ?? []) nesting(child, box)
  }
  nesting(ast)
  return analyzeRelationships(roots, mergeNesting(findings, analyzeNesting(roots)))
}
