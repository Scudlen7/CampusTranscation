import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { hasActiveSession, watchSessionExpiration } from './auth-session'
import { pb } from './pb'

const account = {
  id: 'test-user',
  collectionId: 'users',
  collectionName: 'users',
}
const now = 1_800_000_000_000
let stopWatching: (() => void) | undefined

function saveSession(exp: number, refreshable = false) {
  const payload = btoa(JSON.stringify({ exp: exp / 1000, refreshable }))
  pb.authStore.save(`e30.${payload}.test`, account)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(now)
})

afterEach(() => {
  stopWatching?.()
  pb.authStore.clear()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('clears a legacy session when reopening the app', () => {
  saveSession(now + 60_000, true)
  expect(hasActiveSession()).toBe(false)
  stopWatching = watchSessionExpiration()
  expect(pb.authStore.record).toBeNull()
})

it('clears an open session at its deadline even after a profile update', () => {
  stopWatching = watchSessionExpiration()
  saveSession(now + 60_000)
  vi.advanceTimersByTime(30_000)
  pb.authStore.save(pb.authStore.token, { ...account, nickname: '新昵称' })
  vi.advanceTimersByTime(29_999)
  expect(hasActiveSession()).toBe(true)
  vi.advanceTimersByTime(1)
  expect(pb.authStore.token).toBe('')
})

it('clears an expired session when a suspended tab becomes visible', () => {
  saveSession(now + 60_000)
  stopWatching = watchSessionExpiration()
  vi.setSystemTime(now + 120_000)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(pb.authStore.record).toBeNull()
})

it('only clears the session that sent an unauthorized request', async () => {
  vi.spyOn(window, 'fetch').mockImplementation(async () => {
    return Response.json({}, { status: 401 })
  })
  saveSession(now + 60_000)
  const oldRequest = pb.send('/api/test', {})
  saveSession(now + 120_000)

  await expect(oldRequest).rejects.toMatchObject({ status: 401 })
  expect(hasActiveSession()).toBe(true)

  await expect(pb.send('/api/test', {})).rejects.toMatchObject({ status: 401 })
  expect(pb.authStore.record).toBeNull()
})
