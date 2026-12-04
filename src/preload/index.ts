// The only door between the window and the main process: `window.nibify`.
import { contextBridge, ipcRenderer } from 'electron'
import type { NibifyApi } from '@shared/types'

const api: NibifyApi = {
  account: () => ipcRenderer.invoke('nibify:account'),
  login: (username, password) => ipcRenderer.invoke('nibify:login', username, password),
  logout: () => ipcRenderer.invoke('nibify:logout'),
  albums: () => ipcRenderer.invoke('nibify:albums'),
  spotifyToken: () => ipcRenderer.invoke('nibify:spotifyToken'),
  play: (uri, deviceId) => ipcRenderer.invoke('nibify:play', uri, deviceId),
}

contextBridge.exposeInMainWorld('nibify', api)
