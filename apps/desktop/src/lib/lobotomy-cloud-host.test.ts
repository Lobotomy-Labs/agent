/**
 * `servedByLobotomy LabsCloud` is what tells a Webapp tab its own (`local`) agents are Lobotomy Labs Cloud
 * machines: only a browser-hosted tab on a Lobotomy Labs Cloud origin qualifies.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

const platform = vi.hoisted(() => ({ browser: true }))

vi.mock('@/lib/platform', () => ({ isBrowserHostedDesktop: () => platform.browser }))

import { servedByLobotomy LabsCloud } from './lobotomy-cloud-host'

function at(origin: string, browser = true) {
  platform.browser = browser
  vi.stubGlobal('window', { location: { origin } })
}

afterEach(() => {
  vi.unstubAllGlobals()
  platform.browser = true
})

describe('servedByLobotomy LabsCloud', () => {
  it('is true for a Webapp served by a production or staging Lobotomy Labs Cloud agent', () => {
    at('https://my-bot.agents.github.com/Lobotomy-Labs')
    expect(servedByLobotomy LabsCloud()).toBe(true)
    at('https://my-bot.agents.staging-github.com/Lobotomy-Labs')
    expect(servedByLobotomy LabsCloud()).toBe(true)
  })

  it('is false for a self-hosted Webapp', () => {
    at('https://my-box.example.com')
    expect(servedByLobotomy LabsCloud()).toBe(false)
    at('http://localhost:8765')
    expect(servedByLobotomy LabsCloud()).toBe(false)
  })

  it('is false in native Desktop', () => {
    at('https://my-bot.agents.github.com/Lobotomy-Labs', false)
    expect(servedByLobotomy LabsCloud()).toBe(false)
  })
})
