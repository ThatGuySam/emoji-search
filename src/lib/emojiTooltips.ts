/** Floating names share one body-level tooltip, outside scrollable grids. */
export function bindEmojiTooltips() {
  const tooltip = document.createElement('div')
  tooltip.className = 'emoji-tooltip'
  // Copy buttons already expose the full emoji name to assistive technology.
  tooltip.setAttribute('aria-hidden', 'true')
  tooltip.hidden = true
  document.body.append(tooltip)
  let anchor: HTMLElement | null = null

  const hide = () => {
    tooltip.hidden = true
    anchor = null
  }
  const findButton = (target: EventTarget | null) =>
    target instanceof Element
      ? target.closest<HTMLElement>('[data-emoji-tooltip]')
      : null

  const show = (button: HTMLElement) => {
    anchor = button
    tooltip.textContent = button.dataset.emojiTooltip ?? ''
    tooltip.hidden = false
    const box = button.getBoundingClientRect()
    const { width, height } = tooltip.getBoundingClientRect()
    const left = Math.max(12, Math.min(
      box.left + box.width / 2 - width / 2,
      window.innerWidth - width - 12,
    ))
    const top = box.bottom + 8 + height <= window.innerHeight - 8
      ? box.bottom + 8
      : Math.max(8, box.top - height - 8)
    tooltip.style.left = `${left}px`
    tooltip.style.top = `${top}px`
  }
  const onPointerOver = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    const button = findButton(event.target)
    if (button && button !== anchor) show(button)
  }
  const onPointerOut = (event: PointerEvent) => {
    if (anchor && findButton(event.relatedTarget) === anchor) return
    if (anchor && findButton(event.target) === anchor) hide()
  }
  const onFocusIn = (event: FocusEvent) => {
    const button = findButton(event.target)
    if (button?.matches(':focus-visible')) show(button)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') hide()
  }

  document.addEventListener('pointerover', onPointerOver)
  document.addEventListener('pointerout', onPointerOut)
  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('focusout', hide)
  document.addEventListener('pointerdown', hide)
  document.addEventListener('click', hide)
  document.addEventListener('input', hide)
  document.addEventListener('keydown', onKeyDown)
  document.addEventListener('scroll', hide, true)
  window.addEventListener('resize', hide)
  window.addEventListener('blur', hide)

  return () => {
    hide()
    tooltip.remove()
    document.removeEventListener('pointerover', onPointerOver)
    document.removeEventListener('pointerout', onPointerOut)
    document.removeEventListener('focusin', onFocusIn)
    document.removeEventListener('focusout', hide)
    document.removeEventListener('pointerdown', hide)
    document.removeEventListener('click', hide)
    document.removeEventListener('input', hide)
    document.removeEventListener('keydown', onKeyDown)
    document.removeEventListener('scroll', hide, true)
    window.removeEventListener('resize', hide)
    window.removeEventListener('blur', hide)
  }
}
