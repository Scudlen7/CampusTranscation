import { expect, it } from 'vitest'
import {
  formSchema,
  itemBody,
  loadDraft,
  photoProblem,
  setCover,
} from './item-form-data'

const values = {
  title: ' 数学课本 ',
  description: '几乎没有笔记',
  condition: '全新',
  campus: '普陀校区',
  price: '20.5',
  originalPrice: '',
  category: 'books',
  location: '',
}

it('normalizes publish data and rejects blank titles, invalid options, and invalid amounts', () => {
  expect(formSchema.parse(values).title).toBe('数学课本')
  for (const patch of [
    { title: '   ' },
    { description: '      ' },
    { campus: '火星' },
    { condition: '未知' },
    { price: '0' },
    { price: '0.009' },
    { originalPrice: '1e3' },
  ]) {
    expect(formSchema.safeParse({ ...values, ...patch }).success).toBe(false)
  }
})

it('restores only a complete draft under the current account key', () => {
  const key = 'test-draft'
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({ ...values, price: '', extra: 'x' })
    )
    expect(loadDraft(key)).toEqual({ ...values, price: '' })
    expect(loadDraft('another-account')).toBeUndefined()
    sessionStorage.setItem(key, '{')
    expect(loadDraft(key)).toBeUndefined()
    sessionStorage.setItem(key, '{"price":false}')
    expect(loadDraft(key)).toBeUndefined()
  } finally {
    sessionStorage.removeItem(key)
  }
})

it('validates upload bounds, preserves existing names and sends a new cover before them', () => {
  const file = new File(['data'], 'photo.webp', { type: 'image/webp' })
  expect(photoProblem(file)).toBeUndefined()
  expect(
    photoProblem(new File(['bad'], 'x.svg', { type: 'image/svg+xml' }))
  ).toBeTruthy()
  expect(
    photoProblem(new File([], 'empty.jpg', { type: 'image/jpeg' }))
  ).toBeTruthy()
  expect(
    photoProblem(
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', {
        type: 'image/png',
      })
    )
  ).toBeTruthy()
  const photos = [
    { src: '1', value: 'first.jpg' },
    { src: '2', value: 'second.jpg' },
    { src: '3', value: file },
  ]
  const reordered = setCover(photos, 2)
  const body = itemBody(values, reordered)
  expect(body.get('+images')).toEqual(file)
  expect(body.getAll('images')).toEqual(['first.jpg', 'second.jpg'])
  expect(body.has('seller')).toBe(false)
  expect(body.has('status')).toBe(false)
  expect(itemBody(values, setCover(reordered, 2)).getAll('images')).toEqual([
    'second.jpg',
    'first.jpg',
    file,
  ])
  const posted = itemBody(values, [{ src: '3', value: file }], 'seller')
  expect(posted.getAll('images')).toEqual([file])
  expect(posted.get('seller')).toBe('seller')
  expect(posted.get('status')).toBe('on_sale')
})
