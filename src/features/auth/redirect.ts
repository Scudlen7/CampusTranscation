import { z } from 'zod'

export const authSearch = z.object({
  redirect: z
    .string()
    .refine(
      (path) =>
        /^\/(?![\\/]|sign-(?:in|up)(?:[/?#]|$))/.test(path) && !/\s/.test(path)
    )
    .optional()
    .catch(undefined),
})
