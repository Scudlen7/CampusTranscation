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

it.each([undefined, 'order123'])(
  'opens the correct seller trade from a notification (%s)',
  async (order) => {
    pb.authStore.save('test-token', {
      id: 'seller',
      collectionId: '_pb_users_auth_',
      collectionName: 'users',
    })
    const notification = {
      id: 'notice',
      user: 'seller',
      order,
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
              : { totalItems: 1, totalPages: 1, items: [notification] }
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
      search: { tab: 'sold', ...(order && { order }) },
    })
    await expect
      .poll(
        () =>
          fetch.mock.calls.find(([, init]) => init?.method === 'PATCH')?.[1]
            ?.body
      )
      .toBe(JSON.stringify({ read: true }))
  }
)

it('lets readers page through older alerts and narrow the list to unread ones', async () => {
  pb.authStore.save('test-token', {
    id: 'buyer',
    collectionId: '_pb_users_auth_',
    collectionName: 'users',
  })
  const notifications = vi.spyOn(pb.collection('notifications'), 'getList')
  notifications.mockImplementation(async (page, size, options) => {
    const unread = String(options?.filter).includes('read = false')
    return {
      page: page ?? 1,
      perPage: size ?? 30,
      totalItems: unread ? 1 : 31,
      totalPages: unread ? 1 : 2,
      items: [
        {
          id: 'notice',
          collectionId: 'n',
          collectionName: 'notifications',
          message: unread ? '未读提醒' : page === 2 ? '较早提醒' : '最新提醒',
          read: !unread,
        },
      ],
    }
  })
  const screen = await render(
    <QueryClientProvider client={new QueryClient()}>
      <NotificationsBell />
    </QueryClientProvider>
  )
  await screen.getByRole('button', { name: /通知，1 条未读/ }).click()
  await expect.element(screen.getByText('最新提醒')).toBeInTheDocument()
  await screen.getByRole('button', { name: '下一页' }).click()
  await expect.element(screen.getByText('较早提醒')).toBeInTheDocument()
  await screen.getByRole('button', { name: '只看未读' }).click()
  await expect.element(screen.getByText('未读提醒')).toBeInTheDocument()
  expect(notifications).toHaveBeenLastCalledWith(
    1,
    30,
    expect.objectContaining({ filter: expect.stringContaining('read = false') })
  )
})
