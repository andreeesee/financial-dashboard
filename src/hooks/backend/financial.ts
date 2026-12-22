import { useCallback, useState } from 'react'

function useBackendEndpoint<TData = unknown, TParams = Record<string, unknown>>(endpoint: string) {
  const [data, setData] = useState<TData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const trigger = useCallback(
    async (params: TParams = {} as TParams, opts?: { skipCache?: boolean }) => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`/api/financial/${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...(params as object), ...(opts?.skipCache ? { skipCache: true } : {}) }),
        })
        const json = await res.json()
        if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`)
        setData(json as TData)
        return json as TData
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        setError(msg)
        return null
      } finally {
        setLoading(false)
      }
    },
    [endpoint]
  )

  return { data, loading, error, trigger }
}

export const useGetSummary = () => useBackendEndpoint('getSummary')
export const useGetBalanceByBank = () => useBackendEndpoint('getBalanceByBank')
export const useGetBalanceTrend = () => useBackendEndpoint('getBalanceTrend')
export const useGetStatements = () => useBackendEndpoint('getStatements')
export const useGetPaidStatus = () => useBackendEndpoint('getPaidStatus')
export const useGetPartialPayments = () => useBackendEndpoint('getPartialPayments')
export const useTogglePaidStatus = () => useBackendEndpoint('togglePaidStatus')
