/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { receiveShare } from './share/receiveShare'

declare const self: ServiceWorkerGlobalScope

self.addEventListener('install', () => void self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))

// Android's share sheet POSTs here. GitHub Pages cannot answer a POST, so the worker always must.
registerRoute(
  ({ url }) => url.href === new URL('share-target', self.registration.scope).href,
  async ({ request }) => {
    let result: string
    try {
      result = (await receiveShare(await request.formData())) > 0 ? '?new' : '?error=unsupported'
    } catch (error) {
      console.error('Could not save shared files', error)
      result = '?error=save'
    }
    return Response.redirect(new URL(`./#/shared${result}`, self.registration.scope).href, 303)
  },
  'POST',
)
