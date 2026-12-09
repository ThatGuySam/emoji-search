const approved = new Set([
  "[corner-shape:squircle]",
  "[corner-shape:superellipse(2)]",
  "[corner-shape:superellipse(1.6)]",
])

export function tokens(value) {
  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((raw) => {
      let depth = 0
      let split = -1
      for (let i = 0; i < raw.length; i++) {
        if (raw[i] === "\\") {
          i++
          continue
        }
        if (raw[i] === "[" || raw[i] === "(") depth++
        if (raw[i] === "]" || raw[i] === ")") depth--
        if (raw[i] === ":" && depth === 0) split = i
      }
      return {
        raw,
        scope: raw.slice(0, split + 1),
        utility: raw.slice(split + 1).replace(/^!|!$/g, ""),
      }
    })
}

export function isRadius(token) {
  return /^rounded(?:$|-(?:(?:[trblse]|[tb][lr]|[se][se])(?:-|$))?(?:[\w.-]+|\[.+\]|\(.+\))$)/.test(
    token.utility,
  )
}

export function exempt(token) {
  return /(?:^rounded|-[trblse]|-[tb][lr]|-[se][se])-(?:none|full|0|\[0(?:px|rem|em|%)?\])$/.test(
    token.utility,
  )
}

export function shape(token) {
  return approved.has(token.utility)
}

export function textPillDefault(value) {
  const list = tokens(value)
  // A fixed square with full rounding may be a letter/avatar circle, even inside Button.
  const widths = list.filter((t) => t.scope === "" && t.utility.startsWith("w-"))
  const heights = list.filter((t) => t.scope === "" && t.utility.startsWith("h-"))
  if (
    list.some((t) => t.utility.startsWith("size-") || t.utility === "aspect-square") ||
    (widths.length === 1 &&
      heights.length === 1 &&
      widths[0].utility.slice(2) === heights[0].utility.slice(2))
  )
    return value
  if (!list.some((token) => token.scope === "" && token.utility === "rounded-full")) return value
  if (list.some((token) => isRadius(token) && token.utility !== "rounded-full")) return value
  return [
    ...list
      .filter((token) => !(token.scope === "" && token.utility.startsWith("[corner-shape:")))
      .map((token) =>
        token.scope === "" && token.utility === "rounded-full"
          ? "rounded-[var(--radius-pill)]"
          : token.raw,
      ),
    "[corner-shape:var(--corner-pill)]",
    "corner-pill",
  ].join(" ")
}

function sameElement(scope) {
  // Arbitrary selectors and pseudo-elements can target another box. Only exact scope proves coverage.
  return (
    !scope.includes("[") &&
    !scope.includes("*") &&
    !/(?:^|:)(?:before|after|first-letter|first-line|marker|placeholder|file):/.test(scope)
  )
}

export function covers(shapeToken, radius) {
  return (
    shape(shapeToken) &&
    (shapeToken.scope === radius.scope || (shapeToken.scope === "" && sameElement(radius.scope)))
  )
}

export function additions(value, inherited = [], protectFull = false) {
  const all = [...tokens(value), ...inherited]
  const missing = tokens(value).filter(
    (t) => isRadius(t) && !exempt(t) && !all.some((s) => covers(s, t)),
  )
  const circles = protectFull
    ? tokens(value).filter(
        (t) =>
          isRadius(t) &&
          t.utility.endsWith("-full") &&
          !all.some((s) => s.scope === t.scope && s.utility === "[corner-shape:round]"),
      )
    : []
  return [
    ...new Set([
      ...missing.map((t) => `${t.scope}[corner-shape:squircle]`),
      ...circles.map((t) => `${t.scope}[corner-shape:round]`),
    ]),
  ]
}

export function hazard(value) {
  const list = tokens(value)
  if (
    list.some(
      (t) =>
        isRadius(t) &&
        !exempt(t) &&
        (/var\(|calc\(|%|999/.test(t.utility) || t.utility.includes("-(")),
    )
  )
    return "dynamic or possible circle/pill radius"
  if (
    list.some(
      (t) =>
        /(?:corner-.*shape|cornerShape|border-radius):/.test(t.utility) &&
        !shape(t) &&
        !(
          t.utility === "[corner-shape:round]" &&
          list.some((r) => r.scope === t.scope && isRadius(r) && r.utility.endsWith("-full")) &&
          !list.some((r) => r.scope === t.scope && isRadius(r) && !exempt(r))
        ),
    )
  )
    return "explicit or unrecognized corner override"
  if (
    list.some((t) => isRadius(t) && t.utility.endsWith("-full")) &&
    list.some((t) => isRadius(t) && !exempt(t))
  )
    return "mixed ordinary radii and intentional circles/pills"
  return null
}
