import { useApi } from '@/lib/useApi'

// Whether Pay now can be offered. False while loading or if the server has no gateway,
// so the form falls back to Pay at the Turf.
export function usePaymentsOn() {
  const { data } = useApi('/api/payments/config')
  return Boolean(data?.online)
}
