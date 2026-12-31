import { z } from 'zod'
import { pb } from './pb'

const scalar = z.union([z.string(), z.number()]).transform(String)
export const priceText = z
  .string()
  .trim()
  .regex(/^\d{1,8}(?:\.\d{1,2})?$/, '请输入有效金额，最多 8 位整数和 2 位小数')
export const priceParam = scalar.pipe(priceText).optional().catch(undefined)
export const titleParam = scalar
  .pipe(z.string().trim().max(60))
  .optional()
  .catch(undefined)
export const categoryParam = z.string().max(64).optional().catch(undefined)
export const pageParam = z
  .number()
  .int()
  .positive()
  .max(1_000_000)
  .optional()
  .catch(undefined)

export function listingFilter(keyword?: string, category?: string) {
  const parts: string[] = []
  for (const word of keyword?.split(/\s+/).filter(Boolean).slice(0, 8) ?? []) {
    parts.push(
      pb.filter('(title ~ {:word} || description ~ {:word})', { word })
    )
  }
  if (category) parts.push(pb.filter('category = {:cat}', { cat: category }))
  return parts
}
