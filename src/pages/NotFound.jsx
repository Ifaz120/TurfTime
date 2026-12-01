import { Link } from 'react-router-dom'
import PageWrapper from '@/components/PageWrapper'
import { Button } from '@/components/ui/button'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

export default function NotFound() {
  useDocumentTitle('Page not found')

  return (
    <PageWrapper title="404: Out of bounds" subtitle="This page does not exist.">
      <Button asChild size="lg" className="press">
        <Link to="/">Back to home</Link>
      </Button>
    </PageWrapper>
  )
}
