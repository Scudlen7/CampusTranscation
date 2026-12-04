import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { pb } from '@/lib/pb'
import { NotificationsBell } from './notifications-bell'

const navigate = vi.hoisted(() => vi.fn())
vi.mock('@tanstack/react-router', () => ({
  Link: () => null,
  useNavigate: () => navigate,
}))

afterEach(() => {
  pb.authStore.clear()
  vi.restoreAllMocks()
})

it('opens the seller trades tab when the seller clicks a trade notification', async () => {
  pb.authStore.save('test-token', {
    id: 'seller',
    collectionId: '_pb_users_auth_',
    collectionName: 'users',
  })
  const notification = {
    id: 'notice',
    user: 'seller',
    type: 'order_update',
    message: '收到新购买意向',
    read: false,
    expand: { order: { seller: 'seller' } },
  }
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation((_url, init) =>
      Promise.resolve(
        Response.json(
          init?.method === 'PATCH'
            ? { ...notification, read: true }
            : { totalItems: 1, items: [notification] }
        )
      )
    )
  const screen = await render(
    <QueryClientProvider client={new QueryClient()}>
      <NotificationsBell />
    </QueryClientProvider>
  )

  await screen.getByRole('button', { name: /通知，1 条未读/ }).click()
  await screen.getByRole('button', { name: /收到新购买意向/ }).click()

  expect(navigate).toHaveBeenCalledWith({
    to: '/my/orders',
    search: { tab: 'sold' },
  })
  await expect
    .poll(
      () =>
        fetch.mock.calls.find(([, init]) => init?.method === 'PATCH')?.[1]?.body
    )
    .toBe(JSON.stringify({ read: true }))
})
