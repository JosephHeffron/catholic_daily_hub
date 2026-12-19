import type { ReactNode } from 'react'

type Props = {
  /** Small capitals above the title ("Scripture", "Prayer"). */
  eyebrow?: string
  title: ReactNode
  /** The title's language, where it isn't English (Latin texts). */
  lang?: string
  /** One or two sentences under the title. */
  children?: ReactNode
  /** Links or controls on the right (wide screens) or below (phones). */
  aside?: ReactNode
}

/** A page's title block: eyebrow, serif title, a short gold rule and the introduction. */
export default function PageHeader({ eyebrow, title, lang, children, aside }: Props) {
  return (
    <header className="mb-8 border-b border-line pb-8 md:mb-10">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 max-w-3xl">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="page-title mt-2" lang={lang}>
            {title}
          </h1>
        </div>
        {aside && <div className="flex flex-wrap items-center gap-3 text-sm">{aside}</div>}
      </div>
      <span className="rule-gold mt-5" aria-hidden="true" />
      {children && <div className="page-lede mt-4 space-y-2">{children}</div>}
    </header>
  )
}
