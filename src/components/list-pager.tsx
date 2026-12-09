import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

/**
 * 列表分页条：上一页 / 当前页 / 下一页。
 * 只有一页时默认不渲染，避免空占一行。
 */
export function ListPager({
  page,
  totalPages,
  onPageChange,
  className,
}: {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  className?: string
}) {
  if (totalPages <= 1) return null
  return (
    <div
      className={cn('mt-6 flex items-center justify-center gap-3', className)}
    >
      <Button
        variant='outline'
        size='sm'
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        <ChevronLeft /> 上一页
      </Button>
      <span className='text-sm text-muted-foreground'>
        {page} / {totalPages}
      </span>
      <Button
        variant='outline'
        size='sm'
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        下一页 <ChevronRight />
      </Button>
    </div>
  )
}
