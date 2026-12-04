// The only door between the window and the main process: `window.nibify`.
import { contextBridge, ipcRenderer } from 'electron'
import type { NibifyApi } from '@shared/types'

const api: NibifyApi = {
  account: () => ipcRenderer.invoke('nibify:account'),
  login: (username, password) => ipcRenderer.invoke('nibify:login', username, password),
  logout: () => ipcRenderer.invoke('nibify:logout'),
  albums: () => ipcRenderer.invoke('nibify:albums'),
  albumTracks: (albumId) => ipcRenderer.invoke('nibify:albumTracks', albumId),
  spotifyToken: () => ipcRenderer.invoke('nibify:spotifyToken'),
  play: (uri, deviceId, trackUri) => ipcRenderer.invoke('nibify:play', uri, deviceId, trackUri),
  setAlbumSaved: (albumUri, saved) => ipcRenderer.invoke('nibify:setAlbumSaved', albumUri, saved),
  copyText: (text) => ipcRenderer.invoke('nibify:copyText', text),
  queueGet: () => ipcRenderer.invoke('nibify:queueGet'),
  queueSet: (items) => ipcRenderer.invoke('nibify:queueSet', items),
  queueSend: (trackUri, after) => ipcRenderer.invoke('nibify:queueSend', trackUri, after),
  control: (op, ms) => ipcRenderer.invoke('nibify:control', op, ms),
  setShuffle: (on) => ipcRenderer.invoke('nibify:setShuffle', on),
  setRepeat: (mode) => ipcRenderer.invoke('nibify:setRepeat', mode),
}

contextBridge.exposeInMainWorld('nibify', api)
