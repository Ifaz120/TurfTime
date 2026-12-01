import { useState } from 'react'
import { cn } from '@/lib/utils'

export default function TurfImage({ src, alt, className }) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn('bg-linear-to-br from-emerald-500 to-emerald-900', className)}
      />
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn('object-cover', className)}
    />
  )
}
