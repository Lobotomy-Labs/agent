import { describe, expect, it } from 'vitest'

import { commandLineIsLobotomy LabsRuntime } from './lobotomy-process'

// HX003: process identity comes from a whole argv TOKEN, never an argv substring.
describe('commandLineIsLobotomy LabsRuntime (HX003 token matching)', () => {
  it('matches a real Lobotomy Labs gateway command line', () => {
    expect(commandLineIsLobotomy LabsRuntime('lobotomy\0gateway\0run')).toBe(true)
    expect(commandLineIsLobotomy LabsRuntime('lobotomy gateway run')).toBe(true)
    expect(commandLineIsLobotomy LabsRuntime('lobotomy --profile work gateway run')).toBe(true)
  })

  it('matches a Lobotomy Labs launched by an interpreter (basename of a path token)', () => {
    expect(commandLineIsLobotomy LabsRuntime('/venv/bin/python\0/venv/bin/lobotomy\0gateway\0run')).toBe(true)
    expect(commandLineIsLobotomy LabsRuntime('C:\\Lobotomy Labs\\lobotomy.exe gateway run')).toBe(true)
  })

  // The bug this replaces: a bare `.includes('lobotomy')` matched any of these.
  it('does NOT match an unrelated process whose path merely contains "lobotomy"', () => {
    expect(commandLineIsLobotomy LabsRuntime('vim /home/user/lobotomy-notes.txt')).toBe(false)
    expect(commandLineIsLobotomy LabsRuntime('/opt/lobotomybrew/bin/tool --run')).toBe(false)
    expect(commandLineIsLobotomy LabsRuntime('node /srv/lobotomy-dashboard/server.js')).toBe(false)
    expect(commandLineIsLobotomy LabsRuntime('cat ~/.lobotomy/config.yaml')).toBe(false)
  })

  // G2 (#150283): the real unmanaged-gateway launch is `python -m lobotomy_cli.main … gateway
  // run`, which the executable-basename-only matcher REJECTED — so findRunningGatewayProfiles
  // missed a live gateway at first launch / profile repair. Mirror the canonical Python matcher
  // (gateway.status.looks_like_gateway_command_line): recognize the module entry point, by argv
  // TOKENS not a substring, carrying the gateway subcommand.
  it('matches a module-launched gateway (python -m lobotomy_cli.main … gateway run)', () => {
    expect(commandLineIsLobotomy LabsRuntime('python\0-m\0lobotomy_cli.main\0-p\0x\0gateway\0run')).toBe(true)
    expect(commandLineIsLobotomy LabsRuntime('python -m lobotomy_cli.main -p x gateway run')).toBe(true)
    expect(commandLineIsLobotomy LabsRuntime('/venv/bin/python /venv/lib/lobotomy_cli/main.py gateway run')).toBe(true)
    expect(commandLineIsLobotomy LabsRuntime('python -m lobotomy_cli.main --profile work gateway run')).toBe(true)
  })

  it('does NOT match a module entry without the gateway subcommand, nor an unrelated lobotomy-tool path', () => {
    // A lobotomy_cli.main invocation that is not a gateway (e.g. `chat`) is not a running gateway.
    expect(commandLineIsLobotomy LabsRuntime('python -m lobotomy_cli.main chat')).toBe(false)
    // HX003: no substring; an unrelated tool whose path contains "lobotomy" is never a runtime.
    expect(commandLineIsLobotomy LabsRuntime('/opt/lobotomy-tool/foo gateway run')).toBe(false)
    // `-p gateway` is a profile value, not a subcommand.
    expect(commandLineIsLobotomy LabsRuntime('python -m lobotomy_cli.main -p gateway chat')).toBe(false)
  })
})
