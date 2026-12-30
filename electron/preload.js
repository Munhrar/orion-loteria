const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  fetchContest: (lottery, contest) => ipcRenderer.invoke('caixa:fetch', lottery, contest),
});
