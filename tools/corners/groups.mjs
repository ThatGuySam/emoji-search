import { exempt, isRadius, tokens } from "./classes.mjs"

const dimension = /^(?:size|w|h)-(?:\d+(?:\.\d+)?|\[(?:\d+(?:\.\d+)?)(?:px|rem)\])$/
export function classifyGroup(value) {
  const list = tokens(value)
  const radii = list.filter(isRadius)
  if (!radii.length) return {}
  if (list.some((t) => /^corner-(?:square|rectangle|pill|circle|nested)$/.test(t.utility)))
    return {}
  if (radii.every(exempt)) return {}
  if (
    radii.some(
      (t) =>
        t.scope ||
        /!/.test(t.raw) ||
        /^rounded-(?:[trblse]|[tb][lr]|[se][se])(?:-|$)/.test(t.utility),
    )
  )
    return {
      reason: "State-specific, important or partial corners; choose a corner group explicitly",
    }
  if (list.some((t) => t.utility === "rounded-[var(--radius-pill)]")) return { group: "pill" }
  const geometry = list.filter((t) =>
    /^(?:size-|w-|h-|min-|max-|aspect-|\[.*(?:width|height|aspect-ratio):)/.test(t.utility),
  )
  if (geometry.some((t) => t.scope || /!/.test(t.raw) || /^(?:min-|max-|\[)/.test(t.utility)))
    return {
      reason: "Responsive, constrained or important dimensions; choose a corner group explicitly",
    }
  const aspects = geometry.filter((t) => t.utility.startsWith("aspect-"))
  if (aspects.length > 1 || aspects.some((t) => t.utility !== "aspect-square"))
    return { reason: "Unproven aspect ratio; choose a corner group explicitly" }
  const sizes = geometry.filter((t) => t.utility.startsWith("size-"))
  const widths = geometry.filter((t) => t.utility.startsWith("w-"))
  const heights = geometry.filter((t) => t.utility.startsWith("h-"))
  if (
    sizes.length > 1 ||
    widths.length > 1 ||
    heights.length > 1 ||
    (sizes.length && (widths.length || heights.length))
  )
    return { reason: "Conflicting dimension utilities; choose a corner group explicitly" }
  if (aspects.length && !heights.length && !sizes.length) return { group: "square" }
  if (geometry.some((t) => !dimension.test(t.utility)))
    return { reason: "Intrinsic or dynamic dimensions; choose a corner group explicitly" }
  if (sizes.length) return { group: "square" }
  if (widths.length === 1 && heights.length === 1) {
    const width = widths[0].utility.slice(2)
    const height = heights[0].utility.slice(2)
    if (aspects.length)
      return { reason: "Aspect ratio combined with fixed dimensions; review the rendered shape" }
    // Compare identical units/tokens only; don't guess rem conversion or Tailwind theme overrides.
    if (width === height) return { group: "square" }
    if (/^\d/.test(width) && /^\d/.test(height)) return { group: "rectangle" }
    if (width.match(/(?:px|rem)\]$/)?.[0] === height.match(/(?:px|rem)\]$/)?.[0])
      return { group: "rectangle" }
  }
  return {
    reason: "Rendered dimensions are unknown; shared defaults or an explicit corner group apply",
  }
}

export function groupRewrite(value, group) {
  return `${value} corner-${group}`
}
