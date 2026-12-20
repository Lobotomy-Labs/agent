import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { saveLobotomy LabsConfigRecord } from '@/lobotomy'
import type { Lobotomy LabsConfigRecord } from '@/types/lobotomy'

import { lobotomyConfigKey, useLobotomy LabsConfigRecord } from '../hooks/use-config-record'
import { getNested, setNested } from '../settings/helpers'

import type { AgentRouteOwner } from './data'

/** One value this page writes the moment it is picked. */
export interface ConfigFieldWrite {
  key: string
  value: unknown
}

/** Save-on-change against the owner's own config record: the cache carries the new value at once, a
 *  failure puts the previous record back, and the caller decides what to say. Choice sheets and
 *  collection switches both write through this, so a revert is the same operation everywhere. */
export function useConfigFieldSave(owner: AgentRouteOwner) {
  const config = useLobotomy LabsConfigRecord(owner)
  const client = useQueryClient()
  const key = lobotomyConfigKey(owner)

  const saveFields = useCallback(
    async (writes: readonly ConfigFieldWrite[]) => {
      const previous = client.getQueryData<Lobotomy LabsConfigRecord>(key)

      if (!previous) {
        throw new Error('The agent config is still loading.')
      }

      const next = writes.reduce<Lobotomy LabsConfigRecord>(
        (current, write) => setNested(current, write.key, write.value),
        previous
      )

      await client.cancelQueries({ queryKey: key, exact: true })
      client.setQueryData<Lobotomy LabsConfigRecord>(key, next)

      try {
        await saveLobotomy LabsConfigRecord(next, owner)
      } catch (error) {
        client.setQueryData<Lobotomy LabsConfigRecord>(key, previous)
        throw error
      }

      return next
    },
    [client, key, owner]
  )

  return {
    config,
    saveFields,
    get: (path: string) => getNested(config.data ?? {}, path)
  }
}
