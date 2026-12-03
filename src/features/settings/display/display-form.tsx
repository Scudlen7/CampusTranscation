import { toast } from 'sonner'
import {
  MARKET_SORT_LABELS,
  PAGE_SIZE_OPTIONS,
  usePreferencesStore,
  type MarketSort,
} from '@/stores/preferences-store'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function DisplayForm() {
  const pageSize = usePreferencesStore((s) => s.pageSize)
  const defaultSort = usePreferencesStore((s) => s.defaultSort)
  const setPageSize = usePreferencesStore((s) => s.setPageSize)
  const setDefaultSort = usePreferencesStore((s) => s.setDefaultSort)

  return (
    <div className='space-y-6'>
      <div className='grid gap-2'>
        <label htmlFor='pref-page-size' className='text-sm font-medium'>
          市场每页显示
        </label>
        <Select
          value={String(pageSize)}
          onValueChange={(v) => {
            setPageSize(Number(v))
            toast.success(`已改为每页显示 ${v} 件商品`)
          }}
        >
          <SelectTrigger id='pref-page-size' className='w-48'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZE_OPTIONS.map((n) => (
              <SelectItem key={n} value={String(n)}>
                每页 {n} 件
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className='text-sm text-muted-foreground'>
          电脑上商品较多时可以调大，手机上建议保持 12 件
        </p>
      </div>

      <div className='grid gap-2'>
        <label htmlFor='pref-default-sort' className='text-sm font-medium'>
          市场默认排序
        </label>
        <Select
          value={defaultSort}
          onValueChange={(v) => {
            setDefaultSort(v as MarketSort)
            toast.success(
              `已改为默认按「${MARKET_SORT_LABELS[v as MarketSort]}」排序`
            )
          }}
        >
          <SelectTrigger id='pref-default-sort' className='w-48'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(MARKET_SORT_LABELS) as MarketSort[]).map((key) => (
              <SelectItem key={key} value={key}>
                {MARKET_SORT_LABELS[key]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className='text-sm text-muted-foreground'>
          进入市场页时的默认排序方式，浏览时仍可随时切换
        </p>
      </div>

      <p className='text-xs text-muted-foreground'>
        以上偏好保存在当前浏览器中，换设备后需要重新设置。
      </p>
    </div>
  )
}
