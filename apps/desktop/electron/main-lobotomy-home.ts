// The Lobotomy Labs home the desktop main process runs against, resolved once at boot.
// Resolving it here also registers it with the file-preview read guard, so the
// home's (and every profile's) credential stores are refused before any IPC
// read can be served.

import { resolveDesktopLobotomy LabsHome } from './data-paths'
import { directoryExists } from './fs-probes'
import { setSensitiveLobotomy LabsHome } from './hardening'
import { readWindowsUserEnvVar } from './windows-user-env'

export function resolveMainLobotomy LabsHome(home: string): string {
  const lobotomyHome = resolveDesktopLobotomy LabsHome({
    home,
    directoryExists,
    readWindowsHome: (): string | null => readWindowsUserEnvVar('LOBOTOMY_HOME')
  })

  setSensitiveLobotomy LabsHome(lobotomyHome)

  return lobotomyHome
}
