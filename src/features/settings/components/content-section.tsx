import { Separator } from '@/components/ui/separator'

type ContentSectionProps = {
  title: string
  desc: string
  children: React.JSX.Element
}

export function ContentSection({ title, desc, children }: ContentSectionProps) {
  return (
    <section className='min-w-0 rounded-2xl border bg-card p-5 md:p-8'>
      <h2 className='mb-1 text-xl font-semibold'>{title}</h2>
      <p className='text-sm leading-6 text-muted-foreground'>{desc}</p>
      <Separator className='my-5' />
      {children}
    </section>
  )
}
