import { contextBridge, ipcRenderer, webFrame, webUtils } from 'electron'

import { unwrapCloudSignInIpc } from '../../shared/src/cloud-signin-ipc'

import type { DesktopDefaultProfileChange, DesktopProfileRoute } from './desktop-profile'
import type { GatewayServiceBridge, GatewayServiceStatus } from './gateway-service-types'
import type { HudModifierApi, HudModifierStatus } from './hud-modifier-types'
import { customWindowControlsEnabled } from './window-controls'

// Which translucency the OS can back. Asked synchronously because the renderer
// needs it before its first paint, and answered by main because deciding it
// needs `os.release()` — a sandboxed preload may only require electron, events,
// timers and url, so importing node:os here throws before contextBridge runs
// and takes the ENTIRE bridge down with it (window.lobotomyDesktop undefined =>
// "Desktop IPC bridge is unavailable"). No reply means no glass, which degrades
// to an ordinary opaque window rather than a page thinned over nothing.
const translucencySupport = ipcRenderer.sendSync('lobotomy:translucency:support')
const hudWindowing = ipcRenderer.sendSync('lobotomy:hud:windowing')
const hudNativeDrag = hudWindowing?.nativeDrag === true

const launchFlags: { localModels?: boolean; assumeFreshInstall?: boolean; launchId?: string } | undefined =
  ipcRenderer.sendSync('lobotomy:feature-flags')

// Local, sanitized skin payload for the first renderer theme paint. This does
// not wait on `gateway.ready`, so an unreachable remote primary cannot force
// the built-in palette over the skin configured on this machine.
const localSkin = ipcRenderer.sendSync('lobotomy:skin:local')

// This machine's UI preferences store (#145213), read before the first paint so
// a preference set in another window or in this machine's Webapp paints at once.
const uiPreferencesSnapshot = ipcRenderer.sendSync('lobotomy:ui-preferences:snapshot')

contextBridge.exposeInMainWorld('lobotomyDesktop', {
  glassSupported: translucencySupport?.glass === true,
  translucencySupported: translucencySupport?.translucency === true,
  // Launch-flag fact: the app was started with --local, so the renderer may
  // show the local-models surfaces. Static for the window's lifetime.
  localModelsEnabled: launchFlags?.localModels === true,
  // Dev-only launch fact: an unpackaged app started with --fresh-install, so
  // onboarding treats this launch as a fresh install. Always false when packaged.
  assumeFreshInstall: launchFlags?.assumeFreshInstall === true,
  // This app launch's id: the same in every window until the app quits.
  launchId: typeof launchFlags?.launchId === 'string' ? launchFlags.launchId : undefined,
  localSkin: localSkin && typeof localSkin === 'object' ? localSkin : null,
  uiPreferences: {
    snapshot: uiPreferencesSnapshot && typeof uiPreferencesSnapshot === 'object' ? uiPreferencesSnapshot : null,
    read: () => ipcRenderer.invoke('lobotomy:ui-preferences:read'),
    write: payload => ipcRenderer.invoke('lobotomy:ui-preferences:write', payload),
    onChanged: callback => {
      const listener = (_event, snapshot) => callback(snapshot)
      ipcRenderer.on('lobotomy:ui-preferences:changed', listener)

      return () => ipcRenderer.removeListener('lobotomy:ui-preferences:changed', listener)
    }
  },
  getConnection: (profile, opts) => ipcRenderer.invoke('lobotomy:connection', profile, opts).then(unwrapCloudSignInIpc),
  // Loopback origin that hosts YouTube's player for the file:// renderer.
  getEmbedHostOrigin: () => ipcRenderer.invoke('lobotomy:embed-host:origin'),
  // Registry-scoped backend resolution: { connectionId, profile } → descriptor.
  getConnectionFor: payload => ipcRenderer.invoke('lobotomy:connection:for', payload).then(unwrapCloudSignInIpc),
  getProfileRoutes: (profiles, connectionId) =>
    ipcRenderer.invoke('lobotomy:plugin-profile-routes', profiles, connectionId),
  revalidateConnection: (opts?: { connectionId?: null | string; force?: boolean; primary?: boolean }) =>
    ipcRenderer.invoke('lobotomy:connection:revalidate', opts),
  getGatewayWsUrl: (profile, options) =>
    ipcRenderer
      .invoke('lobotomy:gateway:ws-url', profile, options?.wake ? { wake: true } : undefined)
      .then(unwrapCloudSignInIpc),
  // Registry-scoped fresh WS URL: { connectionId, profile } → result shape of
  // getGatewayWsUrl, minted against that connection's backend.
  getGatewayWsUrlFor: payload => ipcRenderer.invoke('lobotomy:gateway:ws-url-for', payload).then(unwrapCloudSignInIpc),
  // { connectionId, profile, pluginId, path } → one-use local plugin socket URL, null, or { refused: 'permission' }.
  getPluginWsUrl: payload => ipcRenderer.invoke('lobotomy:plugin:ws-url', payload),
  // Union agent roster across every registered connection.
  getAgentRoster: () => ipcRenderer.invoke('lobotomy:agents:roster'),
  openSessionWindow: (sessionId, opts) => ipcRenderer.invoke('lobotomy:window:openSession', sessionId, opts),
  openSessionInTerminal: (sessionId, opts) => ipcRenderer.invoke('lobotomy:window:openInTerminal', sessionId, opts),
  openWindow: (options?: DesktopProfileRoute) => ipcRenderer.invoke('lobotomy:window:openInstance', options),
  openBrowserWindow: tabId => ipcRenderer.invoke('lobotomy:window:openBrowser', tabId),
  windowRelay: {
    send: payload => ipcRenderer.send('lobotomy:window:relay', payload),
    onMessage: callback => {
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('lobotomy:window:relay', listener)

      return () => ipcRenderer.removeListener('lobotomy:window:relay', listener)
    }
  },
  onBrowserPopoutClosed: callback => {
    const listener = (_event, tabId) => callback(tabId)
    ipcRenderer.on('lobotomy:browser-popout:closed', listener)

    return () => ipcRenderer.removeListener('lobotomy:browser-popout:closed', listener)
  },
  claimAmbientCue: key => ipcRenderer.invoke('lobotomy:ambient:claim', key),
  windowControls: {
    custom: customWindowControlsEnabled(),
    minimize: () => ipcRenderer.send('lobotomy:window-control', 'minimize'),
    toggleMaximize: () => ipcRenderer.send('lobotomy:window-control', 'toggle-maximize'),
    close: () => ipcRenderer.send('lobotomy:window-control', 'close')
  },
  wakeIndicator: {
    getState: () => ipcRenderer.invoke('lobotomy:wake-indicator:get'),
    setState: state => ipcRenderer.send('lobotomy:wake-indicator:set', state),
    onState: callback => {
      const listener = (_event, state) => callback(state)
      ipcRenderer.on('lobotomy:wake-indicator:state', listener)

      return () => ipcRenderer.removeListener('lobotomy:wake-indicator:state', listener)
    }
  },
  chatOnboarding: {
    size: mode => ipcRenderer.send('lobotomy:window:size', mode)
  },
  petOverlay: {
    // Main renderer → main process: window lifecycle + drag. `request` is
    // `{ bounds, screen }`; resolves with the screen bounds it actually used.
    open: request => ipcRenderer.invoke('lobotomy:pet-overlay:open', request),
    close: () => ipcRenderer.invoke('lobotomy:pet-overlay:close'),
    setBounds: bounds => ipcRenderer.send('lobotomy:pet-overlay:set-bounds', bounds),
    setIgnoreMouse: ignore => ipcRenderer.send('lobotomy:pet-overlay:ignore-mouse', ignore),
    // Flip the overlay focusable (and focus it) while the composer needs keys.
    setFocusable: focusable => ipcRenderer.send('lobotomy:pet-overlay:set-focusable', focusable),
    // Main renderer → overlay (forwarded by main): push the latest pet state.
    pushState: payload => ipcRenderer.send('lobotomy:pet-overlay:state', payload),
    // Overlay → main renderer (forwarded by main): pop back in / composer submit.
    control: payload => ipcRenderer.send('lobotomy:pet-overlay:control', payload),
    // Overlay subscribes to state pushes.
    onState: callback => {
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('lobotomy:pet-overlay:state', listener)

      return () => ipcRenderer.removeListener('lobotomy:pet-overlay:state', listener)
    },
    // Main renderer subscribes to overlay control messages.
    onControl: callback => {
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('lobotomy:pet-overlay:control', listener)

      return () => ipcRenderer.removeListener('lobotomy:pet-overlay:control', listener)
    }
  },
  // HUD mode: the chrome-free floating chat. A full app renderer (own gateway)
  // sized as a floating bar, so it mounts the real composer. Main owns the
  // window; `onChanged` keeps every window's toggle truthful.
  hud: {
    nativeDrag: hudNativeDrag,
    windowing: {
      clientPlacement: hudWindowing?.clientPlacement !== false,
      controlDrag: hudWindowing?.controlDrag === true,
      nativeDrag: hudNativeDrag,
      solid: hudWindowing?.solid === true,
      workspaceTransfer: hudWindowing?.workspaceTransfer === true
    },
    open: request => ipcRenderer.invoke('lobotomy:hud:open', request),
    close: () => ipcRenderer.invoke('lobotomy:hud:close'),
    setIgnoreMouse: ignore => ipcRenderer.send('lobotomy:hud:ignore-mouse', ignore),
    beginMove: () => ipcRenderer.send('lobotomy:hud:begin-move'),
    endMove: () => ipcRenderer.send('lobotomy:hud:end-move'),
    moveBy: delta => ipcRenderer.send('lobotomy:hud:move-by', delta),
    setWorkspaceTransfer: transferring => ipcRenderer.send('lobotomy:hud:workspace-transfer', transferring),
    setBounds: bounds => ipcRenderer.send('lobotomy:hud:set-bounds', bounds),
    resetLayout: () => ipcRenderer.invoke('lobotomy:hud:reset-layout'),
    // Whether the band covers the window below the bar. Main pairs it with the
    // user's translucency setting to decide the native frost (macOS vibrancy /
    // Windows 11 DWM backdrop) — see hudFrostFor.
    setFrost: showing => ipcRenderer.invoke('lobotomy:hud:frost', showing),
    // The HUD tells main which session it is on; main hands that back to the
    // app window when the HUD closes, so the app can re-home onto it.
    setSession: sessionId => ipcRenderer.send('lobotomy:hud:session', sessionId),
    onGoto: callback => {
      const listener = (_event, sessionId) => callback(sessionId)
      ipcRenderer.on('lobotomy:hud:goto', listener)

      return () => ipcRenderer.removeListener('lobotomy:hud:goto', listener)
    },
    onChanged: callback => {
      const listener = (_event, state) => callback(state)
      ipcRenderer.on('lobotomy:hud:changed', listener)

      return () => ipcRenderer.removeListener('lobotomy:hud:changed', listener)
    },
    // Linux only, and silent elsewhere: where the cursor is, in page
    // coordinates, or null when it has left the window. Stands in for the
    // mousemove that `setIgnoreMouseEvents(true, { forward: true })` delivers on
    // macOS and Windows but not here.
    onCursor: callback => {
      const listener = (_event, point) => callback(point)
      ipcRenderer.on('lobotomy:hud:cursor', listener)

      return () => ipcRenderer.removeListener('lobotomy:hud:cursor', listener)
    },
    // Main's game-overlay watch: whether a fullscreen app (a game) is under
    // the HUD, so the renderer can step back to the low-opacity overlay
    // treatment while one owns the screen.
    onGameOverlay: callback => {
      const listener = (_event, state) => callback(state)
      ipcRenderer.on('lobotomy:hud:game-overlay', listener)

      return () => ipcRenderer.removeListener('lobotomy:hud:game-overlay', listener)
    }
  },
  hudModifier: {
    getSettings: () => ipcRenderer.invoke('lobotomy:hud-modifier:settings:get'),
    setEnabled: enabled => ipcRenderer.invoke('lobotomy:hud-modifier:settings:set', enabled),
    openPermissionSettings: () => ipcRenderer.invoke('lobotomy:hud-modifier:permission'),
    onStatus: callback => {
      const listener = (_event: Electron.IpcRendererEvent, status: HudModifierStatus) => callback(status)
      ipcRenderer.on('lobotomy:hud-modifier:status', listener)

      return () => ipcRenderer.removeListener('lobotomy:hud-modifier:status', listener)
    }
  } satisfies HudModifierApi,
  // macOS native screenshot gesture; captures require a main-issued request.
  screenshot:
    process.platform === 'darwin'
      ? {
          getSettings: () => ipcRenderer.invoke('lobotomy:screenshot:settings:get'),
          setEnabled: enabled => ipcRenderer.invoke('lobotomy:screenshot:settings:set', enabled),
          openPermissionSettings: kind => ipcRenderer.invoke('lobotomy:screenshot:permission', kind),
          capture: requestId => ipcRenderer.invoke('lobotomy:screenshot:capture', requestId),
          onStatus: callback => {
            const listener = (_event, status) => callback(status)
            ipcRenderer.on('lobotomy:screenshot:status', listener)

            return () => ipcRenderer.removeListener('lobotomy:screenshot:status', listener)
          },
          onRequest: callback => {
            const channel = 'lobotomy:screenshot:request'
            const listener = (_event, requestId) => callback(requestId)

            if (ipcRenderer.listenerCount(channel) === 0) {
              ipcRenderer.send('lobotomy:screenshot:subscribe', true)
            }

            ipcRenderer.on(channel, listener)

            return () => {
              ipcRenderer.removeListener(channel, listener)

              if (ipcRenderer.listenerCount(channel) === 0) {
                ipcRenderer.send('lobotomy:screenshot:subscribe', false)
              }
            }
          }
        }
      : undefined,
  // Quick Entry: the global-hotkey mini composer window. Main owns the OS
  // shortcut + the persisted preference; the quick window only captures text
  // and hands it back, and the primary renderer submits it through the normal
  // prompt path.
  quickEntry: {
    getSettings: () => ipcRenderer.invoke('lobotomy:quick-entry:settings:get'),
    setSettings: patch => ipcRenderer.invoke('lobotomy:quick-entry:settings:set', patch),
    // Invoke returns the delivery result so the draft is not lost (#85590).
    submit: payload => ipcRenderer.invoke('lobotomy:quick-entry:submit', payload),
    // Main cannot invoke the primary renderer, so it receives this ack (#85590).
    ackSubmit: (correlationId, result) => ipcRenderer.send('lobotomy:quick-entry:ack', { correlationId, result }),
    dismiss: () => ipcRenderer.send('lobotomy:quick-entry:dismiss'),
    // Quick window only: other apps' windows by name, capture of the one picked,
    // and dropping a captured image the user removed before sending.
    listWindows: () => ipcRenderer.invoke('lobotomy:quick-entry:windows'),
    captureWindow: choiceId => ipcRenderer.invoke('lobotomy:quick-entry:capture-window', choiceId),
    releaseWindow: attachmentId => ipcRenderer.invoke('lobotomy:quick-entry:release-window', attachmentId),
    // Primary renderer → main → quick window: gateway connection state + the
    // recent-session options the target picker offers. Main caches the latest
    // payload so a freshly spawned quick window starts from truth.
    pushState: payload => ipcRenderer.send('lobotomy:quick-entry:state', payload),
    // Quick window subscribes to those pushes.
    onState: callback => {
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('lobotomy:quick-entry:state', listener)

      return () => ipcRenderer.removeListener('lobotomy:quick-entry:state', listener)
    },
    // Main → primary renderer: a submit captured by the quick window.
    onSubmit: callback => {
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('lobotomy:quick-entry:submit', listener)

      return () => ipcRenderer.removeListener('lobotomy:quick-entry:submit', listener)
    },
    // Main → quick window: you were just summoned (reset draft + refocus).
    onShown: callback => {
      const listener = () => callback()
      ipcRenderer.on('lobotomy:quick-entry:shown', listener)

      return () => ipcRenderer.removeListener('lobotomy:quick-entry:shown', listener)
    },
    // Main → quick window: the outcome of a submit whose relay already timed
    // out. Delivery is now KNOWN — reconcile the unknown state instead of
    // leaving the user to resend a prompt that may already be delivered.
    onLateResult: callback => {
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('lobotomy:quick-entry:late-result', listener)

      return () => ipcRenderer.removeListener('lobotomy:quick-entry:late-result', listener)
    }
  },
  getBootProgress: () => ipcRenderer.invoke('lobotomy:boot-progress:get'),
  getConnectionConfig: profile => ipcRenderer.invoke('lobotomy:connection-config:get', profile),
  transferSource: profile => ipcRenderer.invoke('lobotomy:transfer-source', profile),
  saveConnectionConfig: payload => ipcRenderer.invoke('lobotomy:connection-config:save', payload),
  applyConnectionConfig: payload => ipcRenderer.invoke('lobotomy:connection-config:apply', payload),
  testConnectionConfig: payload => ipcRenderer.invoke('lobotomy:connection-config:test', payload),
  // Plugin SDK host.setProfileBackend / clearProfileBackend: main confirms
  // natively before a plugin's backend serves, or stops serving, a profile.
  setProfileBackend: payload => ipcRenderer.invoke('lobotomy:profile-backend:set', payload),
  confirmSetProfileBackend: payload => ipcRenderer.invoke('lobotomy:profile-backend:confirm-set', payload),
  clearProfileBackend: payload => ipcRenderer.invoke('lobotomy:profile-backend:clear', payload),
  confirmClearProfileBackend: payload => ipcRenderer.invoke('lobotomy:profile-backend:confirm-clear', payload),
  // Opt-in OS-keychain encryption for stored gateway secrets (default off —
  // see secret-storage-policy.ts). get never touches the OS keychain.
  getSecretStorageEncryption: () => ipcRenderer.invoke('lobotomy:secret-storage:get'),
  setSecretStorageEncryption: (on: boolean) => ipcRenderer.invoke('lobotomy:secret-storage:set', on),
  // v2 multi-connection registry: named agent sources (local / remote / cloud / ssh).
  connections: {
    list: () => ipcRenderer.invoke('lobotomy:connections:list'),
    save: payload => ipcRenderer.invoke('lobotomy:connections:save', payload),
    remove: id => ipcRenderer.invoke('lobotomy:connections:remove', id),
    setPrimary: id => ipcRenderer.invoke('lobotomy:connections:set-primary', id),
    setLaunchMode: mode => ipcRenderer.invoke('lobotomy:connections:set-launch-mode', mode),
    setLastUsed: id => ipcRenderer.invoke('lobotomy:connections:set-last-used', id),
    test: id => ipcRenderer.invoke('lobotomy:connections:test', id),
    updateManaged: id => ipcRenderer.invoke('lobotomy:connections:update-managed', id),
    // Fan out `lobotomy update` to every eligible registered connection.
    // Optional excludeIds skips rows the caller updates through another path.
    updateAll: options => ipcRenderer.invoke('lobotomy:connections:update-all', options),
    // Registry lifecycle push (main → renderer): a connection was removed or
    // materially edited, so secondaries scoped to it must be disposed (and,
    // for edits, re-dialed at the new target).
    onChanged: callback => {
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('lobotomy:connections:changed', listener)

      return () => ipcRenderer.removeListener('lobotomy:connections:changed', listener)
    }
  },
  sshConfigHosts: () => ipcRenderer.invoke('lobotomy:ssh-config:hosts'),
  sshResolveHost: host => ipcRenderer.invoke('lobotomy:ssh-config:resolve', host),
  probeConnectionConfig: remoteUrl => ipcRenderer.invoke('lobotomy:connection-config:probe', remoteUrl),
  // `options` lets a registry-editor draft sign in BEFORE it is saved: the
  // main process settles the draft's connection id up front so the login
  // window writes into the per-connection cookie jar the saved entry will
  // read (not the legacy shared jar an unsaved URL would fall back to).
  oauthLoginConnectionConfig: (remoteUrl, options) =>
    ipcRenderer.invoke('lobotomy:connection-config:oauth-login', remoteUrl, options),
  oauthLogoutConnectionConfig: remoteUrl => ipcRenderer.invoke('lobotomy:connection-config:oauth-logout', remoteUrl),
  // Lobotomy Labs Cloud: one system-browser sign-in powers discovery + silent
  // per-agent sign-in (portal token exchange).
  cloud: {
    status: () => ipcRenderer.invoke('lobotomy:cloud:status'),
    login: () => ipcRenderer.invoke('lobotomy:cloud:login'),
    cancelLogin: () => ipcRenderer.invoke('lobotomy:cloud:login-cancel'),
    loginUrl: () => ipcRenderer.invoke('lobotomy:cloud:login-url'),
    logout: () => ipcRenderer.invoke('lobotomy:cloud:logout'),
    discover: () => ipcRenderer.invoke('lobotomy:cloud:discover'),
    agentSignIn: (dashboardUrl, agentId) => ipcRenderer.invoke('lobotomy:cloud:agent-sign-in', dashboardUrl, agentId)
  },
  profile: {
    getDefault: () => ipcRenderer.invoke('lobotomy:profile:default:get'),
    setDefault: (route: DesktopProfileRoute) => ipcRenderer.invoke('lobotomy:profile:default:set', route),
    onDefaultChanged: (callback: (route: DesktopProfileRoute | null, change?: DesktopDefaultProfileChange) => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        route: DesktopProfileRoute | null,
        change?: DesktopDefaultProfileChange
      ) => callback(route, change)
      ipcRenderer.on('lobotomy:profile:default:changed', listener)

      return () => ipcRenderer.removeListener('lobotomy:profile:default:changed', listener)
    },
    get: () => ipcRenderer.invoke('lobotomy:profile:get'),
    remember: name => ipcRenderer.invoke('lobotomy:profile:remember', name),
    importConnections: (record: Record<string, string>) =>
      ipcRenderer.invoke('lobotomy:profile:connections:import', record),
    rememberConnection: (connectionId: string, profile: string) =>
      ipcRenderer.invoke('lobotomy:profile:connections:remember', connectionId, profile),
    set: name => ipcRenderer.invoke('lobotomy:profile:set', name)
  },
  // Main answers with its envelope (apps/shared/src/cloud-signin-ipc.ts): the
  // remote body, a refused Cloud sign-in, or an expected 404 (which Electron
  // would otherwise log with a stack), each its own variant, never by shape.
  api: request => ipcRenderer.invoke('lobotomy:api', request).then(unwrapCloudSignInIpc),
  notify: payload => ipcRenderer.invoke('lobotomy:notify', payload),
  notifySupported: () => ipcRenderer.invoke('lobotomy:notify:supported'),
  claimStartupLatency: () => ipcRenderer.invoke('lobotomy:startup-latency:claim'),
  requestMicrophoneAccess: () => ipcRenderer.invoke('lobotomy:requestMicrophoneAccess'),
  readWindowBelow: () => ipcRenderer.invoke('lobotomy:window:readBelow'),
  readFileDataUrl: filePath => ipcRenderer.invoke('lobotomy:readFileDataUrl', filePath),
  readFileDataUrlForAttach: filePath => ipcRenderer.invoke('lobotomy:readFileDataUrlForAttach', filePath),
  dataUrlReadMax: {
    get: () => ipcRenderer.invoke('lobotomy:data-url-read-max:get'),
    set: maxMb => ipcRenderer.invoke('lobotomy:data-url-read-max:set', maxMb)
  },
  readFileText: (filePath, options) => ipcRenderer.invoke('lobotomy:readFileText', filePath, options),
  readPluginSource: (filePath: string) => ipcRenderer.invoke('lobotomy:readPluginSource', filePath),
  selectPaths: options => ipcRenderer.invoke('lobotomy:selectPaths', options),
  selectSavePath: options => ipcRenderer.invoke('lobotomy:selectSavePath', options),
  saveTextFileAs: request => ipcRenderer.invoke('lobotomy:saveTextFileAs', request),
  writeClipboard: text => ipcRenderer.invoke('lobotomy:writeClipboard', text),
  readClipboard: () => ipcRenderer.invoke('lobotomy:readClipboard'),
  saveGatewayFile: payload => ipcRenderer.invoke('lobotomy:saveGatewayFile', payload),
  saveImageFromUrl: url => ipcRenderer.invoke('lobotomy:saveImageFromUrl', url),
  contextMenuEdit: command => ipcRenderer.invoke('lobotomy:context-menu:edit', command),
  contextMenuCopyImage: () => ipcRenderer.invoke('lobotomy:context-menu:copy-image'),
  contextMenuSpellcheck: action => ipcRenderer.invoke('lobotomy:context-menu:spellcheck', action),
  contextMenuGuestAddWord: payload => ipcRenderer.invoke('lobotomy:context-menu:guest-add-word', payload),
  spellcheckDictionary: (op, word) => ipcRenderer.invoke('lobotomy:spellcheck:dictionary', { op, word }),
  onContextMenuSpellcheck: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('lobotomy:context-menu-spellcheck', listener)

    return () => ipcRenderer.removeListener('lobotomy:context-menu-spellcheck', listener)
  },
  saveImageBuffer: (data, ext, name) => ipcRenderer.invoke('lobotomy:saveImageBuffer', { data, ext, name }),
  capturePreview: payload => ipcRenderer.invoke('lobotomy:capturePreview', payload),
  savePastedText: text => ipcRenderer.invoke('lobotomy:savePastedText', { text }),
  saveClipboardImage: () => ipcRenderer.invoke('lobotomy:saveClipboardImage'),
  getPathForFile: file => {
    try {
      return webUtils.getPathForFile(file) || ''
    } catch {
      return ''
    }
  },
  normalizePreviewTarget: (target, baseDir) => ipcRenderer.invoke('lobotomy:normalizePreviewTarget', target, baseDir),
  watchPreviewFile: url => ipcRenderer.invoke('lobotomy:watchPreviewFile', url),
  watchDirectory: dir => ipcRenderer.invoke('lobotomy:watchDirectory', dir),
  stopPreviewFileWatch: id => ipcRenderer.invoke('lobotomy:stopPreviewFileWatch', id),
  setActiveWork: payload => ipcRenderer.send('lobotomy:active-work', payload),
  scheduleStreamWorkWake: (token, delayMs) => ipcRenderer.send('lobotomy:stream-work-wake', { token, delayMs }),
  onStreamWorkWake: callback => {
    const listener = (_event, token) => callback(token)
    ipcRenderer.on('lobotomy:stream-work-ready', listener)

    return () => ipcRenderer.removeListener('lobotomy:stream-work-ready', listener)
  },
  setTitleBarTheme: payload => ipcRenderer.send('lobotomy:titlebar-theme', payload),
  setNativeTheme: mode => ipcRenderer.send('lobotomy:native-theme', mode),
  setTranslucency: payload => ipcRenderer.send('lobotomy:translucency', payload),
  setKeepAwake: mode => ipcRenderer.send('lobotomy:keep-awake', mode),
  // Once per computer, after a timed sleep interrupted a turn with keep-awake off.
  onKeepAwakeOffer: callback => {
    const listener = () => callback()
    ipcRenderer.on('lobotomy:keep-awake-offer', listener)

    return () => ipcRenderer.removeListener('lobotomy:keep-awake-offer', listener)
  },
  minimizeToTray: {
    get: () => ipcRenderer.invoke('lobotomy:minimize-to-tray:get'),
    set: on => ipcRenderer.invoke('lobotomy:minimize-to-tray:set', on),
    onChanged: callback => {
      const listener = (_event, status) => callback(status)
      ipcRenderer.on('lobotomy:minimize-to-tray:changed', listener)

      return () => ipcRenderer.removeListener('lobotomy:minimize-to-tray:changed', listener)
    }
  },
  gatewayService: {
    get: () => ipcRenderer.invoke('lobotomy:gateway-service:get'),
    set: enabled => ipcRenderer.invoke('lobotomy:gateway-service:set', enabled),
    onChanged: callback => {
      const listener = (_event: unknown, status: GatewayServiceStatus) => callback(status)
      ipcRenderer.on('lobotomy:gateway-service:changed', listener)

      return () => ipcRenderer.removeListener('lobotomy:gateway-service:changed', listener)
    }
  } satisfies GatewayServiceBridge,
  setDisableF12: blocked => ipcRenderer.send('lobotomy:devtools:disable-f12', blocked),
  setF12ShortcutActive: active => ipcRenderer.send('lobotomy:f12ShortcutActive', Boolean(active)),
  onF12Shortcut: callback => {
    const listener = (_event, input) => callback(input)
    ipcRenderer.on('lobotomy:f12-shortcut', listener)

    return () => ipcRenderer.removeListener('lobotomy:f12-shortcut', listener)
  },
  setArchiveUndoShortcutActive: active => ipcRenderer.send('lobotomy:archiveUndoShortcutActive', Boolean(active)),
  onUndoShortcut: callback => {
    const listener = (_event: Electron.IpcRendererEvent, source?: 'menu') => callback(source)
    ipcRenderer.on('lobotomy:undo-shortcut', listener)

    return () => ipcRenderer.removeListener('lobotomy:undo-shortcut', listener)
  },
  setPreviewShortcutActive: active => ipcRenderer.send('lobotomy:previewShortcutActive', Boolean(active)),
  setPreviewGuestHidden: (webContentsId, hidden) =>
    ipcRenderer.send('lobotomy:preview-guest-hidden', { webContentsId, hidden: Boolean(hidden) }),
  beginPreviewGuestActivity: webContentsId => ipcRenderer.invoke('lobotomy:preview-guest-activity:begin', webContentsId),
  endPreviewGuestActivity: token => ipcRenderer.invoke('lobotomy:preview-guest-activity:end', token),
  executePreviewGuestScript: (token, code) => ipcRenderer.invoke('lobotomy:preview-guest-activity:script', token, code),
  syncPreviewSignins: request => ipcRenderer.invoke('lobotomy:preview-signins:sync', request),
  migratePreviewSigninsForProfile: (request: { oldProfile: string; newProfile: string }) =>
    ipcRenderer.invoke('lobotomy:preview-signins:profile-renamed', request),
  dropPreviewSigninsForProfile: (request: { profile: string }) =>
    ipcRenderer.invoke('lobotomy:preview-signins:profile-deleted', request),
  openExternal: url => ipcRenderer.invoke('lobotomy:openExternal', url),
  freeTierChallenge: {
    // Load the account service's challenge page in a hidden window (revealed
    // only if the page asks for the human). Resolves with how it ended.
    run: request => ipcRenderer.invoke('lobotomy:freeTierChallenge:run', request)
  },
  mcpOauth: {
    // One-shot loopback listener for MCP OAuth against remote backends: bind
    // on this machine, hand redirectUri to mcp.servers.oauth.start, then wait
    // for the provider redirect and relay code/state via oauth.callback.
    listen: () => ipcRenderer.invoke('lobotomy:mcp-oauth:listen'),
    wait: (id, timeoutMs) => ipcRenderer.invoke('lobotomy:mcp-oauth:wait', id, timeoutMs),
    cancel: id => ipcRenderer.invoke('lobotomy:mcp-oauth:cancel', id)
  },
  openPreviewInBrowser: url => ipcRenderer.invoke('lobotomy:openPreviewInBrowser', url),
  reachPreviewUrl: url => ipcRenderer.invoke('lobotomy:preview:reach', url),
  setActiveConnectionRoute: route => ipcRenderer.send('lobotomy:connection:active-route', route),
  fetchLinkTitle: url => ipcRenderer.invoke('lobotomy:fetchLinkTitle', url),
  resolveFavicon: url => ipcRenderer.invoke('lobotomy:resolveFavicon', url),
  sanitizeWorkspaceCwd: cwd => ipcRenderer.invoke('lobotomy:workspace:sanitize', cwd),
  settings: {
    getDefaultProjectDir: () => ipcRenderer.invoke('lobotomy:setting:defaultProjectDir:get'),
    setDefaultProjectDir: dir => ipcRenderer.invoke('lobotomy:setting:defaultProjectDir:set', dir),
    pickDefaultProjectDir: () => ipcRenderer.invoke('lobotomy:setting:defaultProjectDir:pick')
  },
  preparedSubmissions: {
    read: () => ipcRenderer.invoke('lobotomy:prepared-submissions:read'),
    update: (key, entry) => ipcRenderer.invoke('lobotomy:prepared-submissions:update', key, entry),
    compareAndSet: (key, expected, entry) =>
      ipcRenderer.invoke('lobotomy:prepared-submissions:compare-and-set', key, expected, entry)
  },
  zoom: {
    // Current zoom of this window, as { level, percent }.
    get: () => ipcRenderer.invoke('lobotomy:zoom:get'),
    // Synchronous zoom factor (1 = 100%). Coordinate math needs it in the
    // same tick as the event it converts, so no IPC round-trip here.
    factor: () => webFrame.getZoomFactor(),
    setPercent: percent => ipcRenderer.send('lobotomy:zoom:set-percent', percent),
    // Fires on every zoom change, including the Ctrl/Cmd +/-/0 shortcuts,
    // so the settings UI can stay in sync with the keyboard.
    onChanged: callback => {
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('lobotomy:zoom:changed', listener)

      return () => ipcRenderer.removeListener('lobotomy:zoom:changed', listener)
    }
  },
  revealLogs: () => ipcRenderer.invoke('lobotomy:logs:reveal'),
  takeCrashRecoveryNotices: () => ipcRenderer.invoke('lobotomy:crash-notice:take'),
  getRecentLogs: () => ipcRenderer.invoke('lobotomy:logs:recent'),
  // Fire-and-forget: persists a renderer error-boundary catch (with component
  // stack) to desktop.log so crashes survive the window (#79428).
  reportRendererError: report => ipcRenderer.send('lobotomy:logs:renderer-error', report),
  logLine: (line: string): void => ipcRenderer.send('lobotomy:logs:renderer-line', line),
  readDir: dirPath => ipcRenderer.invoke('lobotomy:fs:readDir', dirPath),
  gitRoot: startPath => ipcRenderer.invoke('lobotomy:fs:gitRoot', startPath),
  revealPath: targetPath => ipcRenderer.invoke('lobotomy:fs:reveal', targetPath),
  openDir: dirPath => ipcRenderer.invoke('lobotomy:fs:openDir', dirPath),
  desktopPluginsRoot: () => ipcRenderer.invoke('lobotomy:fs:desktopPluginsRoot'),
  reconcileDesktopPlugins: async () => (await ipcRenderer.invoke('lobotomy:fs:reconcileDesktopPlugins')).published,
  reconcileDesktopPluginsReport: () => ipcRenderer.invoke('lobotomy:fs:reconcileDesktopPlugins'),
  adoptDesktopHalf: payload => ipcRenderer.invoke('lobotomy:fs:adoptDesktopHalf', payload),
  logsRoot: (profile?: string) => ipcRenderer.invoke('lobotomy:fs:logsRoot', profile),
  renamePath: (targetPath, newName) => ipcRenderer.invoke('lobotomy:fs:rename', targetPath, newName),
  writeTextFile: (filePath, content) => ipcRenderer.invoke('lobotomy:fs:writeText', filePath, content),
  trashPath: targetPath => ipcRenderer.invoke('lobotomy:fs:trash', targetPath),
  pluginFiles: {
    request: (pluginId, labels) => ipcRenderer.invoke('lobotomy:pluginFiles:request', pluginId, labels),
    grants: pluginId => ipcRenderer.invoke('lobotomy:pluginFiles:grants', pluginId),
    revoke: (pluginId, folderId) => ipcRenderer.invoke('lobotomy:pluginFiles:revoke', pluginId, folderId),
    op: (pluginId, request) => ipcRenderer.invoke('lobotomy:pluginFiles:op', pluginId, request),
    onChanged: callback => {
      const listener = (_event, change) => callback(change)
      ipcRenderer.on('lobotomy:pluginFiles:changed', listener)

      return () => ipcRenderer.removeListener('lobotomy:pluginFiles:changed', listener)
    }
  },
  git: {
    worktreeList: repoPath => ipcRenderer.invoke('lobotomy:git:worktreeList', repoPath),
    worktreeAdd: (repoPath, options) => ipcRenderer.invoke('lobotomy:git:worktreeAdd', repoPath, options),
    worktreeRemove: (repoPath, worktreePath, options) =>
      ipcRenderer.invoke('lobotomy:git:worktreeRemove', repoPath, worktreePath, options),
    branchSwitch: (repoPath, branch) => ipcRenderer.invoke('lobotomy:git:branchSwitch', repoPath, branch),
    branchList: repoPath => ipcRenderer.invoke('lobotomy:git:branchList', repoPath),
    baseBranchList: repoPath => ipcRenderer.invoke('lobotomy:git:baseBranchList', repoPath),
    repoStatus: repoPath => ipcRenderer.invoke('lobotomy:git:repoStatus', repoPath),
    fileDiff: (repoPath, filePath) => ipcRenderer.invoke('lobotomy:git:fileDiff', repoPath, filePath),
    scanRepos: (roots, options) => ipcRenderer.invoke('lobotomy:git:scanRepos', roots, options),
    review: {
      list: (repoPath, scope, baseRef) => ipcRenderer.invoke('lobotomy:git:review:list', repoPath, scope, baseRef),
      diff: (repoPath, filePath, scope, baseRef, staged) =>
        ipcRenderer.invoke('lobotomy:git:review:diff', repoPath, filePath, scope, baseRef, staged),
      stage: (repoPath, filePath) => ipcRenderer.invoke('lobotomy:git:review:stage', repoPath, filePath),
      unstage: (repoPath, filePath) => ipcRenderer.invoke('lobotomy:git:review:unstage', repoPath, filePath),
      revert: (repoPath, filePath) => ipcRenderer.invoke('lobotomy:git:review:revert', repoPath, filePath),
      revParse: (repoPath, ref) => ipcRenderer.invoke('lobotomy:git:review:revParse', repoPath, ref),
      commit: (repoPath, message, push) => ipcRenderer.invoke('lobotomy:git:review:commit', repoPath, message, push),
      commitContext: repoPath => ipcRenderer.invoke('lobotomy:git:review:commitContext', repoPath),
      push: repoPath => ipcRenderer.invoke('lobotomy:git:review:push', repoPath),
      shipInfo: repoPath => ipcRenderer.invoke('lobotomy:git:review:shipInfo', repoPath),
      prList: (repoPath, branches, numbers) =>
        ipcRenderer.invoke('lobotomy:git:review:prList', repoPath, branches, numbers),
      createPr: repoPath => ipcRenderer.invoke('lobotomy:git:review:createPr', repoPath)
    }
  },
  terminal: {
    attach: id => ipcRenderer.invoke('lobotomy:terminal:attach', id),
    cwd: id => ipcRenderer.invoke('lobotomy:terminal:cwd', id),
    dispose: id => ipcRenderer.invoke('lobotomy:terminal:dispose', id),
    resize: (id, size) => ipcRenderer.invoke('lobotomy:terminal:resize', id, size),
    start: options => ipcRenderer.invoke('lobotomy:terminal:start', options),
    write: (id, data) => ipcRenderer.invoke('lobotomy:terminal:write', id, data),
    onData: (id, callback) => {
      const channel = `lobotomy:terminal:${id}:data`
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on(channel, listener)

      return () => ipcRenderer.removeListener(channel, listener)
    },
    onExit: (id, callback) => {
      const channel = `lobotomy:terminal:${id}:exit`
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on(channel, listener)

      return () => ipcRenderer.removeListener(channel, listener)
    }
  },
  userDevice: {
    state: () => ipcRenderer.invoke('lobotomy:user-device:state'),
    setMode: (agent, mode) => ipcRenderer.invoke('lobotomy:user-device:set-mode', agent, mode),
    forgetAgent: (agent, renamedTo) => ipcRenderer.invoke('lobotomy:user-device:forget-agent', agent, renamedTo),
    authorize: (params, agent) => ipcRenderer.invoke('lobotomy:user-device:authorize', params, agent),
    exec: (params, agent) => ipcRenderer.invoke('lobotomy:user-device:exec', params, agent),
    cancel: (params, agent) => ipcRenderer.invoke('lobotomy:user-device:cancel', params, agent),
    release: (params, agent) => ipcRenderer.invoke('lobotomy:user-device:release', params, agent),
    onChanged: callback => {
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('lobotomy:user-device:changed', listener)

      return () => ipcRenderer.removeListener('lobotomy:user-device:changed', listener)
    }
  },
  onClosePreviewRequested: callback => {
    const listener = () => callback()
    ipcRenderer.on('lobotomy:close-preview-requested', listener)

    return () => ipcRenderer.removeListener('lobotomy:close-preview-requested', listener)
  },
  onPreviewNav: callback => {
    const listener = (_event, command, requestId?: unknown) => {
      const claimed = callback(command) === true

      if (typeof requestId === 'number') {
        ipcRenderer.send('lobotomy:preview-nav-result', requestId, claimed)
      }
    }

    ipcRenderer.on('lobotomy:preview-nav', listener)

    return () => ipcRenderer.removeListener('lobotomy:preview-nav', listener)
  },
  onOpenFolderRequested: callback => {
    const listener = () => callback()
    ipcRenderer.on('lobotomy:open-folder-requested', listener)

    return () => ipcRenderer.removeListener('lobotomy:open-folder-requested', listener)
  },
  onOpenUpdatesRequested: callback => {
    const listener = () => callback()
    ipcRenderer.on('lobotomy:open-updates', listener)

    return () => ipcRenderer.removeListener('lobotomy:open-updates', listener)
  },
  onDeepLink: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('lobotomy:deep-link', listener)

    return () => ipcRenderer.removeListener('lobotomy:deep-link', listener)
  },
  signalDeepLinkReady: () => ipcRenderer.invoke('lobotomy:deep-link-ready'),
  // A pop-out's Sign in to Nous: the main window runs it (electron/cloud-signin-window.ts).
  requestCloudSignIn: () => ipcRenderer.send('lobotomy:cloud-signin:request'),
  takeCloudSignInRequest: () => ipcRenderer.invoke('lobotomy:cloud-signin:take'),
  onCloudSignInRequested: callback => {
    const listener = () => callback()
    ipcRenderer.on('lobotomy:cloud-signin:start', listener)

    return () => ipcRenderer.removeListener('lobotomy:cloud-signin:start', listener)
  },
  // The main window's sign-in succeeded: every window hears it (a parked Cloud machine redials).
  cloudSignInDone: () => ipcRenderer.send('lobotomy:cloud-signin:done'),
  onCloudSignedIn: callback => {
    const listener = () => callback()
    ipcRenderer.on('lobotomy:cloud-signin:signed-in', listener)

    return () => ipcRenderer.removeListener('lobotomy:cloud-signin:signed-in', listener)
  },
  probePluginRepo: payload => ipcRenderer.invoke('lobotomy:plugin:probe', payload),
  installDesktopPlugin: payload => ipcRenderer.invoke('lobotomy:plugin:installDesktop', payload),
  removeDesktopPlugin: payload => ipcRenderer.invoke('lobotomy:plugin:removeDesktop', payload),
  onWindowStateChanged: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('lobotomy:window-state-changed', listener)

    return () => ipcRenderer.removeListener('lobotomy:window-state-changed', listener)
  },
  onFocusSession: callback => {
    const listener = (_event, sessionId) => callback(sessionId)
    ipcRenderer.on('lobotomy:focus-session', listener)

    return () => ipcRenderer.removeListener('lobotomy:focus-session', listener)
  },
  onNotificationAction: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('lobotomy:notification-action', listener)

    return () => ipcRenderer.removeListener('lobotomy:notification-action', listener)
  },
  onNotificationActivate: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('lobotomy:notification-activate', listener)

    return () => ipcRenderer.removeListener('lobotomy:notification-activate', listener)
  },
  onExternalOpenFailed: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('lobotomy:external-open-failed', listener)

    return () => ipcRenderer.removeListener('lobotomy:external-open-failed', listener)
  },
  onPreviewFileChanged: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('lobotomy:preview-file-changed', listener)

    return () => ipcRenderer.removeListener('lobotomy:preview-file-changed', listener)
  },
  onBackendExit: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('lobotomy:backend-exit', listener)

    return () => ipcRenderer.removeListener('lobotomy:backend-exit', listener)
  },
  // Soft gateway-mode apply finished tearing down the primary backend. Renderer
  // should wipe session lists + re-dial without a window reload. `detail.profile`
  // names the one profile whose route moved (a plugin's setProfileBackend).
  onConnectionApplied: callback => {
    const listener = (_event, detail) => callback(detail && typeof detail === 'object' ? detail : {})
    ipcRenderer.on('lobotomy:connection:applied', listener)

    return () => ipcRenderer.removeListener('lobotomy:connection:applied', listener)
  },
  onPowerResume: callback => {
    const listener = () => callback()
    ipcRenderer.on('lobotomy:power-resume', listener)

    return () => ipcRenderer.removeListener('lobotomy:power-resume', listener)
  },
  // AC ↔ battery transitions; renderers slow their backstop polls on battery.
  getOnBattery: () => ipcRenderer.invoke('lobotomy:power-battery:get'),
  onBatteryChanged: callback => {
    const listener = (_event, onBattery) => callback(Boolean(onBattery))
    ipcRenderer.on('lobotomy:power-battery', listener)

    return () => ipcRenderer.removeListener('lobotomy:power-battery', listener)
  },
  // Whether the user is at this computer, by the OS idle clock where one is trustworthy.
  presence: {
    get: () => ipcRenderer.invoke('lobotomy:presence:get'),
    onChange: callback => {
      const listener = (_event, snapshot) => callback(snapshot)
      ipcRenderer.on('lobotomy:presence', listener)

      return () => ipcRenderer.removeListener('lobotomy:presence', listener)
    }
  },
  onBootProgress: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('lobotomy:boot-progress', listener)

    return () => ipcRenderer.removeListener('lobotomy:boot-progress', listener)
  },
  // First-launch bootstrap progress -- emitted by the install.ps1 stage
  // runner in main.ts (apps/desktop/electron/bootstrap-runner.ts).
  // Renderer's install overlay subscribes to live events and queries the
  // current snapshot via getBootstrapState() to recover after a devtools
  // reload mid-bootstrap.
  getBootstrapState: () => ipcRenderer.invoke('lobotomy:bootstrap:get'),
  probeLocalBackend: () => ipcRenderer.invoke('lobotomy:local-backend:probe'),
  continueBootstrapLocal: () => ipcRenderer.invoke('lobotomy:bootstrap:continue-local'),
  recycleBackend: profile => ipcRenderer.invoke('lobotomy:backend:recycle', profile),
  resetBootstrap: () => ipcRenderer.invoke('lobotomy:bootstrap:reset'),
  updateHold: {
    recheck: () => ipcRenderer.invoke('lobotomy:update-hold:recheck'),
    quit: () => ipcRenderer.invoke('lobotomy:update-hold:quit'),
    startAnyway: (request: { holdId: string; confirmed: true }) =>
      ipcRenderer.invoke('lobotomy:update-hold:start-anyway', request)
  },
  repairBootstrap: () => ipcRenderer.invoke('lobotomy:bootstrap:repair'),
  cancelBootstrap: () => ipcRenderer.invoke('lobotomy:bootstrap:cancel'),
  onBootstrapEvent: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('lobotomy:bootstrap:event', listener)

    return () => ipcRenderer.removeListener('lobotomy:bootstrap:event', listener)
  },
  getVersion: (scope?: { connectionId?: string; profile?: string }) => ipcRenderer.invoke('lobotomy:version', scope),
  relaunchApp: () => ipcRenderer.invoke('lobotomy:app:relaunch'),
  getMachineProfile: () => ipcRenderer.invoke('lobotomy:machine:profile'),
  getRemoteDisplayReason: () => ipcRenderer.invoke('lobotomy:get-remote-display-reason'),
  uninstall: {
    summary: () => ipcRenderer.invoke('lobotomy:uninstall:summary'),
    run: mode => ipcRenderer.invoke('lobotomy:uninstall:run', { mode }),
    openAppsSettings: () => ipcRenderer.invoke('lobotomy:uninstall:openAppsSettings')
  },
  updates: {
    check: opts => ipcRenderer.invoke('lobotomy:updates:check', opts),
    apply: opts => ipcRenderer.invoke('lobotomy:updates:apply', opts),
    setChannel: name => ipcRenderer.invoke('lobotomy:updates:channel:set', name),
    getPrestage: () => ipcRenderer.invoke('lobotomy:updates:prestage:get'),
    setPrestage: enabled => ipcRenderer.invoke('lobotomy:updates:prestage:set', enabled),
    onStatus: callback => {
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('lobotomy:updates:status', listener)

      return () => ipcRenderer.removeListener('lobotomy:updates:status', listener)
    },
    onProgress: callback => {
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('lobotomy:updates:progress', listener)

      return () => ipcRenderer.removeListener('lobotomy:updates:progress', listener)
    },
    takePendingRun: () => ipcRenderer.invoke('lobotomy:updates:metric:take'),
    ackPendingRun: sent => ipcRenderer.invoke('lobotomy:updates:metric:ack', sent),
    onPendingRun: callback => {
      const listener = () => callback()
      ipcRenderer.on('lobotomy:updates:metric:pending', listener)

      return () => ipcRenderer.removeListener('lobotomy:updates:metric:pending', listener)
    }
  },
  desktopMetrics: {
    setEnabled: (on, profile) => ipcRenderer.invoke('lobotomy:desktop-metrics:set-enabled', on, profile),
    takeRendererCrashes: () => ipcRenderer.invoke('lobotomy:desktop-metrics:crash:take'),
    ackRendererCrashes: sent => ipcRenderer.invoke('lobotomy:desktop-metrics:crash:ack', sent)
  },
  themes: {
    fetchMarketplace: id => ipcRenderer.invoke('lobotomy:vscode-theme:fetch', id),
    searchMarketplace: query => ipcRenderer.invoke('lobotomy:vscode-theme:search', query)
  },
  // Find-in-page (Ctrl/Cmd+F): delegates to Electron's
  // webContents.findInPage on the IPC sender's window so a Cmd+F pressed
  // in a secondary session window searches THAT window, not the primary.
  // `onFoundInPage` returns the unsubscribe fn; the renderer wires it via
  // `initFindInPageListener` in store/find-in-page.ts and tears it down
  // when the FindBar unmounts.
  findInPage: (query, options) => ipcRenderer.invoke('lobotomy:find-in-page', query, options),
  stopFindInPage: () => ipcRenderer.invoke('lobotomy:stop-find-in-page'),
  onFoundInPage: callback => {
    const listener = (_event, result) => callback(result)
    ipcRenderer.on('lobotomy:found-in-page', listener)

    return () => ipcRenderer.removeListener('lobotomy:found-in-page', listener)
  },
  // Main-process `before-input-event` forwards Ctrl/Cmd+F here so renderer
  // can open the FindBar even when the GTK compositor has already grabbed
  // the chord at the windowing layer (#81727).
  onOpenFindBarRequested: callback => {
    const listener = () => callback()
    ipcRenderer.on('lobotomy:open-find-bar', listener)

    return () => ipcRenderer.removeListener('lobotomy:open-find-bar', listener)
  }
})
