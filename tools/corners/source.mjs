import ts from "typescript"
import { additions, hazard, textPillDefault, tokens } from "./classes.mjs"
import { classifyGroup, groupRewrite } from "./groups.mjs"
import { analyzeNesting, mergeNesting } from "./nesting.mjs"
import { analyzeRelationships } from "./relationships.mjs"

export function analyzeScript(
  source,
  filename = "file.tsx",
  { expression = false, groups = true } = {},
) {
  const prefix = expression ? "const __corner_expression = (" : ""
  const text = expression ? `${prefix}${source});` : source
  const file = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const findings = []
  const seen = new Set()
  const known = new Set()
  const report = (node, kind, message, edit) => {
    const start = node.getStart(file) - prefix.length
    const end = node.end - prefix.length
    if (start < 0 || end > source.length) return
    const key = `${start}:${kind}`
    if (seen.has(key)) return
    seen.add(key)
    findings.push({ start, end, kind, message, ...(edit ? { edit } : {}) })
  }
  // Bind the supported names to actual imports; don't rewrite unrelated functions named cn/cva.
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue
    const mod = statement.moduleSpecifier.text
    const bindings = statement.importClause?.namedBindings
    if (!bindings || !ts.isNamedImports(bindings)) continue
    for (const item of bindings.elements) {
      const imported = item.propertyName?.text ?? item.name.text
      if (
        (mod === "clsx" && imported === "clsx") ||
        (mod === "tailwind-merge" && imported === "twMerge") ||
        (mod === "class-variance-authority" && imported === "cva") ||
        (/^(?:@\/lib\/utils|(?:\.\.\/)+lib\/utils|\.\/lib\/utils)$/.test(mod) && imported === "cn")
      )
        known.add(item.name.text)
    }
    if (mod === "clsx" && statement.importClause?.name) known.add(statement.importClause.name.text)
  }
  function literal(node) {
    return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)
  }
  function supported(node) {
    return (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      known.has(node.expression.text)
    )
  }
  // A same-named parameter/local declaration makes import-only reasoning uncertain.
  function rejectShadowed(node) {
    if (
      (ts.isParameter(node) || ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node)) &&
      node.name &&
      ts.isIdentifier(node.name)
    )
      known.delete(node.name.text)
    ts.forEachChild(node, rejectShadowed)
  }
  rejectShadowed(file)
  function collect(node, definite = true, list = [], unknown = []) {
    if (!node) return { list, unknown }
    if (literal(node)) list.push({ node, value: node.text, definite })
    else if (ts.isParenthesizedExpression(node)) collect(node.expression, definite, list, unknown)
    else if (ts.isArrayLiteralExpression(node))
      for (const child of node.elements) collect(child, definite, list, unknown)
    else if (ts.isConditionalExpression(node)) {
      collect(node.whenTrue, false, list, unknown)
      collect(node.whenFalse, false, list, unknown)
    } else if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    )
      collect(node.right, false, list, unknown)
    else if (supported(node)) {
      const name = node.expression.text
      const isCva = name === "cva" || knownCva.has(name)
      if (isCva) {
        collect(node.arguments[0], definite, list, unknown)
        const config = node.arguments[1]
        if (config && ts.isObjectLiteralExpression(config)) {
          for (const prop of config.properties) {
            if (
              ts.isPropertyAssignment(prop) &&
              prop.name.getText(file) === "variants" &&
              ts.isObjectLiteralExpression(prop.initializer)
            ) {
              for (const variant of prop.initializer.properties) {
                if (
                  !ts.isPropertyAssignment(variant) ||
                  !ts.isObjectLiteralExpression(variant.initializer)
                ) {
                  unknown.push(variant)
                  continue
                }
                for (const option of variant.initializer.properties) {
                  if (ts.isPropertyAssignment(option))
                    collect(option.initializer, false, list, unknown)
                }
              }
            } else if (
              ts.isPropertyAssignment(prop) &&
              prop.name.getText(file) === "compoundVariants"
            )
              unknown.push(prop)
          }
        } else if (config) unknown.push(config)
      } else for (const arg of node.arguments) collect(arg, definite, list, unknown)
    } else if (ts.isObjectLiteralExpression(node)) {
      for (const prop of node.properties) {
        if (ts.isPropertyAssignment(prop) && ts.isStringLiteral(prop.name))
          collect(prop.name, false, list, unknown)
        else unknown.push(prop)
      }
    } else if (
      node.kind !== ts.SyntaxKind.NullKeyword &&
      node.kind !== ts.SyntaxKind.FalseKeyword &&
      node.kind !== ts.SyntaxKind.TrueKeyword &&
      !ts.isNumericLiteral(node)
    )
      unknown.push(node)
    return { list, unknown }
  }
  const knownCva = new Set()
  for (const statement of file.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== "class-variance-authority"
    )
      continue
    const bindings = statement.importClause?.namedBindings
    if (bindings && ts.isNamedImports(bindings))
      for (const item of bindings.elements)
        if ((item.propertyName?.text ?? item.name.text) === "cva") knownCva.add(item.name.text)
  }
  function classes(node, protectFull = false) {
    if (node && ts.isParenthesizedExpression(node)) return classes(node.expression, protectFull)
    // Top-level alternatives never coexist, so an unknown branch cannot invalidate a proven sibling.
    if (node && ts.isConditionalExpression(node)) {
      classes(node.whenTrue, protectFull)
      classes(node.whenFalse, protectFull)
      return
    }
    if (
      node &&
      ts.isBinaryExpression(node) &&
      [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(
        node.operatorToken.kind,
      )
    ) {
      classes(node.left, protectFull)
      classes(node.right, protectFull)
      return
    }
    const { list, unknown } = collect(node)
    // Group only when the complete local composition is unconditional and literal.
    // Caller classes, variants and spreads may change the aspect ratio.
    if (
      groups &&
      !unknown.length &&
      list.length &&
      list.every(
        (item) =>
          item.definite ||
          !tokens(item.value).some((t) =>
            /^(?:size-|w-|h-|min-|max-|aspect-|rounded|corner-|\[)/.test(t.utility),
          ),
      )
    ) {
      const combined = list
        .filter((item) => item.definite)
        .map((item) => item.value)
        .join(" ")
      const classification = classifyGroup(combined)
      const owner = list.find(
        (item) => item.definite && /(?:^|\s)rounded(?:-|\s|$)/.test(item.value),
      )
      const ownedPill =
        combined.includes("rounded-[var(--radius-pill)]") &&
        combined.includes("[corner-shape:var(--corner-pill)]")
      if (classification.group && owner && (!hazard(combined) || ownedPill)) {
        const raw = owner.node.getText(file)
        if (raw.slice(1, -1) === owner.value) {
          const missing = ownedPill ? [] : additions(owner.value, tokens(combined), protectFull)
          report(owner.node, "error", `Use the ${classification.group} corner group`, {
            start: owner.node.getStart(file) + 1 - prefix.length,
            end: owner.node.end - prefix.length - 1,
            text: groupRewrite([owner.value, ...missing].join(" "), classification.group),
          })
          return
        }
      }
      if (classification.reason) report(node, "info", classification.reason)
    }
    const conflict = hazard(list.map((item) => item.value).join(" "))
    if (conflict) {
      report(node, "info", `${conflict}; left unchanged`)
      return
    }
    // Unknown caller-provided className is normal: fix local defaults, report the unproven caller separately.
    const opaque = unknown.filter((item) => !(ts.isIdentifier(item) && item.text === "className"))
    const reason = conflict ?? (opaque.length ? "dynamic or unsupported class composition" : null)
    const inherited = list.filter((item) => item.definite).flatMap((item) => tokens(item.value))
    for (const item of list) {
      if (
        protectFull === "text-pill" &&
        !reason &&
        item.node.getText(file).slice(1, -1) === item.value
      ) {
        const next = textPillDefault(item.value)
        if (next !== item.value) {
          report(item.node, "error", "Use the bounded text-pill default", {
            start: item.node.getStart(file) + 1 - prefix.length,
            end: item.node.end - prefix.length - 1,
            text: next,
          })
          continue
        }
      }
      if (/\[border-(?:[a-z]+-)*radius:|\[(?:all|corner):/.test(item.value))
        report(item.node, "info", "Arbitrary CSS radius/shorthand; left unchanged")
      const missing = additions(item.value, inherited, protectFull)
      if (!missing.length) continue
      if (reason) {
        report(item.node, "info", `${reason}; left unchanged`)
        continue
      }
      const raw = item.node.getText(file)
      if (raw.slice(1, -1) !== item.value) {
        report(item.node, "info", "escaped/entity-encoded class string; left unchanged")
        continue
      }
      const insertAt = item.node.end - prefix.length - 1
      report(item.node, "error", `Add ${missing.join(" ")}`, {
        start: insertAt,
        end: insertAt,
        text: ` ${missing.join(" ")}`,
      })
      if (item.definite) inherited.push(...tokens(missing.join(" ")))
    }
    for (const item of unknown)
      report(
        item,
        "info",
        "Unresolved class composition; check caller/shared defaults if it sets a radius",
      )
  }
  function inlineStyle(node) {
    if (!ts.isObjectLiteralExpression(node)) {
      report(node, "info", "Dynamic inline style; left unchanged")
      return
    }
    const radius = node.properties.filter(
      (p) => ts.isPropertyAssignment(p) && /^border(?:[A-Z]\w*)?Radius$/.test(p.name.getText(file)),
    )
    if (!radius.length) return
    const ownShape = node.properties.find(
      (p) => ts.isPropertyAssignment(p) && p.name.getText(file) === "cornerShape",
    )
    if (
      ownShape &&
      literal(ownShape.initializer) &&
      ["squircle", "superellipse(2)"].includes(ownShape.initializer.text) &&
      !node.properties.some(
        (p) =>
          ts.isSpreadAssignment(p) ||
          (p !== ownShape &&
            ts.isPropertyAssignment(p) &&
            /corner.*Shape|^all$/.test(p.name.getText(file))),
      )
    )
      return
    if (
      node.properties.some(
        (p) =>
          ts.isSpreadAssignment(p) ||
          (ts.isPropertyAssignment(p) && /corner.*Shape/.test(p.name.getText(file))),
      )
    ) {
      report(node, "info", "Inline radius has a spread or shape override; left unchanged")
      return
    }
    const nonzero = radius.some((p) => {
      const value = p.initializer
      return !(
        (ts.isNumericLiteral(value) && value.text === "0") ||
        (literal(value) && /^(?:0(?:px|rem|em|%)?\s*)+$/.test(value.text))
      )
    })
    if (!nonzero) return
    if (radius.some((p) => !literal(p.initializer) && !ts.isNumericLiteral(p.initializer))) {
      report(node, "info", "Dynamic inline radius; left unchanged")
      return
    }
    if (radius.some((p) => literal(p.initializer) && /50%|999/.test(p.initializer.text))) {
      report(node, "info", "Possible inline circle/pill; left unchanged")
      return
    }
    const close = node.end - prefix.length - 1
    const comma = node.properties.hasTrailingComma ? "" : ","
    report(node, "error", "Add inline cornerShape", {
      start: close,
      end: close,
      text: `${comma} cornerShape: "squircle" `,
    })
  }
  function walk(node) {
    if (
      (literal(node) || ts.isTemplateExpression(node)) &&
      /border-(?:[a-z]+-)*radius\s*:/.test(node.getText(file))
    )
      report(node, "info", "Embedded CSS radius; left unchanged")
    if (ts.isJsxAttribute(node)) {
      const name = node.name.getText(file)
      const value = node.initializer
      if (["class", "className"].includes(name) && value) {
        const opening = node.parent.parent
        const tag = opening.tagName.getText(file)
        const component = /^[A-Z]/.test(tag)
        const icon = opening.attributes.properties.some(
          (prop) =>
            ts.isJsxAttribute(prop) &&
            prop.name.getText(file) === "size" &&
            prop.initializer &&
            ts.isStringLiteral(prop.initializer) &&
            prop.initializer.text === "icon",
        )
        const textButton =
          tag === "Button" &&
          !icon &&
          !opening.attributes.properties.some(ts.isJsxSpreadAttribute) &&
          ts.isJsxElement(opening.parent) &&
          opening.parent.children.some((child) => ts.isJsxText(child) && child.text.trim())
        classes(
          ts.isJsxExpression(value) ? value.expression : value,
          textButton ? "text-pill" : component,
        )
      } else if (name === "style" && value && ts.isJsxExpression(value) && value.expression)
        inlineStyle(value.expression)
    }
    if (supported(node) && knownCva.has(node.expression.text)) classes(node)
    ts.forEachChild(node, walk)
  }
  if (file.parseDiagnostics.length)
    return [
      {
        start: 0,
        end: source.length,
        kind: "info",
        message: "Parser could not prove this source; left unchanged",
      },
    ]
  if (expression) {
    const statement = file.statements[0]
    classes(statement.declarationList.declarations[0].initializer.expression)
  } else walk(file)
  if (!groups || expression) return findings
  const roots = []
  function nesting(node, ancestors = []) {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node
      const attrs = opening.attributes.properties
      const attr = (name) =>
        attrs.find((a) => ts.isJsxAttribute(a) && a.name.getText(file) === name)
      const classAttr = attr("className") ?? attr("class")
      const value = classAttr?.initializer
      const isLiteral =
        value && ts.isStringLiteral(value) && value.getText(file).slice(1, -1) === value.text
      const children = ts.isJsxElement(node)
        ? node.children.filter(
            (child) =>
              !(ts.isJsxText(child) && !child.text.trim()) &&
              !(ts.isJsxExpression(child) && !child.expression),
          )
        : []
      const box = {
        value: isLiteral ? value.text : "",
        tag: opening.tagName.getText(file),
        editable:
          isLiteral &&
          !attrs.some(ts.isJsxSpreadAttribute) &&
          attrs.filter(
            (a) => ts.isJsxAttribute(a) && ["class", "className"].includes(a.name.getText(file)),
          ).length === 1,
        inputType:
          attr("type")?.initializer && ts.isStringLiteral(attr("type").initializer)
            ? attr("type").initializer.text
            : "",
        start: isLiteral ? value.getStart(file) + 1 : opening.getStart(file),
        end: isLiteral ? value.end - 1 : opening.end,
        safe:
          isLiteral &&
          attrs.filter(
            (a) => ts.isJsxAttribute(a) && ["class", "className"].includes(a.name.getText(file)),
          ).length === 1 &&
          attrs.every(
            (a) =>
              ts.isJsxAttribute(a) &&
              a.name.getText(file) !== "style" &&
              (!a.initializer || ts.isStringLiteral(a.initializer)),
          ),
        native: /^(div|section|article|aside|main|nav|header|footer)$/.test(
          opening.tagName.getText(file),
        ),
        marker: Boolean(attr("data-corner-nest")) && !attr("data-corner-nest").initializer,
        independent: Boolean(attr("data-corner-independent")),
        sole:
          children.length === 1 &&
          (ts.isJsxElement(children[0]) || ts.isJsxSelfClosingElement(children[0])),
        children: [],
      }
      if (ancestors.length) ancestors.at(-1).children.push(box)
      else roots.push(box)
      for (const child of children) nesting(child, [...ancestors, box])
      return
    }
    ts.forEachChild(node, (child) => nesting(child, ancestors))
  }
  nesting(file)
  return analyzeRelationships(roots, mergeNesting(findings, analyzeNesting(roots)))
}

export function applyEdits(source, findings) {
  const edits = [
    ...new Map(
      findings.filter((f) => f.edit).map((f) => [`${f.edit.start}:${f.edit.end}`, f.edit]),
    ).values(),
  ].sort((a, b) => b.start - a.start)
  let boundary = source.length + 1
  for (const edit of edits) {
    if (edit.end > boundary) throw new Error("Overlapping corner edits")
    source = source.slice(0, edit.start) + edit.text + source.slice(edit.end)
    boundary = edit.start
  }
  return source
}
