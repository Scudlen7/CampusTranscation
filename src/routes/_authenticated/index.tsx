import { createFileRoute } from '@tanstack/react-router'
import { preload } from 'react-dom'
import smallScene from '@/assets/campus-768.webp'
import campusScene from '@/assets/campus.webp'
import { Market } from '@/features/market'
import { marketSearchSchema } from '@/features/market/api'

export const Route = createFileRoute('/_authenticated/')({
  beforeLoad: () =>
    preload(
      window.matchMedia('(max-width: 639px)').matches
        ? smallScene
        : campusScene,
      { as: 'image', fetchPriority: 'high' }
    ),
  component: Market,
  validateSearch: marketSearchSchema,
})
