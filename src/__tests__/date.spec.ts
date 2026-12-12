import { describe, expect, it } from 'vitest'
import { formatDate } from '@/utils/date'

describe('formatDate', () => {
  it('formats an ISO date in Dutch (Belgium)', () => {
    expect(formatDate('2026-12-12T12:00:00+00:00')).toBe('12 december 2026')
  })
})
