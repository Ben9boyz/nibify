/// <reference types="svelte" />
/// <reference types="vite/client" />
import type { NibifyApi } from '@shared/types'

declare global {
  interface Window {
    nibify: NibifyApi
    onSpotifyWebPlaybackSDKReady?: () => void
    Spotify?: typeof Spotify
  }
}
