const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("clearchives", {
  getHomeDir: () => ipcRenderer.invoke("fs:getHomeDir"),
  listDirectory: (path, showHidden) => ipcRenderer.invoke("fs:listDirectory", { path, showHidden }),
  getFileInfo: (path) => ipcRenderer.invoke("fs:getFileInfo", { path }),
  getDrives: () => ipcRenderer.invoke("fs:getDrives"),
  getCloudFolders: () => ipcRenderer.invoke("fs:getCloudFolders"),
  createFolder: (parent, name) => ipcRenderer.invoke("fs:createFolder", { parent, name }),
  createFile: (parent, name) => ipcRenderer.invoke("fs:createFile", { parent, name }),
  renameItem: (path, newName) => ipcRenderer.invoke("fs:renameItem", { path, newName }),
  copyItems: (sources, destination) => ipcRenderer.invoke("fs:copyItems", { sources, destination }),
  moveItems: (sources, destination) => ipcRenderer.invoke("fs:moveItems", { sources, destination }),
  deleteItems: (paths, useTrash) => ipcRenderer.invoke("fs:deleteItems", { paths, useTrash }),
  openPath: (path) => ipcRenderer.invoke("fs:openPath", { path }),
  searchFiles: (root, filter) => ipcRenderer.invoke("fs:searchFiles", { root, filter }),
});