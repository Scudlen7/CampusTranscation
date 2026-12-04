import { useEffect } from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Sparkles } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { type ExpandWish } from '@/lib/pb'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useCategories } from '@/features/market/api'
import { useSaveWish } from './api'

const wishSchema = z.object({
  title: z
    .string()
    .min(2, '请写下你想要的物品（至少 2 个字）')
    .max(60, '最多 60 个字'),
  description: z.string().max(500, '最多 500 个字'),
  category: z.string().optional(),
  budgetMax: z
    .string()
    .refine(
      (v) => !v || (Number.isFinite(Number(v)) && Number(v) >= 0),
      '请输入有效金额'
    ),
})

type WishFormValues = z.infer<typeof wishSchema>

type WishFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 传入则为编辑模式 */
  wish?: ExpandWish | null
  /** 新建时的预填标题（例如从市场搜索词带入） */
  initialTitle?: string
}

export function WishFormDialog({
  open,
  onOpenChange,
  wish,
  initialTitle,
}: WishFormDialogProps) {
  const user = useAuthStore((s) => s.auth.user)
  const { data: categories } = useCategories()
  const saveWish = useSaveWish(wish?.id)
  const isEdit = !!wish
  const restrictedCreate = !isEdit && user?.marketRestricted === true

  const form = useForm<WishFormValues>({
    resolver: zodResolver(wishSchema),
    defaultValues: { title: '', description: '', category: '', budgetMax: '' },
  })

  // 每次打开弹窗时按当前许愿回填
  useEffect(() => {
    if (!open) return
    form.reset({
      title: wish?.title ?? initialTitle ?? '',
      description: wish?.description ?? '',
      category: wish?.category ?? '',
      budgetMax: wish?.budgetMax ? String(wish.budgetMax) : '',
    })
  }, [open, wish, initialTitle, form])

  async function onSubmit(values: WishFormValues) {
    try {
      await saveWish.mutateAsync(values)
      onOpenChange(false)
    } catch {
      /* 错误提示已由 useSaveWish 处理 */
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <Sparkles className='size-4 text-primary' />
            {isEdit ? '编辑许愿' : '我许个愿'}
          </DialogTitle>
          <DialogDescription>
            写下想要的物品，卖家发布相关商品时会第一时间提醒你
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className='grid gap-4'>
            <FormField
              control={form.control}
              name='title'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>想要什么</FormLabel>
                  <FormControl>
                    <Input
                      placeholder='例如：考研数学复习全书、二手吉他、台灯'
                      maxLength={60}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    写清楚物品名称，关键词越准确越容易被匹配到
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='description'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>补充说明（选填）</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder='期望的成色、颜色、型号、校区面交位置等'
                      rows={3}
                      maxLength={500}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className='grid gap-4 sm:grid-cols-2'>
              <FormField
                control={form.control}
                name='category'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>分类（选填）</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value || '__none__'}
                    >
                      <FormControl>
                        <SelectTrigger className='w-full'>
                          <SelectValue placeholder='不限定分类' />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value='__none__'>不限定分类</SelectItem>
                        {categories?.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='budgetMax'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>预算上限（¥，选填）</FormLabel>
                    <FormControl>
                      <Input placeholder='50' inputMode='decimal' {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => onOpenChange(false)}
                disabled={saveWish.isPending}
              >
                取消
              </Button>
              <Button
                type='submit'
                disabled={saveWish.isPending || restrictedCreate}
              >
                {saveWish.isPending ? (
                  <Loader2 className='animate-spin' />
                ) : (
                  <Sparkles />
                )}
                {restrictedCreate ? '账号受限' : isEdit ? '保存修改' : '许愿'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
