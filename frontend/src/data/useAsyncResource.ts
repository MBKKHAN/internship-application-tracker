import { useCallback, useEffect, useState } from 'react'

type ResourceError = { detail?: string }

function messageFrom(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'detail' in error) {
    const detail = (error as ResourceError).detail
    if (typeof detail === 'string') return detail
  }
  return 'The requested data could not be loaded'
}

export function useAsyncResource<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const reload = useCallback(() => setRevision((value) => value + 1), [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    loader()
      .then((result) => {
        if (active) setData(result)
      })
      .catch((caught: unknown) => {
        if (active) setError(messageFrom(caught))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [loader, revision])

  return { data, setData, loading, error, setError, reload }
}
