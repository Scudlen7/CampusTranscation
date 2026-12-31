import { expect, it } from 'vitest'
import { authSearch } from './redirect'

it('preserves a local destination and ignores invalid sign-in links', () => {
  const redirect = '/?q=高数&campus=闵行校区&page=2'
  expect(authSearch.parse({ redirect })).toEqual({ redirect })
  for (const value of [
    'https://example.org',
    '//example.org',
    '/\\example.org',
    '/sign-in',
    12,
  ]) {
    expect(authSearch.parse({ redirect: value }).redirect).toBeUndefined()
  }
})
