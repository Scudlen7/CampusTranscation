import { useState } from 'react'
import { Send, Trash2 } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { timeAgo, userAvatarUrl, userDisplayName } from '@/lib/pb'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ReportButton } from '@/components/report-button'
import {
  useItemComments,
  useCreateItemComment,
  useDeleteItemComment,
} from '@/features/market/api'

export function ItemComments({ id, seller }: { id: string; seller: string }) {
  const { auth } = useAuthStore()
  const isMine = auth.user?.id === seller
  const restricted = !!auth.user?.marketRestricted
  const commentsQuery = useItemComments(id)
  const createComment = useCreateItemComment(id)
  const deleteComment = useDeleteItemComment(id)
  const [deleting, setDeleting] = useState<string>()
  const [commentText, setCommentText] = useState('')
  const comments = commentsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const commentCount = commentsQuery.data?.pages[0]?.totalItems

  return (
    <section className='mt-8 grid min-w-0 gap-4 border-t pt-6 sm:mt-10'>
      <div>
        <h2 className='text-xl font-bold'>
          商品留言{' '}
          {commentCount !== undefined && (
            <span className='ms-1 text-base font-normal text-muted-foreground'>
              {commentCount}
            </span>
          )}
        </h2>
        <p className='mt-1.5 text-sm text-muted-foreground'>
          留言公开可见，请勿填写电话和微信。
        </p>
      </div>
      {!auth.user?.isAdmin && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const trimmed = commentText.trim()
            if (!trimmed || restricted || createComment.isPending) return
            createComment.mutate(trimmed, {
              onSuccess: () => setCommentText(''),
            })
          }}
          className='flex flex-col gap-2 sm:flex-row'
        >
          <Textarea
            aria-label='商品留言'
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder={
              restricted
                ? '账号交易受限中，暂不可发表留言'
                : '问问成色、配件或面交地点…'
            }
            disabled={restricted || createComment.isPending}
            rows={2}
            maxLength={300}
            className='min-h-16 flex-1 resize-none'
          />
          <Button
            type='submit'
            className='sm:self-end'
            disabled={
              restricted || createComment.isPending || !commentText.trim()
            }
          >
            <Send /> 发送留言
          </Button>
        </form>
      )}

      {commentsQuery.isLoading ? (
        <div className='grid gap-2'>
          <Skeleton className='h-14' />
          <Skeleton className='h-14' />
        </div>
      ) : commentsQuery.isError && !commentsQuery.data ? (
        <div className='grid justify-items-center gap-2 py-4'>
          <p role='status' className='text-sm text-muted-foreground'>
            留言加载失败
          </p>
          <Button
            variant='outline'
            size='sm'
            onClick={() => commentsQuery.refetch()}
          >
            重试
          </Button>
        </div>
      ) : comments.length === 0 ? (
        <p className='py-4 text-center text-sm text-muted-foreground'>
          暂无留言，有疑问可以先在这里问问卖家
        </p>
      ) : (
        <ul className='divide-y'>
          {comments.map((comment) => {
            const profile = comment.userProfile
            const isSellerComment = comment.user === seller
            const canDelete = auth.user?.id === comment.user || isMine
            return (
              <li
                key={comment.id}
                className='flex items-start gap-3 py-3 first:pt-0 last:pb-0'
              >
                <Avatar className='size-8 shrink-0'>
                  {userAvatarUrl(profile) ? (
                    <AvatarImage
                      src={userAvatarUrl(profile)}
                      alt={userDisplayName(profile)}
                    />
                  ) : null}
                  <AvatarFallback className='text-xs'>
                    {userDisplayName(profile).slice(0, 1)}
                  </AvatarFallback>
                </Avatar>
                <div className='min-w-0 flex-1 space-y-1'>
                  <div className='flex flex-wrap items-center gap-1.5 text-xs'>
                    <span className='font-medium wrap-anywhere'>
                      {userDisplayName(profile)}
                    </span>
                    {isSellerComment && (
                      <Badge
                        variant='secondary'
                        className='px-1.5 py-0 text-[10px]'
                      >
                        卖家
                      </Badge>
                    )}
                    {comment.moderationHidden && (
                      <Badge variant='outline'>仅自己可见</Badge>
                    )}
                    {profile?.campus && (
                      <span className='text-muted-foreground'>
                        {profile.campus}
                      </span>
                    )}
                    <span className='text-muted-foreground'>
                      · {timeAgo(comment.created)}
                    </span>
                  </div>
                  <p className='text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap'>
                    {comment.content}
                  </p>
                </div>
                {auth.user?.id !== comment.user &&
                  !comment.moderationHidden && (
                    <ReportButton
                      compact
                      kind='item_comments'
                      target={comment.id}
                    />
                  )}
                {canDelete && (
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon'
                    className='size-9 shrink-0 text-muted-foreground hover:text-destructive'
                    aria-label='删除留言'
                    disabled={deleteComment.isPending}
                    onClick={() => setDeleting(comment.id)}
                  >
                    <Trash2 className='size-3.5' />
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {commentsQuery.hasNextPage && (
        <div className='grid justify-items-center gap-2'>
          {commentsQuery.isFetchNextPageError && (
            <p role='status' className='text-sm text-muted-foreground'>
              更早的留言加载失败
            </p>
          )}
          <Button
            variant='outline'
            size='sm'
            disabled={commentsQuery.isFetching}
            onClick={() => commentsQuery.fetchNextPage()}
          >
            {commentsQuery.isFetchingNextPage
              ? '加载中…'
              : commentsQuery.isFetchNextPageError
                ? '重试'
                : '加载更早的留言'}
          </Button>
        </div>
      )}

      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(undefined)}
          title='删除这条留言？'
          desc='删除后，其他同学将无法查看这条留言。'
          confirmText='删除留言'
          isLoading={deleteComment.isPending}
          destructive
          handleConfirm={() =>
            deleteComment.mutate(deleting, {
              onSuccess: () => setDeleting(undefined),
            })
          }
        />
      )}
    </section>
  )
}
