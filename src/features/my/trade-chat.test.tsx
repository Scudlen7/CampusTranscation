import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { pb, type ExpandOrderRelations } from '@/lib/pb'
import { TradeChat } from './trade-chat'

afterEach(() => {
  pb.authStore.clear()
  vi.restoreAllMocks()
})

const order: ExpandOrderRelations = {
  id: 'trade',
  buyer: 'buyer',
  seller: 'seller',
  item: 'item',
  price: 18,
  status: 'accepted',
  message: '',
  created: '',
  updated: '',
}

it('keeps unsent text on a failed message and trims it on retry', async () => {
  pb.authStore.save('test-token', {
    id: 'buyer',
    collectionId: '_pb_users_auth_',
    collectionName: 'users',
  })
  const collection = pb.collection('trade_messages')
  vi.spyOn(collection, 'subscribe').mockResolvedValue(async () => {})
  vi.spyOn(collection, 'getList').mockResolvedValue({
    page: 1,
    perPage: 30,
    totalPages: 0,
    totalItems: 0,
    items: [],
  })
  const send = vi
    .spyOn(collection, 'create')
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({
      id: 'created',
      collectionId: 'messages',
      collectionName: 'trade_messages',
    })
  const screen = await render(
    <QueryClientProvider client={new QueryClient()}>
      <TradeChat order={order} onClose={() => {}} />
    </QueryClientProvider>
  )
  const input = screen.getByRole('textbox', { name: '面交消息' })
  const submit = screen.getByRole('button', { name: '发送', exact: true })
  await input.fill('   ')
  await expect.element(submit).toBeDisabled()
  await input.fill('  周五图书馆见  ')
  await submit.click()
  await expect.element(screen.getByText(/消息发送失败/)).toBeInTheDocument()
  await expect.element(input).toHaveValue('  周五图书馆见  ')
  await submit.click()
  expect(send).toHaveBeenLastCalledWith({
    order: 'trade',
    sender: 'buyer',
    content: '周五图书馆见',
  })
  await expect.element(input).toHaveValue('')
})

it('refreshes after sending while the first history request is still pending', async () => {
  pb.authStore.save('test-token', {
    id: 'buyer',
    collectionId: '_pb_users_auth_',
    collectionName: 'users',
  })
  const collection = pb.collection('trade_messages')
  vi.spyOn(collection, 'subscribe').mockResolvedValue(async () => {})
  const message = {
    id: 'message',
    collectionId: 'messages',
    collectionName: 'trade_messages',
    sender: 'buyer',
    content: '到了',
    created: '2026-12-01',
  }
  vi.spyOn(collection, 'getList')
    .mockReturnValueOnce(new Promise(() => {}))
    .mockResolvedValue({
      page: 1,
      perPage: 30,
      totalItems: 1,
      totalPages: 1,
      items: [message],
    })
  vi.spyOn(collection, 'create').mockResolvedValue(message)
  const screen = await render(
    <QueryClientProvider client={new QueryClient()}>
      <TradeChat order={order} onClose={() => {}} />
    </QueryClientProvider>
  )
  await screen.getByRole('textbox').fill('到了')
  await screen.getByRole('button', { name: '发送', exact: true }).click()
  await expect
    .element(screen.getByText('到了', { exact: true }))
    .toBeInTheDocument()
})

it('keeps the history of a completed trade read-only', async () => {
  const collection = pb.collection('trade_messages')
  vi.spyOn(collection, 'getList').mockResolvedValue({
    page: 1,
    perPage: 30,
    totalPages: 1,
    totalItems: 1,
    items: [
      {
        id: 'm1',
        collectionId: 'messages',
        collectionName: 'trade_messages',
        sender: 'seller',
        content: '到了',
        created: '2026-12-01',
      },
    ],
  })
  const screen = await render(
    <QueryClientProvider client={new QueryClient()}>
      <TradeChat order={{ ...order, status: 'completed' }} onClose={() => {}} />
    </QueryClientProvider>
  )
  await expect.element(screen.getByText('到了')).toBeInTheDocument()
  await expect.element(screen.getByRole('textbox')).not.toBeInTheDocument()
})
