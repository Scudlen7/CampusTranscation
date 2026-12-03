import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { pb, ITEM_CONDITIONS, type ExpandItemSeller } from '@/lib/pb'
import { useCategories } from '@/features/market/api'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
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

const MAX_IMAGES = 9
const MAX_SIZE = 5 * 1024 * 1024

const formSchema = z.object({
  title: z
    .string()
    .min(2, '标题至少 2 个字')
    .max(60, '标题最多 60 个字'),
  description: z
    .string()
    .min(5, '描述至少 5 个字')
    .max(2000, '描述最多 2000 个字'),
  category: z.string().min(1, '请选择分类'),
  price: z
    .string()
    .min(1, '请输入售价')
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, '请输入有效价格'),
  originalPrice: z
    .string()
    .optional()
    .refine(
      (v) => !v || (!Number.isNaN(Number(v)) && Number(v) >= 0),
      '请输入有效价格'
    ),
  condition: z.string().min(1, '请选择成色'),
  location: z.string().max(100, '位置最多 100 个字符').optional(),
})

type ItemFormValues = z.infer<typeof formSchema>

export function ItemForm({ itemId }: { itemId?: string }) {
  const navigate = useNavigate()
  const isEdit = !!itemId
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { data: categories } = useCategories()

  // 编辑模式：加载已有商品
  const [existingItem, setExistingItem] = useState<ExpandItemSeller | null>(
    null
  )
  const [loadingItem, setLoadingItem] = useState(isEdit)

  // 已有图片（编辑模式，文件名列表，可删除）
  const [keptImages, setKeptImages] = useState<string[]>([])
  // 新增图片（File 对象）
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [submitting, setSubmitting] = useState(false)

  const form = useForm<ItemFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      description: '',
      category: '',
      price: '',
      originalPrice: '',
      condition: '',
      location: '',
    },
  })

  useEffect(() => {
    if (!itemId) return
    let cancelled = false
    pb.collection('items')
      .getOne<ExpandItemSeller>(itemId)
      .then((item) => {
        if (cancelled) return
        setExistingItem(item)
        setKeptImages(item.images ?? [])
        form.reset({
          title: item.title,
          description: item.description,
          category: item.category,
          price: String(item.price),
          originalPrice: item.originalPrice ? String(item.originalPrice) : '',
          condition: item.condition,
          location: item.location ?? '',
        })
      })
      .catch(() => {
        toast.error('商品加载失败，可能已被删除')
        navigate({ to: '/my/items' })
      })
      .finally(() => {
        if (!cancelled) setLoadingItem(false)
      })
    return () => {
      cancelled = true
    }
  }, [itemId, form, navigate])

  const totalImages = keptImages.length + newFiles.length

  const previews = useMemo(
    () => ({
      kept: keptImages.map((f) => ({
        key: f,
        url: pb.files.getUrl(existingItem ?? { id: itemId ?? '' }, f, {
          thumb: '150x150',
        }),
      })),
      added: newFiles.map((f, i) => ({
        key: `new-${i}-${f.name}`,
        url: URL.createObjectURL(f),
      })),
    }),
    [keptImages, newFiles, existingItem, itemId]
  )

  function handleAddFiles(files: FileList | null) {
    if (!files) return
    const incoming = Array.from(files).filter(
      (f) => f.type.startsWith('image/') && f.size <= MAX_SIZE
    )
    const invalid = Array.from(files).length - incoming.length
    if (invalid > 0) {
      toast.warning('已跳过非图片或超过 5MB 的文件')
    }
    setNewFiles((prev) => {
      const room = MAX_IMAGES - keptImages.length - prev.length
      if (incoming.length > room) {
        toast.warning(`最多上传 ${MAX_IMAGES} 张图片`)
      }
      return [...prev, ...incoming.slice(0, Math.max(0, room))]
    })
  }

  async function onSubmit(values: ItemFormValues) {
    if (totalImages === 0) {
      toast.error('请至少上传一张商品图片')
      return
    }
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('title', values.title)
      fd.append('description', values.description)
      fd.append('category', values.category)
      fd.append('price', values.price)
      if (values.originalPrice) {
        fd.append('originalPrice', values.originalPrice)
      }
      fd.append('condition', values.condition)
      if (values.location) {
        fd.append('location', values.location)
      }

      if (isEdit) {
        // 已有图片按文件名引用（保留/重排），新文件追加
        keptImages.forEach((name) => fd.append('images', name))
        newFiles.forEach((f) => fd.append('images', f))
        await pb.collection('items').update(itemId as string, fd)
        toast.success('商品已更新')
        navigate({ to: '/items/$id', params: { id: itemId as string } })
      } else {
        newFiles.forEach((f) => fd.append('images', f))
        fd.append('seller', pb.authStore.record?.id as string)
        fd.append('status', 'on_sale')
        const created = await pb.collection('items').create(fd)
        toast.success('发布成功！')
        navigate({ to: '/items/$id', params: { id: created.id } })
      }
    } catch (err: unknown) {
      const msg = String((err as { message?: string })?.message ?? '')
      if (msg.includes('seller') || msg.includes('status')) {
        toast.error('发布失败：登录状态异常，请重新登录后重试')
      } else {
        toast.error(isEdit ? '更新失败，请重试' : '发布失败，请重试')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingItem) {
    return (
      <div className='flex justify-center py-24'>
        <Loader2 className='size-8 animate-spin text-muted-foreground' />
      </div>
    )
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className='mx-auto grid w-full max-w-2xl gap-6'
      >
        <Card className='gap-4'>
          <CardHeader>
            <CardTitle>{isEdit ? '编辑商品' : '发布二手商品'}</CardTitle>
            <CardDescription>
              {isEdit
                ? '修改商品信息后保存'
                : '填写商品信息，上传实物照片更容易卖出哦'}
            </CardDescription>
          </CardHeader>
          <CardContent className='grid gap-4'>
            <FormField
              control={form.control}
              name='title'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>标题</FormLabel>
                  <FormControl>
                    <Input
                      placeholder='例如：考研数学复习全书 2026版'
                      maxLength={60}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='description'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>描述</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder='描述一下使用时长、成色细节、出售原因、是否可小刀等'
                      rows={5}
                      maxLength={2000}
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
                    <FormLabel>分类</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className='w-full'>
                          <SelectValue placeholder='选择分类' />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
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
                name='condition'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>成色</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className='w-full'>
                          <SelectValue placeholder='选择成色' />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ITEM_CONDITIONS.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className='grid gap-4 sm:grid-cols-3'>
              <FormField
                control={form.control}
                name='price'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>售价（¥）</FormLabel>
                    <FormControl>
                      <Input
                        placeholder='35'
                        inputMode='decimal'
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='originalPrice'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>原价（选填）</FormLabel>
                    <FormControl>
                      <Input
                        placeholder='98'
                        inputMode='decimal'
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='location'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>交易位置（选填）</FormLabel>
                    <FormControl>
                      <Input
                        placeholder='例如：东区宿舍6栋'
                        maxLength={100}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* 图片上传 */}
            <div className='grid gap-2'>
              <div className='flex items-center justify-between'>
                <FormLabel className='mb-0'>商品图片</FormLabel>
                <span className='text-xs text-muted-foreground'>
                  {totalImages}/{MAX_IMAGES} 张，每张不超过 5MB
                </span>
              </div>
              <div className='grid grid-cols-4 gap-2 @container/content sm:grid-cols-5'>
                {previews.kept.map((p) => (
                  <div
                    key={p.key}
                    className='group relative aspect-square overflow-hidden rounded-md border bg-muted'
                  >
                    <img
                      src={p.url}
                      alt='商品图'
                      className='size-full object-cover'
                    />
                    <button
                      type='button'
                      onClick={() =>
                        setKeptImages((prev) => prev.filter((k) => k !== p.key))
                      }
                      className='absolute inset-0 hidden items-center justify-center bg-destructive/60 text-white group-hover:flex'
                      aria-label='删除图片'
                    >
                      <Trash2 className='size-4' />
                    </button>
                  </div>
                ))}
                {previews.added.map((p) => (
                  <div
                    key={p.key}
                    className='group relative aspect-square overflow-hidden rounded-md border bg-muted'
                  >
                    <img
                      src={p.url}
                      alt='新图片'
                      className='size-full object-cover'
                    />
                    <button
                      type='button'
                      onClick={() =>
                        setNewFiles((prev) =>
                          prev.filter((_, i) => `new-${i}-${prev[i].name}` !== p.key)
                        )
                      }
                      className='absolute inset-0 hidden items-center justify-center bg-destructive/60 text-white group-hover:flex'
                      aria-label='删除图片'
                    >
                      <Trash2 className='size-4' />
                    </button>
                  </div>
                ))}
                {totalImages < MAX_IMAGES && (
                  <button
                    type='button'
                    onClick={() => fileInputRef.current?.click()}
                    className={cn(
                      'flex aspect-square flex-col items-center justify-center gap-1 rounded-md border border-dashed text-muted-foreground transition-colors hover:border-primary hover:text-primary'
                    )}
                  >
                    <ImagePlus className='size-5' />
                    <span className='text-[11px]'>添加图片</span>
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type='file'
                accept='image/jpeg,image/png,image/webp'
                multiple
                className='hidden'
                onChange={(e) => {
                  handleAddFiles(e.target.files)
                  e.target.value = ''
                }}
              />
            </div>
          </CardContent>
        </Card>

        <div className='flex justify-end gap-2'>
          <Button
            type='button'
            variant='outline'
            onClick={() => window.history.back()}
            disabled={submitting}
          >
            取消
          </Button>
          <Button type='submit' disabled={submitting}>
            {submitting ? (
              <Loader2 className='animate-spin' />
            ) : (
              <Upload />
            )}
            {isEdit ? '保存修改' : '发布'}
          </Button>
        </div>
      </form>
    </Form>
  )
}
