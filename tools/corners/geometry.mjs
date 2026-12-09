const clamp = (value, low, high) => Math.min(high, Math.max(low, value))

// Proposed design policy for reviewed rectangle intent, not an Apple formula.
export function adaptiveRectangle(width, height, level = "balanced") {
  if (![width, height].every((v) => Number.isFinite(v) && v > 0))
    throw new RangeError("Rectangle dimensions must be positive finite numbers")
  const levels = { subtle: [0.32, 16, 1.5], balanced: [0.4, 20, 1.7], expressive: [0.46, 24, 1.9] }
  if (!Object.hasOwn(levels, level)) throw new RangeError("Unknown rectangle level")
  const [fraction, cap, k] = levels[level]
  const short = Math.min(width, height)
  const ratio = Math.max(width, height) / short
  const wide = clamp((ratio - 1) / 3, 0, 1)
  return {
    radius: Math.min(cap, short * (fraction - 0.06 * wide), short * 0.5),
    k: k - 0.25 * wide,
  }
}

// Match the axes and diagonal of a normal-offset corner using another superellipse.
// This is a bounded fit, not the exact parallel contour between those constraints.
export function insetCorner(radius, k, inset) {
  if (![radius, k, inset].every(Number.isFinite) || radius < 0 || inset < 0 || k < 1 || k > 3)
    throw new RangeError("Expected nonnegative dimensions and convex K between 1 and 3")
  const innerRadius = Math.max(0, radius - inset)
  if (!innerRadius) return { radius: 0, k, limited: false }
  if (!inset || k === 1) return { radius: innerRadius, k, limited: false }
  const diagonal = radius * (1 - 2 ** (-1 / 2 ** k)) - inset * (1 - Math.SQRT1_2)
  if (diagonal <= 0) return { radius: innerRadius, k: 3, limited: true }
  const power = -Math.LN2 / Math.log(1 - diagonal / innerRadius)
  const fitted = Math.log2(power)
  return { radius: innerRadius, k: clamp(fitted, 1, 3), limited: fitted > 3 || fitted < 1 }
}

// Invert the bounded inset fit: preserve the child's selected profile and grow the parent.
export function outsetCorner(radius, k, inset) {
  if (![radius, k, inset].every(Number.isFinite) || radius < 0 || inset < 0 || k < 1 || k > 3)
    throw new RangeError("Expected nonnegative dimensions and convex K between 1 and 3")
  const outerRadius = radius + inset
  if (!outerRadius) return { radius: 0, k, limited: false }
  const diagonal = radius * (1 - 2 ** (-1 / 2 ** k)) + inset * (1 - Math.SQRT1_2)
  const fitted = Math.log2(-Math.LN2 / Math.log(1 - diagonal / outerRadius))
  return { radius: outerRadius, k: clamp(fitted, 1, 3), limited: fitted < 1 || fitted > 3 }
}
