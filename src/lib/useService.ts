import { useApp } from '../app/AppProviders'
import { useAsync } from './hooks'
import type { CapsuleService } from '../services/capsules'

/** Runs a service query, re-running after mutations or dependency changes. */
export function useServiceQuery<T>(
  loader: (service: CapsuleService) => Promise<T>,
  deps: unknown[],
) {
  const { service, version } = useApp()
  return useAsync(() => loader(service), deps, version)
}

export function useUserLookup(ids: (string | undefined)[]) {
  const { service } = useApp()
  const key = ids.filter(Boolean).join(',')
  return useServiceQuery(
    async (svc) => {
      const users = await svc.getUsersByIds(ids.filter((id): id is string => Boolean(id)))
      return users
    },
    [key, service],
  )
}
