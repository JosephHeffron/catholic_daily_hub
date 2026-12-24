import { Suspense } from 'react'
import PageHeader from '@/components/PageHeader'
import QuestionBoard from '@/components/QuestionBoard'

export const metadata = {
  title: 'Questions — Catholic Daily Hub',
  description: 'Ask about the Catholic faith, reply to others, or share something you wrote.',
}

// Static: the browser loads what the address asks for (?id=, ?page=, ?write=1, ?mine=1), so one
// page serves every question.
export default function QuestionsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Learn" title="Questions">
        <p>
          Ask about the faith, reply to someone, or share something you wrote. Everyone can read;
          writing takes a free account.
        </p>
      </PageHeader>
      {/* useSearchParams needs a Suspense boundary on a page built ahead of time. */}
      <Suspense fallback={<div className="card min-h-[24rem]" aria-busy="true" />}>
        <QuestionBoard />
      </Suspense>
    </div>
  )
}
