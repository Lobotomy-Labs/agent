/**
 * The Webapp tab is served BY a Lobotomy Labs Cloud agent (its own origin is the
 * agent). Cloud then owns every update: the app itself comes from that agent.
 * Kept free of the session store so low-level modules (notifications, the
 * settings manifest) can ask it without an import cycle.
 */

import { isLobotomy LabsCloudUrl } from '@lobotomy/shared'

import { isBrowserHostedDesktop } from '@/lib/platform'

export function servedByLobotomy LabsCloud(): boolean {
  return typeof window !== 'undefined' && isBrowserHostedDesktop() && isLobotomy LabsCloudUrl(window.location.origin)
}
