import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { pb } from '@/lib/pb'
import { ItemDetail } from './detail'

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useNavigate: () => vi.fn(),
}))
vi.mock('@/components/layout/header', () => ({ Header: () => null }))

afterEach(() => vi.restoreAllMocks())

it('shows recent comments and lets readers retry loading older comments', async () => {
  vi.spyOn(pb.collection('items'), 'getOne').mockResolvedValue({
    id: 'item',
    collectionId: 'items',
    collectionName: 'items',
    title: '测试商品',
    seller: 'seller',
    status: 'sold',
    condition: '全新',
    price: 15,
    views: 0,
    created: '2026-12-01',
  })
  vi.spyOn(pb, 'send').mockResolvedValue({ views: 1 })
  vi.spyOn(pb.collection('favorites'), 'getFullList').mockResolvedValue([])
  const getComments = vi.spyOn(pb.collection('item_comments'), 'getList')
  for (const [page, content] of [
    [1, '最近的留言'],
    [2, '更早的留言'],
  ] as const) {
    if (page === 2) getComments.mockRejectedValueOnce(new Error('连接失败'))
    getComments.mockResolvedValueOnce({
      page,
      perPage: 50,
      totalPages: 2,
      totalItems: 51,
      items: [
        {
          id: `comment-${page}`,
          collectionId: 'item_comments',
          collectionName: 'item_comments',
          content,
          user: 'buyer',
          created: '2026-12-01',
        },
      ],
    })
  }

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const screen = await render(
    <QueryClientProvider client={queryClient}>
      <ItemDetail id='item' />
    </QueryClientProvider>
  )
  const latest = screen.getByText('最近的留言')
  await expect.element(latest).toBeInTheDocument()
  expect(getComments).toHaveBeenNthCalledWith(
    1,
    1,
    50,
    expect.objectContaining({ sort: '-created,-id' })
  )

  await userEvent.click(screen.getByRole('button', { name: '加载更早的留言' }))
  await expect
    .element(screen.getByText('更早的留言加载失败'))
    .toBeInTheDocument()
  await expect.element(latest).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '重试' }))

  await expect
    .element(screen.getByText('更早的留言', { exact: true }))
    .toBeInTheDocument()
  await expect.element(latest).toBeInTheDocument()
  expect(getComments).toHaveBeenLastCalledWith(
    2,
    50,
    expect.objectContaining({ sort: '-created,-id' })
  )
})
