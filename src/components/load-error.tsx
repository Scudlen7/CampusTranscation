import { WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

/**
 * 列表页统一的加载失败态。
 * 没有它时请求一失败页面就一片空白，用户以为「没有数据」。
 */
export function LoadError({
  title = '加载失败',
  desc = '网络好像不太稳定，重试一下',
  onRetry,
}: {
  title?: string
  desc?: string
  onRetry?: () => void
}) {
  return (
    <Card className='border-dashed'>
      <CardHeader className='items-center text-center'>
        <WifiOff className='mx-auto mb-2 size-10 text-muted-foreground' />
        <CardTitle className='text-base'>{title}</CardTitle>
        <CardDescription>{desc}</CardDescription>
      </CardHeader>
      {onRetry ? (
        <CardContent className='flex justify-center'>
          <Button variant='outline' onClick={() => onRetry()}>
            重新加载
          </Button>
        </CardContent>
      ) : null}
    </Card>
  )
}
