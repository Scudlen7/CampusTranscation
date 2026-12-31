import { expect, it, vi, afterEach } from 'vitest'
import { timeAgo, formatPrice, pbFileUrl } from './pb'

afterEach(() => {
  vi.useRealTimers()
})
it('shows recent and older dates without a zero-year gap', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-31T00:00:00Z'))
  expect(timeAgo('2026-01-02 00:00:00.000Z')).toBe('11个月前')
  expect(timeAgo('2025-12-31 00:00:00.000Z')).toBe('1年前')
  expect(timeAgo('')).toBe('')
})
it('keeps cents and uses Chinese thousands separators', () => {
  expect(formatPrice(1000.05)).toBe('¥1,000.05')
  expect(formatPrice(35)).toBe('¥35')
})

it('uses small originals for listing cards while retaining small thumbnails and legacy fallbacks', () => {
  const listing = { id: '123', collectionName: 'items' }
  const url = (name: string, thumb = '600x600f') =>
    pbFileUrl(listing, name, { thumb })
  expect(url('compact_book_abc.webp')).not.toContain('thumb=')
  expect(url('compact_book_abc.webp', '80x80')).toContain('thumb=80x80')
  expect(url('old.webp')).toContain('thumb=600x600f')
  expect(url('book.png')).toContain('thumb=600x600f')
})
