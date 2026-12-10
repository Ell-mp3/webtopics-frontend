const formatter = new Intl.DateTimeFormat('nl-BE', { dateStyle: 'long' })

export function formatDate(iso: string): string {
  return formatter.format(new Date(iso))
}
