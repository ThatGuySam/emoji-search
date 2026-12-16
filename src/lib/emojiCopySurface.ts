import {
  buildEmojiCopyMessage,
  copyEmojiToClipboard,
} from './copyEmoji'
import { recordRecentEmoji } from './recentEmojis'

const ROOT_SELECTOR = '[data-emoji-copy-root]'
const BUTTON_SELECTOR = '[data-copy-emoji]'
const TOAST_SELECTOR = '[data-emoji-copy-toast]'

type CopyRoot = HTMLElement & {
  pendingCopy?: { button: HTMLElement; copied?: boolean }
}

function bindRoot(root: CopyRoot) {
  if (root.dataset.copyBound === 'true') {
    return
  }

  root.dataset.copyBound = 'true'

  const toast = root.querySelector<HTMLElement>(
    TOAST_SELECTOR,
  )
  let toastTimer: number | null = null

  let attempt = 0
  const copy = async (button: HTMLElement, earlyResult?: boolean) => {
    delete root.pendingCopy
    const char = button.dataset.copyEmoji ?? ''
    const name = button.dataset.copyName ?? 'emoji'
    if (!char) {
      return
    }

    const id = ++attempt
    const copied = earlyResult ?? await copyEmojiToClipboard(char)

    if (id !== attempt) return
    if (copied) {
      recordRecentEmoji({ char, name })
    }

    if (!toast) {
      return
    }

    if (toastTimer != null) window.clearTimeout(toastTimer)
    toast.dataset.active = 'true'
    toast.style.pointerEvents = copied ? 'none' : 'auto'
    if (!copied) {
      const glyph = document.createElement('strong')
      glyph.textContent = char
      glyph.style.userSelect = 'all'
      const retry = document.createElement('button')
      retry.textContent = 'Retry'
      retry.className = 'underline p-2'
      retry.onclick = () => button.click()
      const dismiss = document.createElement('button')
      dismiss.textContent = 'Close'
      dismiss.className = 'p-2'
      dismiss.onclick = () => {
        toast.replaceChildren()
        toast.dataset.active = 'false'
        toast.style.pointerEvents = 'none'
        button.focus()
      }
      toast.replaceChildren('Couldn’t copy ', glyph, ' ', retry, dismiss)
      return
    }
    toast.textContent = buildEmojiCopyMessage({
      char,
      name,
    })


    toastTimer = window.setTimeout(() => {
      toast.dataset.active = 'false'
    }, 1200)
  }

  const finishEarlyCopy = () => {
    const pending = root.pendingCopy
    if (pending?.copied !== undefined) void copy(pending.button, pending.copied)
  }
  root.addEventListener('early-copy', finishEarlyCopy)
  finishEarlyCopy()

  root.addEventListener('click', (event) => {
    const target = event.target
    if (!(target instanceof HTMLElement)) {
      return
    }

    const button = target.closest<HTMLElement>(
      BUTTON_SELECTOR,
    )
    if (!button || !root.contains(button)) {
      return
    }

    void copy(button)
  })
}

export function bindEmojiCopySurface(
  root: ParentNode = document,
) {
  root
    .querySelectorAll<HTMLElement>(ROOT_SELECTOR)
    .forEach(bindRoot)
}
