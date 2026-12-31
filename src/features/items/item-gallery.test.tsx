import { expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { pb, type ItemsRecord } from '@/lib/pb'
import { ItemGallery } from './item-gallery'

it('keeps the selected image through keyboard navigation and the full-screen viewer', async () => {
  const record: ItemsRecord = {
    id: 'id',
    title: '画册',
    category: 'category',
    seller: 'seller',
    images: ['one.webp', 'two.webp'],
    price: 8,
    originalPrice: 0,
    views: 0,
    status: 'on_sale',
    condition: '全新',
    location: '',
    created: '',
    updated: '',
    description: '',
    moderationHidden: false,
  }
  const file = vi
    .spyOn(pb.files, 'getURL')
    .mockReturnValue('/images/favicon.svg')
  try {
    const screen = await render(<ItemGallery item={record} />)
    await screen.getByRole('button', { name: '查看大图' }).click()
    await userEvent.keyboard('{ArrowLeft}')
    await expect
      .element(
        screen.getByRole('dialog').getByRole('img', { name: '画册，第 2 张' })
      )
      .toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await expect
      .element(screen.getByRole('button', { name: '查看第 2 张' }))
      .toHaveAttribute('aria-pressed', 'true')
    await screen.getByRole('button', { name: '下一张' }).click()
    await expect
      .element(screen.getByRole('button', { name: '查看第 1 张' }))
      .toHaveAttribute('aria-pressed', 'true')
  } finally {
    file.mockRestore()
  }
})
