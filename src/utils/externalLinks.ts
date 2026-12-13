export function isExternalHref(
  href: string,
  pageUrl: string = window.location.href,
  basePath: string = import.meta.env.BASE_URL,
): boolean {
  let url: URL
  try {
    url = new URL(href, pageUrl)
  } catch {
    return false
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false

  if (url.origin !== new URL(pageUrl).origin) return true

  const base = basePath.endsWith('/') ? basePath : `${basePath}/`
  const insideApp = url.pathname === base.slice(0, -1) || url.pathname.startsWith(base)

  return !insideApp
}

export function openExternalLinksInNewTab(doc: Document = document): () => void {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return

    const link = event.target.closest<HTMLAnchorElement>('a[href]')
    if (!link || link.target || link.hasAttribute('download')) return
    if (!isExternalHref(link.getAttribute('href') ?? '')) return

    link.target = '_blank'

    const rel = new Set(link.rel.split(/\s+/).filter(Boolean))
    rel.add('noopener')
    link.rel = [...rel].join(' ')
  }

  doc.addEventListener('click', onClick, true)

  return () => doc.removeEventListener('click', onClick, true)
}
