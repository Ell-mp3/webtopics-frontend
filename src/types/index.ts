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

export type WebmentionType = 'like' | 'repost' | 'reply' | 'mention'

export interface Webmention {
  id: number
  type: WebmentionType
  source: string
  target: string
  author: {
    name: string | null
    url: string | null
    photo: string | null
  }
  content: string | null
  published_at: string | null
  received_at: string
  post?: {
    title: string
    slug: string
    url: string
  }
}

export interface WebmentionGroups {
  counts: {
    likes: number
    reposts: number
    replies: number
    mentions: number
  }
  likes: Webmention[]
  reposts: Webmention[]
  replies: Webmention[]
  mentions: Webmention[]
}

export interface PostRef {
  title: string
  slug: string
  url: string
}

export interface SentWebmention {
  id: number
  target: string
  endpoint: string | null
  status: string
  http_status: number | null
  sent_at: string | null
  post?: PostRef
}

export interface PostDetail extends Post {
  content_html: string
  webmentions: WebmentionGroups
}

export interface FeedSource {
  id: number
  title: string
  url: string
  site_url: string | null
}

export interface ReaderItem {
  title: string
  url: string
  published_at: string | null
  summary: string
  source: string
  source_url: string
}

export interface ReaderResponse {
  sources: FeedSource[]
  items: ReaderItem[]
  errors: { source: string; url: string }[]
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

export interface SparqlQuery {
  name: string
  title: string
  query: string
}

export interface SparqlResult extends SparqlQuery {
  vars: string[]
  rows: Record<string, string | undefined>[]
  count: number
}

export interface PlacePostProperties {
  title: string
  slug: string
  summary: string | null
  url: string
  published_at: string | null
  category: string | null
  place: string
  wikidata_id: string | null
}

export interface PlacesGeoJson {
  type: 'FeatureCollection'
  features: {
    type: 'Feature'
    id: number
    geometry: { type: 'Point'; coordinates: [number, number] }
    properties: PlacePostProperties
  }[]
}
export interface PostImage {
  url: string
  alt: string
}

export interface Post {
  id: number
  slug: string
  title: string
  summary: string | null
  content_html?: string
  published_at: string | null
  url: string
  image: PostImage | null
  category?: CategoryRef
  place?: Place | null
}
