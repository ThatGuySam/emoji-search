import Emojilib from 'emojilib'
import { curatedEditorialAliases } from '../data/curatedEditorialAliases'
import { parseEmojiResult } from './emojiResult'

const shortcuts = new Map([
  ['attach', '📎'], ['shout', '📣'], ['copy', '📋'],
  ['celebrate', '🎉'], ['secure', '🔒'], ['awkward silence', '😶'],
])
const normalize = (text: string) =>
  text.toLowerCase().replace(/[_-]+/g, ' ').trim().replace(/\s+/g, ' ')

const entries = Object.entries(Emojilib).map(([char, terms]) => ({
  char,
  terms: [...terms, ...(curatedEditorialAliases.get(char) ?? [])].map(normalize),
}))

export function instantEmoji(query: string) {
  const key = normalize(query)
  if (!key) return []
  const exact = new Set<string>()
  const shortcut = shortcuts.get(key)
  if (shortcut) exact.add(shortcut)
  const aliases: string[] = []
  const prefixes: string[] = []
  for (const { char, terms } of entries) {
    if (char === key || terms[0] === key) exact.add(char)
    else if (terms.includes(key)) aliases.push(char)
    else if (key.length >= 3 && terms[0]?.startsWith(key)) prefixes.push(char)
  }
  return [...new Set([...exact, ...aliases, ...prefixes])].slice(0, 4)
}

export function appendSemantic(local: string[], semantic: string[]) {
  const seen = new Set(local)
  const results = [...local]
  for (const row of semantic) {
    const { char } = parseEmojiResult(row)
    if (!seen.has(char)) {
      seen.add(char)
      results.push(row)
    }
  }
  return results.slice(0, 20)
}
