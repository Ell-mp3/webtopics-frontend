export interface CategoryRef {
  name: string
  slug: string
}

export interface Category extends CategoryRef {
  id: number
  posts_count: number
}

export interface Place {
  id: number
  name: string
  lat: number
  lng: number
  wikidata_id: string | null
}

export interface Post {
  id: number
  slug: string
  title: string
  summary: string | null
  content_html?: string
  published_at: string | null
  url: string
  category?: CategoryRef
  place?: Place | null
}

export interface Paginated<T> {
  data: T[]
  links: {
    first: string | null
    last: string | null
    prev: string | null
    next: string | null
  }
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}
