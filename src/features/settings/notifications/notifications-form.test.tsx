import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { pb } from '@/lib/pb'
import { NotificationsForm } from './notifications-form'

vi.mock('@tanstack/react-router', () => ({ Link: () => null }))

const account = {
  id: 'test-account',
  collectionId: '_pb_users_auth_',
  collectionName: 'users',
  muteWishMatch: false,
  muteOrderUpdate: false,
}

beforeEach(() => pb.authStore.save('test-token', account))
afterEach(() => {
  pb.authStore.clear()
  vi.restoreAllMocks()
})

it('keeps a saved preference without requesting another auth refresh', async () => {
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'PATCH'
          ? Response.json({ ...account, muteOrderUpdate: true })
          : Response.json(
              { message: 'No further request expected' },
              { status: 503 }
            )
      )
    )
  const screen = await render(<NotificationsForm />)
  const toggle = screen.getByRole('switch', { name: '交易与留言提醒' })

  await toggle.click()

  await expect.element(toggle).toBeEnabled()
  await expect.element(toggle).not.toBeChecked()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({
    muteOrderUpdate: true,
  })
  expect(pb.authStore.record?.muteOrderUpdate).toBe(true)
})

it('restores the previous switch state when saving fails', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    Response.json({ message: 'Save failed' }, { status: 403 })
  )
  const screen = await render(<NotificationsForm />)
  const toggle = screen.getByRole('switch', { name: '许愿匹配提醒' })

  await toggle.click()

  await expect.element(toggle).toBeEnabled()
  await expect.element(toggle).toBeChecked()
  expect(pb.authStore.record?.muteWishMatch).toBe(false)
})
