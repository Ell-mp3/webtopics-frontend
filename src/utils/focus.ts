const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

const isVisible = (el: HTMLElement) => el.getClientRects().length > 0

export function focusableElements(
  visible: (el: HTMLElement) => boolean = isVisible,
): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => visible(el) && !el.closest('[inert], [aria-hidden="true"], [data-gesture-skip]'),
  )
}

export function moveFocus(
  direction: 1 | -1,
  visible: (el: HTMLElement) => boolean = isVisible,
): HTMLElement | null {
  const elements = focusableElements(visible)
  if (!elements.length) return null

  const current = elements.indexOf(document.activeElement as HTMLElement)
  const nextIndex =
    current === -1
      ? direction === 1
        ? 0
        : elements.length - 1
      : (current + direction + elements.length) % elements.length

  const next = elements[nextIndex]!
  next.focus()

  if (typeof next.scrollIntoView === 'function') {
    next.scrollIntoView({ block: 'nearest' })
  }

  return next
}

export function activateFocused(): boolean {
  const el = document.activeElement
  if (!(el instanceof HTMLElement) || el === document.body) return false
  el.click()
  return true
}
