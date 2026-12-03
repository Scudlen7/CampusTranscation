import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type MarketSort = 'newest' | 'price_asc' | 'price_desc' | 'popular'

export const MARKET_SORT_LABELS: Record<MarketSort, string> = {
  newest: '最新发布',
  price_asc: '价格从低到高',
  price_desc: '价格从高到低',
  popular: '最多浏览',
}

export const PAGE_SIZE_OPTIONS = [12, 24, 36]

interface PreferencesState {
  /** 市场页每页显示的商品数 */
  pageSize: number
  /** 市场页默认排序（URL 未指定时生效） */
  defaultSort: MarketSort
  setPageSize: (pageSize: number) => void
  setDefaultSort: (sort: MarketSort) => void
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      pageSize: 12,
      defaultSort: 'newest',
      setPageSize: (pageSize) => set({ pageSize }),
      setDefaultSort: (defaultSort) => set({ defaultSort }),
    }),
    { name: 'campus-market-preferences' }
  )
)
