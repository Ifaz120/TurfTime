// Page heading and container. Props: title, subtitle, children
export default function PageWrapper({ title, subtitle, children }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-8">
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-muted-foreground">{subtitle}</p>}
      </header>
      {children}
    </div>
  )
}
