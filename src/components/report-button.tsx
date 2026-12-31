import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Flag } from 'lucide-react'
import { ClientResponseError } from 'pocketbase'
import { toast } from 'sonner'
import { pb, REPORT_KINDS, type ReportRecord } from '@/lib/pb'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'

type ReportTarget = Pick<ReportRecord, 'kind' | 'target'>

export function ReportButton({
  kind,
  target,
  compact,
}: ReportTarget & { compact?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size={compact ? 'icon' : 'sm'}
          variant='ghost'
          className='shrink-0 text-muted-foreground hover:text-destructive'
          aria-label={'举报' + REPORT_KINDS[kind]}
        >
          <Flag />
          {!compact && '举报'}
        </Button>
      </DialogTrigger>
      {open && (
        <ReportForm kind={kind} target={target} close={() => setOpen(false)} />
      )}
    </Dialog>
  )
}

function ReportForm({
  kind,
  target,
  close,
}: ReportTarget & { close: () => void }) {
  const [reason, setReason] = useState('')
  const client = useQueryClient()
  const submit = useMutation({
    mutationFn: () =>
      pb.collection('reports').create({ kind, target, reason: reason.trim() }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['my-reports'] })
      toast.success('举报已提交，可在个人菜单的「我的举报」查看进度')
      close()
    },
    onError: (error) =>
      toast.error(
        error instanceof ClientResponseError && error.status === 400
          ? error.message
          : '提交失败，请检查网络后重试'
      ),
  })
  return (
    <DialogContent className='max-h-[90dvh] overflow-y-auto rounded-2xl bg-card sm:max-w-md'>
      <DialogHeader className='text-start'>
        <DialogTitle>举报{REPORT_KINDS[kind]}</DialogTitle>
        <DialogDescription className='leading-6'>
          举报内容仅供平台核查，发布者看不到你的身份和举报原因。请勿填写个人联系方式。
        </DialogDescription>
      </DialogHeader>
      <form
        className='grid gap-5'
        onSubmit={(event) => {
          event.preventDefault()
          if (!submit.isPending && reason.trim().length >= 2) submit.mutate()
        }}
      >
        <label className='grid gap-2 text-sm font-medium'>
          举报原因
          <Textarea
            required
            minLength={2}
            maxLength={300}
            className='min-h-28 font-normal'
            placeholder='请说明具体问题，如虚假描述、诱导提前转账或广告骚扰。'
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <DialogFooter>
          <Button type='button' variant='outline' onClick={close}>
            取消
          </Button>
          <Button
            type='submit'
            disabled={submit.isPending || reason.trim().length < 2}
          >
            {submit.isPending ? '提交中…' : '提交举报'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
