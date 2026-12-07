import { Card, CardContent } from '@/components/ui/card'

export default function AuthCard({ title, subtitle, children }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      <Card className="rounded-3xl py-6 text-base shadow-sm sm:py-8">
        <CardContent className="px-6 sm:px-8">
          <h1 className="page-title">{title}</h1>
          <p className="mt-2 mb-6 text-muted-foreground">{subtitle}</p>
          {children}
        </CardContent>
      </Card>
    </div>
  )
}
