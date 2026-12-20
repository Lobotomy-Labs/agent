import { describe, expect, it } from 'vitest'

import {
  normalizeLobotomy LabsOpenString,
  pathFromLobotomy LabsDeepLink,
  pathFromOpenDeepLink,
  resolveLobotomy LabsOpenPath
} from './lobotomy-open-target'

describe('normalizeLobotomy LabsOpenString', () => {
  it('accepts hash-router paths and strips a leading hash', () => {
    expect(normalizeLobotomy LabsOpenString('/index-network/intent/1')).toBe('/index-network/intent/1')
    expect(normalizeLobotomy LabsOpenString('#/index-network/intent/1')).toBe('/index-network/intent/1')
  })

  it('maps plugin-scoped lobotomy:// deep links to the same path', () => {
    expect(normalizeLobotomy LabsOpenString('lobotomy://index-network/intent/1')).toBe('/index-network/intent/1')
    expect(normalizeLobotomy LabsOpenString('lobotomy://index-network/intent/1?focus=true')).toBe(
      '/index-network/intent/1?focus=true'
    )
  })

  it('maps lobotomy://open/… deep links by stripping the open host', () => {
    expect(normalizeLobotomy LabsOpenString('lobotomy://open/index-network/intent/1')).toBe('/index-network/intent/1')
    expect(normalizeLobotomy LabsOpenString('lobotomy://open/settings/plugins')).toBe('/settings/plugins')
  })

  it('rejects reserved lobotomy kinds and unsafe paths', () => {
    expect(normalizeLobotomy LabsOpenString('lobotomy://blueprint/morning-brief')).toBeNull()
    expect(normalizeLobotomy LabsOpenString('lobotomy://plugin/install')).toBeNull()
    expect(normalizeLobotomy LabsOpenString('https://example.com/x')).toBeNull()
    expect(normalizeLobotomy LabsOpenString('/../etc/passwd')).toBeNull()
    expect(normalizeLobotomy LabsOpenString('index-network')).toBeNull()
  })
})

describe('resolveLobotomy LabsOpenPath', () => {
  it('merges structured path + params', () => {
    expect(resolveLobotomy LabsOpenPath({ path: '/index-network/intent/1', params: { focus: 'true' } })).toBe(
      '/index-network/intent/1?focus=true'
    )
  })

  it('resolves href the same as a bare string', () => {
    expect(resolveLobotomy LabsOpenPath({ href: 'lobotomy://index-network/intent/1' })).toBe('/index-network/intent/1')
  })
})

describe('pathFromLobotomy LabsDeepLink', () => {
  it('builds the navigate path from a plugin-scoped deep-link payload', () => {
    expect(pathFromLobotomy LabsDeepLink('index-network', 'intent/1')).toBe('/index-network/intent/1')
  })

  it('builds the navigate path from lobotomy://open/… payloads', () => {
    expect(pathFromOpenDeepLink('index-network/intent/1')).toBe('/index-network/intent/1')
    expect(pathFromLobotomy LabsDeepLink('open', 'agent/42')).toBe('/agent/42')
  })

  it('ignores reserved kinds', () => {
    expect(pathFromLobotomy LabsDeepLink('blueprint', 'morning-brief')).toBeNull()
    expect(pathFromLobotomy LabsDeepLink('plugin', 'install')).toBeNull()
  })
})
