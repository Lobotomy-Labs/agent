/**
 * Which persisted keys are machine-level UI preferences (#145213).
 *
 * Only these leave localStorage for the machine's shared store, so native
 * Desktop and every browser that opens this machine's Webapp show the same
 * choices. Scoped families keep their scope inside the key name (a
 * `….profile.<name>` or per-connection suffix): only the location changes.
 *
 * Deliberately NOT here (they stay in this browser/window):
 * - credentials, grants and connection config: gateway registry, custom model
 *   endpoints, plugin decisions and preview-script grants, embed permissions;
 * - per-window or per-device runtime state: layout tree, open tiles and tabs,
 *   last route/session, scroll, zoom, pet and popout geometry, keep-awake;
 * - drafts, queues, journals and caches: composer queue, in-flight turns,
 *   pending/prepared submissions, previews, pricing, backend skin cache, the
 *   "provider configured" onboarding cache (each backend answers that itself);
 * - one-off notices: butterbar, update and real-profile prompts.
 */

const SHARED_KEYS: ReadonlySet<string> = new Set([
  // Appearance.
  'lobotomy-desktop-theme-v2',
  'lobotomy-desktop-mode-v1',
  'lobotomy-desktop-profile-themes-v1',
  'lobotomy-desktop-profile-modes-v1',
  'lobotomy-desktop-user-themes-v1',
  'lobotomy.desktop.backdrop.v1',
  'lobotomy.desktop.chat-text-scale.v1',
  'lobotomy.desktop.edgeHoverReveal.v1',
  'lobotomy.desktop.interfaceMode.v1',
  'lobotomy.desktop.portalAccent.v1',
  'lobotomy.desktop.portalArtwork.v1',
  'lobotomy.desktop.portalDensity.v1',
  'lobotomy.desktop.portalReadingWidth.v1',
  'lobotomy.desktop.portalSidebarStyle.v1',
  'lobotomy.desktop.textDirection',
  'lobotomy.desktop.translucency.v2',
  'lobotomy.desktop.user-bubble-transparency.v1',
  // Sessions sidebar and profile rail.
  'lobotomy.desktop.agentShell.v1',
  'lobotomy.desktop.agentsGroupedByWorkspace',
  'lobotomy.desktop.profileColors',
  'lobotomy.desktop.profileOrder',
  'lobotomy.desktop.profileRailVisible',
  'lobotomy.desktop.sessionListDensity',
  'lobotomy.desktop.sessionOrder',
  'lobotomy.desktop.sessionOrder.manual',
  'lobotomy.desktop.showAllProfiles',
  'lobotomy.desktop.sidebarAgentsGrouped.allProfiles',
  'lobotomy.desktop.sidebarCardRows',
  'lobotomy.desktop.sidebarGrouping',
  'lobotomy.desktop.sidebarGrouping.allProfiles',
  'lobotomy.desktop.sidebarHideMessaging',
  'lobotomy.desktop.sidebarRowMeta',
  'lobotomy.desktop.sidebarShowAllSessions',
  'lobotomy.desktop.sidebarShowArchived',
  'lobotomy.desktop.sidebarSortKey',
  // Status bar.
  'lobotomy.desktop.statusbarHidden.v2',
  'lobotomy.desktop.statusbarOrder.v1',
  'lobotomy.desktop.statusbarVisible.v2',
  // Transcript and tools.
  'lobotomy.desktop.hideThreadTimeline',
  'lobotomy.desktop.reasoning.collapsedByDefault',
  'lobotomy.desktop.toolView.hideCodeDiffs',
  'lobotomy.desktop.toolView.technical',
  // Shell, panes and behaviour.
  'lobotomy.desktop.alwaysExternalLinks.v1',
  'lobotomy.desktop.capabilities.catalogCardView',
  'lobotomy.desktop.composerPopout.enabled',
  'lobotomy.desktop.composerPopout.gesturesEnabled',
  'lobotomy.desktop.files.showIgnored',
  'lobotomy.desktop.keybinds',
  'lobotomy.desktop.layoutPresets.v2',
  'lobotomy.desktop.panesFlipped',
  'lobotomy.desktop.tabStripDefault',
  'lobotomy.desktop.titlebarAppActions',
  // Guidance: what the user already skipped, saw or dismissed does not come
  // back in every new browser or origin (#145600).
  'lobotomy-onboarding-skipped-v1',
  'lobotomy.desktop.guidance.v1',
  'lobotomy.desktop.tips.last.v1',
  'lobotomy.desktop.tips.next.v1',
  'lobotomy.desktop.tips.retired.v1',
  'lobotomy.desktop.tips.rotation.v1',
  'lobotomy.desktop.tips.shownAt.v1',
  'lobotomy.desktop.tours.v1',
  // Sound and media.
  'lobotomy.desktop.autoSpeakReplies',
  'lobotomy.desktop.completionSoundVariantId',
  'lobotomy.desktop.completionSoundVolume',
  'lobotomy.desktop.hapticsMuted',
  'lobotomy.desktop.videoPlaybackSpeed',
  // Model picker.
  'lobotomy.desktop.collapsed-providers',
  'lobotomy.desktop.favorite-models',
  // visible-models is a diff against known-models: they only make sense together.
  'lobotomy.desktop.known-models',
  'lobotomy.desktop.model-presets',
  'lobotomy.desktop.visible-models'
])

/** Families whose scope rides in the key suffix (gateway aliases/order/collapsed). */
const SHARED_PREFIXES: readonly string[] = ['lobotomy.desktop.sidebar.gatewayGroups.v1.']

export function isSharedPreferenceKey(key: string): boolean {
  return SHARED_KEYS.has(key) || SHARED_PREFIXES.some(prefix => key.startsWith(prefix))
}
