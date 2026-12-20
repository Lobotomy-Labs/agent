import { vi } from 'vitest'

import type { Lobotomy LabsApiRequest } from '@/global'

/** Install a fake `window.lobotomyDesktop.api`, the preload bridge every REST helper sends through. */
export function installRestBridge(answer: (request: Lobotomy LabsApiRequest) => object) {
  const api = vi.fn(async (request: Lobotomy LabsApiRequest) => answer(request))

  Object.defineProperty(window, 'lobotomyDesktop', { configurable: true, value: { api }, writable: true })

  return api
}
