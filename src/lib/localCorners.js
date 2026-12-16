import { adaptiveRectangle } from '../../tools/corners/geometry.mjs'
import policy from '../../corners.config.json'

export function installLocalCorners() {
  if (document.documentElement.dataset.cornerProfile !== 'continuous') return
  const selector = '[data-slot="input"], [data-slot="button"]:not(.rounded-full)'
  const observed = new Set()
  const observer = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      if (!target.offsetWidth || !target.offsetHeight) continue
      const { radius } = adaptiveRectangle(target.offsetWidth, target.offsetHeight, policy.rectangleSizing)
      const value = `${radius.toFixed(3)}px`
      if (target.style.getPropertyValue('--fetchmoji-measured-radius') !== value)
        target.style.setProperty('--fetchmoji-measured-radius', value)
    }
  })
  const discover = () => {
    for (const element of document.querySelectorAll(selector)) {
      if (observed.has(element)) continue
      observed.add(element)
      observer.observe(element)
    }
    for (const element of observed) {
      if (element.isConnected && element.matches(selector)) continue
      observer.unobserve(element)
      observed.delete(element)
      element.style.removeProperty('--fetchmoji-measured-radius')
    }
  }
  const mutations = new MutationObserver(discover)
  mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
  discover()
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return
    observer.disconnect()
    mutations.disconnect()
    observed.clear()
  })
}
