// The slice of Spotify's Web Playback SDK (https://sdk.scdn.co/spotify-player.js) that nibify uses.
declare namespace Spotify {
  interface Image { url: string }
  interface Track { uri: string; linked_from?: { uri: string | null }; name: string; album: { name: string; uri: string; images: Image[] }; artists: { name: string }[] }
  interface PlaybackState {
    paused: boolean
    position: number
    duration: number
    shuffle: boolean
    /** 0 off, 1 the whole album/playlist, 2 the one song */
    repeat_mode: 0 | 1 | 2
    context: { uri: string | null }
    track_window: { current_track: Track | null; next_tracks: Track[] }
  }
  interface Error { message: string }
  type ErrorEvent = 'initialization_error' | 'authentication_error' | 'account_error' | 'playback_error'
  interface PlayerInit { name: string; getOAuthToken: (cb: (token: string) => void) => void; volume?: number }
  class Player {
    constructor(init: PlayerInit)
    connect(): Promise<boolean>
    disconnect(): void
    activateElement(): Promise<void>
    togglePlay(): Promise<void>
    nextTrack(): Promise<void>
    previousTrack(): Promise<void>
    seek(positionMs: number): Promise<void>
    setVolume(volume: number): Promise<void>
    addListener(event: 'ready' | 'not_ready', cb: (d: { device_id: string }) => void): boolean
    addListener(event: 'player_state_changed', cb: (s: PlaybackState | null) => void): boolean
    addListener(event: ErrorEvent, cb: (e: Error) => void): boolean
  }
}
