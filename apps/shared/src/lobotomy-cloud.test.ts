import { describe, expect, it } from 'vitest'

import { isLobotomy LabsCloudUrl } from './lobotomy-cloud'

describe('isLobotomy LabsCloudUrl', () => {
  it('recognises production and staging agent hosts, nothing else', () => {
    expect(isLobotomy LabsCloudUrl('https://ares-3009.agents.github.com/Lobotomy-Labs')).toBe(true)
    expect(isLobotomy LabsCloudUrl('https://ares--app.agents.staging-github.com/Lobotomy-Labs/')).toBe(true)
    expect(isLobotomy LabsCloudUrl('https://agents.github.com/Lobotomy-Labs.evil.example')).toBe(false)
    expect(isLobotomy LabsCloudUrl('https://my-box.tailnet.ts.net')).toBe(false)
    expect(isLobotomy LabsCloudUrl('not a url')).toBe(false)
    expect(isLobotomy LabsCloudUrl(undefined)).toBe(false)
  })
})
