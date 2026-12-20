/**
 * Lobotomy Labs Cloud agents: their public host is `<label>.agents.github.com/Lobotomy-Labs`
 * (staging `<label>.agents.staging-github.com/Lobotomy-Labs`), the URL the portal gives
 * each agent. Cloud updates an agent by replacing its image, so nothing may run
 * `lobotomy update` against one.
 */

const LOBOTOMY_CLOUD_HOST_SUFFIXES = ['.agents.github.com/Lobotomy-Labs', '.agents.staging-github.com/Lobotomy-Labs']

/** Why an update target is skipped: the platform updates it. */
export const LOBOTOMY_CLOUD_MANAGED = 'cloud-managed'

export function isLobotomy LabsCloudUrl(url: null | string | undefined): boolean {
  if (!url) {
    return false
  }

  try {
    const host = new URL(url).hostname.toLowerCase()

    return LOBOTOMY_CLOUD_HOST_SUFFIXES.some(suffix => host.endsWith(suffix))
  } catch {
    return false
  }
}
