/**
 * @lobotomy belongs to the default bot only while its source has no real
 * (pre-reservation) `lobotomy` profile. With one, the roster shows exactly one
 * @lobotomy — the real profile — and the default answers to @default, so a
 * typed @lobotomy reaches the same profile the backend's message_agent does.
 */

import { describe, expect, it, vi } from 'vitest'

import { botHandle, botMentionTag, claimDefaultHandles, mergeMultiSourceRoster, resolveRosterMentions } from './data'
import { previewKind } from './row-helpers'
import type { RosterRow } from './types'

vi.mock('@lobotomy/plugin-sdk', async () => {
  const { atom } = await import('nanostores')

  return { atom, host: {}, queryClient: undefined, useQuery: vi.fn(), useValue: vi.fn() }
})

vi.mock('./shared', () => ({ getPluginCtx: () => null, ID: 'lobotomy-bots' }))

function roster(names: string[]): RosterRow[] {
  const local = { profiles: names.map(name => ({ name })) }

  // What Electron's buildAgentRoster reports for a single local source: bare-name handles.
  const union = {
    agents: names.map(profile => ({
      connectionId: 'local',
      connectionKind: 'local' as const,
      connectionLabel: 'This device',
      handle: profile,
      profile,
      targetProfile: profile
    })),
    primaryConnectionId: 'local'
  }

  return mergeMultiSourceRoster(local, union, 'local').profiles as RosterRow[]
}

describe('the @lobotomy handle', () => {
  it.each([
    [['default', 'researcher'], 'default'],
    [['default', 'lobotomy', 'researcher'], 'lobotomy']
  ])('roster %j shows one @lobotomy and a typed @lobotomy reaches %s', (names, owner) => {
    const rows = roster(names)
    const handles = rows.map(row => botHandle(row.name, row))

    expect(handles.filter(handle => handle === 'lobotomy')).toHaveLength(1)
    expect(rows.map(row => botMentionTag(row)).filter(tag => tag === 'lobotomy')).toHaveLength(1)
    expect(resolveRosterMentions('@lobotomy ping', rows, { name: 'researcher' }).map(row => row.name)).toEqual([owner])
  })

  it('names the default @default once a real lobotomy profile holds the handle', () => {
    const rows = roster(['default', 'lobotomy', 'researcher'])
    const byName = Object.fromEntries(rows.map(row => [row.name, botHandle(row.name, row)]))

    expect(byName).toEqual({ default: 'default', lobotomy: 'lobotomy', researcher: 'researcher' })
    expect(resolveRosterMentions('@default ping', rows, { name: 'researcher' }).map(row => row.name)).toEqual(['default'])
  })

  it('keeps each source separate: a remote lobotomy profile does not rename the local default', () => {
    const rows = claimDefaultHandles<Partial<RosterRow>>([
      { connectionId: 'local', name: 'default' },
      { connectionId: 'mini', name: 'default' },
      { connectionId: 'mini', name: 'lobotomy' }
    ])

    expect(rows.map(row => botHandle(String(row.name), row))).toEqual(['lobotomy', 'default', 'lobotomy'])
  })

  it("never lets a source's stale 'lobotomy' handle on its default answer @lobotomy", () => {
    // An older backend labels its default @lobotomy even beside a real lobotomy profile.
    const rows = claimDefaultHandles<RosterRow>([
      { connectionId: 'mini', handle: 'lobotomy', name: 'default', remoteSource: true },
      { connectionId: 'mini', handle: 'lobotomy', name: 'lobotomy', remoteSource: true },
      { connectionId: 'local', name: 'researcher' }
    ])

    expect(resolveRosterMentions('@lobotomy ping', rows, { name: 'researcher' }).map(row => row.name)).toEqual(['lobotomy'])
  })

  it('names a DM sender in a row preview by its roster handle', () => {
    const rows = claimDefaultHandles<RosterRow>(
      ['default', 'lobotomy', 'researcher'].map(name => ({ connectionId: 'local', name }))
    )

    const sender = (name: string, list: RosterRow[]) =>
      previewKind(`Message from 🤖 ${name} (@x): hi`, list, 'local').fromBot

    expect([sender('default', rows), sender('lobotomy', rows)]).toEqual(['default', 'lobotomy'])
    // No real lobotomy profile: the default is still @lobotomy (#89484).
    expect(sender('default', claimDefaultHandles<RosterRow>([{ connectionId: 'local', name: 'default' }]))).toBe(
      'lobotomy'
    )
  })
})
