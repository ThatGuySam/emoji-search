import { tokens } from "./classes.mjs"
import { insetCorner } from "./geometry.mjs"

const scalar = (value, pattern) => {
  const matches = tokens(value)
    .map((t) => t.raw.match(pattern))
    .filter(Boolean)
  return matches.length === 1 ? Number(matches[0][1]) : undefined
}
const radius = (value) => scalar(value, /^rounded-\[(\d+(?:\.\d+)?)px\]$/)
const shape = (value) => {
  const shapes = tokens(value).filter((t) => t.utility.startsWith("[corner-shape:"))
  if (shapes.length !== 1 || shapes[0].scope) return undefined
  if (shapes[0].raw === "[corner-shape:squircle]") return 2
  return scalar(value, /^\[corner-shape:superellipse\((\d+(?:\.\d+)?)\)\]$/)
}
const unsafe = (value) =>
  tokens(value).some(
    (t) =>
      t.scope ||
      /!|&|\\/.test(t.raw) ||
      (/^(?:corner-(?!nested)|min-|max-|aspect-|size-|p[xytrblse]-|m[xytrblse]?-|inset|top-|left-|right-|bottom-|translate|scale-|rotate-|transform|absolute$|fixed$|sticky$|hidden$|inline$|table|contents$|float-|flex|grid|gap-|justify|items|self|\[)/.test(
        t.utility,
      ) &&
        !/^\[corner-shape:superellipse\([\d.]+\)\]$|^\[corner-shape:squircle\]$/.test(t.raw)),
  )

// Adapters supply syntax-local facts. The marker is an explicit uniform-inset contract.
export function analyzeNesting(roots) {
  const findings = []
  function visit(parent, effective = parent.value ?? "") {
    const children = parent.children ?? []
    const originalRadius = radius(parent.value ?? "")
    const r = radius(effective),
      k = shape(effective)
    const overridden = new Map()
    if (parent.marker && (r === undefined || k === undefined))
      findings.push({
        start: parent.start,
        end: parent.end,
        kind: "info",
        message:
          "Nested corner contract needs literal px radius and explicit convex shape; left unchanged",
      })
    if (r > 0 && k >= 1 && k <= 3)
      for (const child of children) {
        if (child.independent) continue
        const childRadius = radius(child.value ?? ""),
          childShape = shape(child.value ?? "")
        if (childRadius === undefined || childShape === undefined) continue
        const same = childRadius === originalRadius && childShape === shape(parent.value ?? "")
        if (!parent.marker) {
          if (same)
            findings.push({
              start: child.start,
              end: child.end,
              kind: "info",
              message:
                "Parent and child repeat radius/curvature; review concentricity (no proven corner alignment)",
            })
          continue
        }
        const width = scalar(effective, /^w-\[(\d+(?:\.\d+)?)px\]$/)
        const height = scalar(effective, /^h-\[(\d+(?:\.\d+)?)px\]$/)
        const padding = scalar(effective, /^p-\[(\d+(?:\.\d+)?)px\]$/)
        const border = tokens(effective).filter(
          (t) =>
            /^border(?:-|$)/.test(t.utility) &&
            !/^border-(?:transparent|solid|black|white)$/.test(t.utility),
        )
        const borderWidth =
          border.length === 1 && border[0].raw === "border-0"
            ? 0
            : scalar(effective, /^border-\[(\d+(?:\.\d+)?)px\]$/)
        const oneRadius = (value) =>
          tokens(value).filter((t) => t.utility.startsWith("rounded")).length === 1
        const parentDimensions = tokens(effective).filter((t) => /^(?:w-|h-)/.test(t.utility))
        const paddings = tokens(effective).filter((t) => /^p(?:[xytrblse])?-/.test(t.utility))
        const dimensions = tokens(child.value)
          .filter((t) => /^(?:w-|h-)/.test(t.utility))
          .map((t) => t.raw)
          .sort()
          .join(" ")
        const proven =
          parent.safe &&
          child.safe &&
          parent.native &&
          child.native &&
          parent.sole &&
          !unsafe(effective) &&
          !unsafe(child.value) &&
          oneRadius(effective) &&
          oneRadius(child.value) &&
          Number.isFinite(width) &&
          Number.isFinite(height) &&
          width > 2 * r &&
          height > 2 * r &&
          parentDimensions.length === 2 &&
          paddings.length === 1 &&
          padding > 0 &&
          Number.isFinite(borderWidth) &&
          border.length === 1 &&
          dimensions === "h-full w-full"
        if (!proven) {
          findings.push({
            start: child.start,
            end: child.end,
            kind: "info",
            message:
              "Nested geometry has dynamic, responsive, component or nonuniform layout; left unchanged",
          })
          continue
        }
        const fitted = insetCorner(r, k, padding + borderWidth)
        if (fitted.limited) {
          findings.push({
            start: child.start,
            end: child.end,
            kind: "info",
            message: "Nested inset exceeds the bounded superellipse fit; review an offset contour",
          })
          continue
        }
        if (!tokens(effective).some((t) => t.raw === "corner-nested")) {
          findings.push({
            start: parent.start,
            end: parent.end,
            kind: "error",
            message: "Keep explicit nested geometry independent of shape group defaults",
            edit: {
              start: parent.start,
              end: parent.end,
              text: `${effective.trim()} corner-nested`,
            },
          })
        }
        const next = tokens(child.value)
          .filter(
            (t) =>
              !t.utility.startsWith("rounded") &&
              !t.utility.startsWith("[corner-shape:") &&
              t.utility !== "corner-nested",
          )
          .map((t) => t.raw)
        next.push(
          `rounded-[${Number(fitted.radius.toFixed(4))}px]`,
          `[corner-shape:superellipse(${Number(fitted.k.toFixed(5))})]`,
          "corner-nested",
        )
        const value = next.join(" ")
        overridden.set(child, value)
        if (value !== child.value)
          findings.push({
            start: child.start,
            end: child.end,
            kind: "error",
            message: "Derive the nested radius and fitted curvature from the parent inset",
            edit: { start: child.start, end: child.end, text: value },
          })
      }
    for (const child of children) visit(child, overridden.get(child) ?? child.value ?? "")
  }
  for (const root of roots) visit(root)
  return findings
}

export function mergeNesting(findings, nested) {
  const ranges = nested.filter((item) => item.edit)
  return [
    ...findings.filter(
      (item) =>
        !ranges.some(
          (range) =>
            (item.edit?.start ?? item.start) >= range.start &&
            (item.edit?.end ?? item.end) <= range.end,
        ),
    ),
    ...nested,
  ]
}
