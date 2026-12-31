import { expect, it } from 'vitest'
import { marketSearchSchema } from './api'

it('normalizes numeric search parameters, bounds and malformed filters', () => {
  expect(
    marketSearchSchema.parse({ q: 1024, min: 0, max: '19.90', page: 2 })
  ).toEqual({ q: '1024', min: '0', max: '19.90', page: 2 })
  expect(
    marketSearchSchema.parse({
      q: [],
      cat: 123,
      campus: '无',
      cond: '不明',
      sort: 'none',
      page: -1,
      min: '-2',
      max: 'NaN',
    })
  ).toEqual({})
})
