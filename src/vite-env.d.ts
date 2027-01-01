/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Google OAuth Web Client ID. Public. Without it, the app has no Drive sync. */
  readonly VITE_GOOGLE_CLIENT_ID?: string
}
