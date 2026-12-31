import { useEffect } from 'react'

export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title
      ? title + ' · 校园集市'
      : '校园集市 - 校园二手交易平台'
  }, [title])
}
