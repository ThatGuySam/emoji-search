// Static checks install a measured contract; layout-dependent pixel values stay in the browser.
export function analyzeRelationships(roots, findings) {
  const output = [...findings]
  const rounded = (box) =>
    /(?:^|\s)(?:rounded(?:-|\s|$)|corner-(?:rectangle|square|pill))/.test(box.value)
  const role = (box) => /(?:^|\s)corner-(?:rectangle|square|pill|control)(?:\s|$)/.test(box.value)
  function rewrite(box, additions, message) {
    if (!box.editable) {
      output.push({
        start: box.start,
        end: box.end,
        kind: "info",
        message: `${message}; composed classes need review`,
      })
      return
    }
    // Preserve existing shape/group fixes within this literal rather than overlapping them.
    let value = box.value
    const local = output.filter((f) => f.edit && f.edit.start >= box.start && f.edit.end <= box.end)
    for (const { edit } of local.sort((a, b) => b.edit.start - a.edit.start))
      value = value.slice(0, edit.start - box.start) + edit.text + value.slice(edit.end - box.start)
    for (const item of local) output.splice(output.indexOf(item), 1)
    for (const token of additions) if (!value.split(/\s+/).includes(token)) value += ` ${token}`
    output.push({
      start: box.start,
      end: box.end,
      kind: "error",
      message,
      edit: { start: box.start, end: box.end, text: value },
    })
  }
  function visit(box) {
    for (const child of box.children) visit(child)
    if (box.independent || box.marker || /corner-nested/.test(box.value)) return
    const input =
      /^(input|textarea|select)$/.test(box.tag) &&
      !["checkbox", "radio", "hidden"].includes(box.inputType)
    const inputWrapper = rounded(box) && box.children.some((c) => c.tag === "input")
    if (
      (input || inputWrapper) &&
      rounded(box) &&
      !role(box) &&
      !findings.some(
        (f) =>
          f.edit &&
          f.edit.start >= box.start &&
          f.edit.end <= box.end &&
          /corner-(?:square|pill)/.test(f.edit.text),
      ) &&
      !/rounded-(?:full|none)|corner-circle/.test(box.value)
    )
      rewrite(
        box,
        ["corner-rectangle"],
        "Apply the rectangle corner profile to the visible input border",
      )
    if (
      !rounded(box) ||
      /corner-(?:pill|circle)|rounded-(?:full|none)/.test(box.value) ||
      !/^(div|section|article|aside|form|a)$/.test(box.tag)
    )
      return
    function candidates(node) {
      return node.children.some((child) => {
        if (child.independent) return false
        if (
          child.tag === "Button" ||
          (rounded(child) &&
            (role(child) ||
              /^(button|input|textarea|img)$/.test(child.tag) ||
              child.children.some((c) => c.tag === "input")))
        )
          return true
        return !rounded(child) && candidates(child)
      })
    }
    if (candidates(box) && !box.value.split(/\s+/).includes("corner-fit-children"))
      rewrite(
        box,
        ["corner-fit-children"],
        "Coordinate nearby child corners using the measured fit-children contract",
      )
  }
  for (const root of roots) visit(root)
  return output
}
