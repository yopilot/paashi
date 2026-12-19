const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pookie', {
  load: () => ipcRenderer.invoke('store:load'),
  save: (data) => ipcRenderer.invoke('store:save', data),
  setIgnoreMouse: (ignore) => ipcRenderer.send('mouse:ignore', ignore),
  idleSeconds: () => ipcRenderer.invoke('sys:idle'),
  layout: (w, h) => ipcRenderer.invoke('win:layout', w, h),
  setHotkey: (accel) => ipcRenderer.invoke('hotkey:set', accel),
  setHotCorner: (on) => ipcRenderer.invoke('hotcorner:set', on),
  getAutostart: () => ipcRenderer.invoke('autostart:get'),
  setAutostart: (on) => ipcRenderer.invoke('autostart:set', on),
  getDnd: () => ipcRenderer.invoke('dnd:get'),
  setDnd: (until) => ipcRenderer.invoke('dnd:set', until),
  notify: (title, body) => ipcRenderer.send('notify', title, body),
  openDataFolder: () => ipcRenderer.send('open:data'),
  focus: () => ipcRenderer.send('win:focus'),
  quit: () => ipcRenderer.send('app:quit'),
  on: (channel, fn) => {
    const allowed = ['cmd', 'sys', 'dnd', 'hidden', 'autostart'];
    if (!allowed.includes(channel)) return;
    ipcRenderer.on(channel, (_e, ...args) => fn(...args));
  },
});
