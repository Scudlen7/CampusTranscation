import { expect, it } from 'vitest'
import { listingFilter, pageParam, priceText } from './listing'

it('validates decimal amounts without accepting exponents or fractions of a cent', () => {
  expect(priceText.parse(' 25.80 ')).toBe('25.80')
  for (const price of [
    '',
    '-1',
    '2e3',
    '0.002',
    '1.',
    '999999999',
    'Infinity',
    '0x20',
  ]) {
    expect(priceText.safeParse(price).success).toBe(false)
  }
})
it('keeps each search word and the category as separate filter clauses', () => {
  expect(listingFilter(' 台灯   宿舍 ', 'books')).toEqual([
    '(title ~ "台灯" || description ~ "台灯")',
    '(title ~ "宿舍" || description ~ "宿舍")',
    'category = "books"',
  ])
  expect(listingFilter('a b c d e f g h i j')).toHaveLength(8)
  expect(pageParam.parse(Number.MAX_SAFE_INTEGER)).toBeUndefined()
})
