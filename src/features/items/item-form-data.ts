import { z } from 'zod'
import { priceText } from '@/lib/listing'
import { CAMPUSES, ITEM_CONDITIONS } from '@/lib/pb'

const fields = z.object({
  title: z.string().max(60, '标题最多 60 个字'),
  description: z.string().max(2000, '描述最多 2000 个字'),
  category: z.string().max(64),
  price: z.string().max(32),
  originalPrice: z.string().max(32),
  condition: z.string().max(20),
  campus: z.string().max(20),
  location: z.string().max(100, '位置最多 100 个字'),
})

export const formSchema = fields.extend({
  title: fields.shape.title.trim().min(2, '标题至少 2 个字'),
  description: fields.shape.description.trim().min(5, '描述至少 5 个字'),
  category: fields.shape.category.min(1, '请选择分类'),
  price: priceText.refine((value) => Number(value) > 0, '请输入大于 0 的售价'),
  originalPrice: z
    .string()
    .trim()
    .pipe(z.union([z.literal(''), priceText])),
  condition: z
    .string()
    .refine((value) => ITEM_CONDITIONS.some((c) => c === value), '请选择成色'),
  campus: z
    .string()
    .refine((value) => CAMPUSES.some((c) => c === value), '请选择所在校区'),
  location: fields.shape.location.trim(),
})

export type ItemFormValues = z.infer<typeof formSchema>
export type Photo = { src: string; value: string | File }
export const MAX_IMAGES = 9
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function photoProblem(file: File) {
  if (!IMAGE_TYPES.includes(file.type)) return '仅支持 JPG、PNG 或 WebP 图片'
  if (!file.size || file.size > 5 * 1024 * 1024)
    return '图片不能为空，每张最多 5 MB'
}

export function setCover(photos: Photo[], index: number) {
  const rest = photos.filter((_, i) => i !== index)
  return [
    photos[index],
    ...rest.filter((p) => typeof p.value === 'string'),
    ...rest.filter((p) => typeof p.value !== 'string'),
  ]
}

export function itemBody(
  values: ItemFormValues,
  photos: Photo[],
  seller?: string
) {
  const body = new FormData()
  for (const [field, value] of Object.entries(values)) body.set(field, value)
  if (!values.originalPrice) body.set('originalPrice', '0')
  if (seller) {
    body.set('seller', seller)
    body.set('status', 'on_sale')
  }
  // PocketBase groups retained names before files. Use +images to prepend a new cover.
  const retaining = photos.some((p) => typeof p.value === 'string')
  photos.forEach(({ value }, i) => {
    const prepend = retaining && i === 0 && typeof value !== 'string'
    body.append(prepend ? '+images' : 'images', value)
  })
  return body
}

export function loadDraft(key: string) {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? fields.safeParse(JSON.parse(raw)).data : undefined
  } catch {
    return undefined
  }
}

export function saveDraft(key: string, values?: ItemFormValues) {
  try {
    if (values) sessionStorage.setItem(key, JSON.stringify(values))
    else sessionStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}
