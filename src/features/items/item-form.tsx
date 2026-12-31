import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useBlocker, useNavigate } from '@tanstack/react-router'
import { Eye, Image, Loader2, MapPin, Package, Upload } from 'lucide-react'
import { ClientResponseError } from 'pocketbase'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { priceText } from '@/lib/listing'
import {
  CAMPUSES,
  ITEM_CONDITIONS,
  formatPrice,
  pb,
  pbFileUrl,
  type ExpandItemSeller,
} from '@/lib/pb'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { Main } from '@/components/layout/main'
import { LoadError } from '@/components/load-error'
import { useCategories, useItem } from '@/features/market/api'
import {
  formSchema,
  itemBody,
  loadDraft,
  saveDraft,
  type ItemFormValues,
  type Photo,
} from './item-form-data'
import { PhotoPicker } from './photo-picker'

type ItemFormProps = {
  itemId?: string
  prefillTitle?: string
  prefillCategory?: string
}

export function ItemForm({
  itemId,
  prefillTitle,
  prefillCategory,
}: ItemFormProps) {
  const user = useAuthStore((s) => s.auth.user)
  const { data: item, isLoading, isError, refetch } = useItem(itemId || '')
  if (!user) return null
  if (itemId && isLoading)
    return (
      <Main className='max-w-6xl'>
        <Skeleton className='h-96 rounded-2xl' />
      </Main>
    )
  if (itemId && (isError || !item))
    return (
      <Main>
        <LoadError
          title='无法读取商品'
          desc='请检查网络或确认商品仍然存在。'
          onRetry={() => refetch()}
        />
      </Main>
    )
  if (item && item.seller !== user.id)
    return (
      <Main>
        <EmptyState icon={Package} title='只有卖家可以编辑这件商品'>
          <Button asChild>
            <Link to='/items/$id' params={{ id: item.id }}>
              查看商品
            </Link>
          </Button>
        </EmptyState>
      </Main>
    )
  if (!itemId && user.marketRestricted)
    return (
      <Main>
        <EmptyState icon={Package} title='账号受限期间暂时不能发布商品'>
          <Button asChild>
            <Link to='/my/items'>管理已有商品</Link>
          </Button>
        </EmptyState>
      </Main>
    )

  const draftKey = itemId
    ? undefined
    : ['campus-market-draft', user.id, prefillCategory, prefillTitle].join(':')
  return (
    <Editor
      key={draftKey || itemId}
      draftKey={draftKey}
      item={item}
      initial={{
        title: item?.title ?? prefillTitle ?? '',
        description: item?.description ?? '',
        category: item?.category ?? prefillCategory ?? '',
        price: item ? String(item.price) : '',
        originalPrice: item?.originalPrice ? String(item.originalPrice) : '',
        condition: item?.condition ?? '',
        campus: item?.campus || CAMPUSES.find((c) => c === user.campus) || '',
        location: item?.location ?? '',
      }}
    />
  )
}

function Editor({
  item,
  initial,
  draftKey,
}: {
  item?: ExpandItemSeller
  initial: ItemFormValues
  draftKey?: string
}) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const categories = useCategories()
  const [draft] = useState(() => (draftKey ? loadDraft(draftKey) : undefined))
  const [draftStatus, setDraftStatus] = useState<
    'fresh' | 'restored' | 'saved' | 'failed'
  >(draft ? 'restored' : 'fresh')
  const [clearing, setClearing] = useState(false)
  const [photos, setPhotos] = useState<Photo[]>(
    () =>
      item?.images.map((value) => ({
        value,
        src: pbFileUrl(item, value, { thumb: '600x600f' }),
      })) ?? []
  )
  const [photoError, setPhotoError] = useState(false)
  const saved = useRef(false)
  const form = useForm<ItemFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: draft ?? initial,
  })
  const { isSubmitting, isDirty } = form.formState
  const values = useWatch({ control: form.control })
  const changedPhotos = item
    ? photos.length !== item.images.length ||
      photos.some((p, i) => p.value !== item.images[i])
    : photos.length > 0
  const unsaved =
    changedPhotos || (isDirty && (!!item || draftStatus === 'failed'))
  const blocker = useBlocker({
    shouldBlockFn: () => unsaved && !!pb.authStore.record && !saved.current,
    enableBeforeUnload: () => unsaved && !saved.current,
    withResolver: true,
  })

  useEffect(() => {
    if (!draftKey) return
    return form.subscribe({
      formState: { values: true },
      callback: ({ values }) => {
        if (!saved.current)
          setDraftStatus(saveDraft(draftKey, values) ? 'saved' : 'failed')
      },
    })
  }, [draftKey, form])

  const original = priceText.safeParse(values.originalPrice).success
    ? Number(values.originalPrice)
    : 0
  const price = priceText.safeParse(values.price).success
    ? Number(values.price)
    : 0
  const preview = (
    <div className='grid min-w-0 gap-3'>
      {photos.length ? (
        <img
          className='aspect-[6/5] w-full rounded-xl object-cover'
          alt='封面预览'
          src={photos[0].src}
        />
      ) : (
        <div className='grid aspect-[6/5] content-center justify-items-center gap-2 rounded-xl bg-muted text-sm text-muted-foreground'>
          <Image className='size-9' />
          还没有封面
        </div>
      )}
      <p className='line-clamp-2 font-semibold'>
        {values.title?.trim() || '商品标题'}
      </p>
      <div className='flex flex-wrap items-baseline gap-2'>
        <span className='text-xl font-bold text-price'>
          {price ? formatPrice(price) : '¥ —'}
        </span>
        {original > price && price > 0 && (
          <del className='text-xs text-muted-foreground'>
            {formatPrice(original)}
          </del>
        )}
        <span className='ms-auto text-xs text-muted-foreground'>
          {values.condition}
        </span>
      </div>
      <p className='flex items-center gap-1 text-xs text-muted-foreground'>
        <MapPin className='size-3.5' />
        {values.campus || '待选校区'} · 我发布的
      </p>
    </div>
  )

  async function submit(fields: ItemFormValues) {
    if (isSubmitting || !pb.authStore.record) return
    if (!photos.length) {
      setPhotoError(true)
      document.querySelector<HTMLButtonElement>('[data-add-photo]')?.focus()
      return
    }
    if (!categories.data?.some((c) => c.id === fields.category)) {
      form.setError(
        'category',
        { message: '请重新选择有效分类' },
        { shouldFocus: true }
      )
      return
    }
    try {
      const body = itemBody(
        fields,
        photos,
        item ? undefined : pb.authStore.record.id
      )
      if (item && !changedPhotos) body.delete('images')
      const items = pb.collection('items')
      const options = { expand: 'category' }
      const result = item
        ? await items.update<ExpandItemSeller>(item.id, body, options)
        : await items.create<ExpandItemSeller>(body, options)
      const queryKey = ['item', result.id]
      await qc.cancelQueries({ queryKey })
      qc.setQueryData(queryKey, result)
      saved.current = true
      if (draftKey) saveDraft(draftKey)
      for (const key of [
        'my-items',
        'market-items',
        'my-favorites',
        'my-orders',
      ])
        qc.invalidateQueries({ queryKey: [key] })
      toast.success(item ? '商品已更新' : '发布成功')
      navigate({ to: '/items/$id', params: { id: result.id }, replace: true })
    } catch (error) {
      if (pb.authStore.record?.marketRestricted && !item)
        toast.error('账号受限，暂时无法发布商品')
      else if (error instanceof ClientResponseError && error.status === 400)
        toast.error(error.message || '请检查商品信息和图片格式')
      else toast.error('保存失败，内容已保留，请检查网络后重试')
    }
  }

  const options = [
    {
      name: 'category',
      label: '分类',
      values: categories.data?.map((c) => ({ key: c.id, label: c.name })) ?? [],
    },
    {
      name: 'condition',
      label: '成色',
      values: ITEM_CONDITIONS.map((v) => ({ key: v, label: v })),
    },
    {
      name: 'campus',
      label: '所在校区',
      values: CAMPUSES.map((v) => ({ key: v, label: v })),
    },
  ] as const

  return (
    <Main pageTitle={item ? '编辑商品' : '发布闲置'} className='max-w-6xl'>
      <div className='mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-7'>
        <h1 className='text-2xl font-bold tracking-tight sm:text-3xl'>
          {item ? '编辑商品' : '发布闲置'}
        </h1>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant='outline' className='lg:hidden'>
              <Eye />
              预览
            </Button>
          </DialogTrigger>
          <DialogContent
            aria-describedby={undefined}
            className='max-h-[90dvh] overflow-y-auto rounded-2xl bg-card sm:max-w-sm'
          >
            <DialogTitle>集市预览</DialogTitle>
            {preview}
          </DialogContent>
        </Dialog>
      </div>
      <div className='grid items-start gap-8 lg:grid-cols-[1fr_21rem]'>
        <Form {...form}>
          <form
            noValidate
            onSubmit={(event) =>
              void form.handleSubmit(submit, () =>
                setPhotoError(!photos.length)
              )(event)
            }
            className='grid min-w-0 gap-6 rounded-2xl border bg-card p-4 sm:p-7'
          >
            {draftKey && (
              <div className='flex items-center justify-between gap-2 text-xs leading-5 text-muted-foreground sm:text-sm'>
                <span role='status'>
                  {draftStatus === 'failed'
                    ? '当前浏览器无法暂存草稿，请勿关闭页面。'
                    : draftStatus === 'restored'
                      ? '已恢复文字草稿，请重新添加照片。'
                      : draftStatus === 'saved'
                        ? '文字已暂存到当前标签页，照片不保存。'
                        : '文字会自动暂存到当前标签页，照片不保存。'}
                </span>
                {(draftStatus === 'saved' || draftStatus === 'restored') && (
                  <button
                    type='button'
                    disabled={isSubmitting}
                    onClick={() => setClearing(true)}
                    className='shrink-0 py-1 text-primary hover:underline'
                  >
                    清空文字
                  </button>
                )}
              </div>
            )}
            <PhotoPicker
              disabled={isSubmitting}
              photos={photos}
              onChange={(next) => {
                setPhotos(next)
                setPhotoError(!next.length)
              }}
              error={photoError}
            />
            <fieldset
              className='grid min-w-0 gap-5 border-t pt-5'
              disabled={isSubmitting}
            >
              <FormField
                control={form.control}
                name='title'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>商品标题</FormLabel>
                    <FormControl>
                      <Input
                        placeholder='例如，考研数学复习全书 2026 版'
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
                    <div className='flex items-center justify-between gap-2'>
                      <FormLabel>商品描述</FormLabel>
                      <span className='text-xs text-muted-foreground'>
                        {field.value.length} / 2000
                      </span>
                    </div>
                    <FormControl>
                      <Textarea
                        placeholder='说说用了多久、有没有瑕疵、附带哪些配件，以及转让原因。'
                        maxLength={2000}
                        className='max-h-64 min-h-28 resize-y leading-6'
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className='grid grid-cols-2 items-start gap-4'>
                {(['price', 'originalPrice'] as const).map((name) => (
                  <FormField
                    key={name}
                    control={form.control}
                    name={name}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {name === 'price' ? '售价（元）' : '原价（选填）'}
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder={name === 'price' ? '35' : '98'}
                            inputMode='decimal'
                            maxLength={11}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
              {original > 0 && (
                <p
                  role='status'
                  className='-mt-2 text-sm leading-6 text-muted-foreground'
                >
                  {price > original ? (
                    '售价高于原价，请确认金额。'
                  ) : (
                    <>
                      按原价的四至六折估算约为{' '}
                      {formatPrice(Math.round(original * 40) / 100)} –{' '}
                      {formatPrice(Math.round(original * 60) / 100)}，仅供参考。
                    </>
                  )}
                </p>
              )}
              <div className='grid items-start gap-4 sm:grid-cols-2'>
                {options.map(({ name, label, values }) => (
                  <FormField
                    key={name}
                    control={form.control}
                    name={name}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{label}</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          disabled={isSubmitting}
                        >
                          <FormControl>
                            <SelectTrigger className='w-full'>
                              <SelectValue placeholder={'选择' + label} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {values.map((v) => (
                              <SelectItem key={v.key} value={v.key}>
                                {v.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {name === 'category' && categories.isError && (
                          <button
                            type='button'
                            className='text-start text-sm text-destructive underline'
                            onClick={() => categories.refetch()}
                          >
                            分类加载失败，点击重试
                          </button>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
                <FormField
                  control={form.control}
                  name='location'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>面交位置（选填）</FormLabel>
                      <FormControl>
                        <Input
                          placeholder='例如，图书馆南门'
                          maxLength={100}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <p className='text-xs leading-5 text-muted-foreground'>
                位置会公开展示，建议选择校园公共场所。请勿在照片和描述中留下联系方式。
              </p>
            </fieldset>
            <div className='flex justify-end gap-3 border-t pt-5'>
              <Button
                type='button'
                disabled={isSubmitting}
                variant='outline'
                onClick={() => {
                  if (window.history.state?.__TSR_index > 0)
                    window.history.back()
                  else navigate({ to: item ? '/my/items' : '/' })
                }}
              >
                取消
              </Button>
              <Button
                type='submit'
                className='min-w-32 max-sm:flex-1'
                disabled={isSubmitting || categories.isLoading}
              >
                {isSubmitting ? (
                  <Loader2 className='animate-spin' />
                ) : (
                  <Upload />
                )}
                {isSubmitting ? '保存中…' : item ? '保存修改' : '确认发布'}
              </Button>
            </div>
          </form>
        </Form>
        <aside className='sticky top-24 hidden min-w-0 rounded-2xl border bg-card p-5 lg:block'>
          <h2 className='mb-4 flex items-center gap-2 text-base font-semibold'>
            <Eye className='size-4.5' />
            集市预览
          </h2>
          {preview}
        </aside>
      </div>
      {clearing && draftKey && (
        <ConfirmDialog
          open
          onOpenChange={setClearing}
          title='清空文字草稿？'
          desc='已选的照片会保留，其余内容恢复到打开表单时的初始值。'
          confirmText='清空文字'
          destructive
          handleConfirm={() => {
            form.reset(initial)
            setDraftStatus(saveDraft(draftKey) ? 'fresh' : 'failed')
            setClearing(false)
          }}
        />
      )}
      {blocker.status === 'blocked' && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && blocker.reset()}
          title='离开当前页面？'
          desc={
            item || draftStatus === 'failed'
              ? '尚未保存的改动会丢失。'
              : '文字已暂存到当前标签页，已选的照片需要重新添加。'
          }
          cancelBtnText='继续编辑'
          confirmText='离开'
          destructive
          handleConfirm={blocker.proceed}
        />
      )}
    </Main>
  )
}
