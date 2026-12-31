import { cn } from '@/lib/utils'
import { usePageTitle } from '@/hooks/use-page-title'

export function Main({
  pageTitle,
  className,
  ...props
}: React.ComponentProps<'main'> & { pageTitle?: string }) {
  usePageTitle(pageTitle)
  return (
    <main
      id='content'
      tabIndex={-1}
      className={cn('market-width py-5 outline-none md:py-8', className)}
      {...props}
    />
  )
}
