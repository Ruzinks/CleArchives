declare global {
  interface Window {
    clearchives: {
      getHomeDir: () => Promise<string>;
      listDirectory: (path: string, showHidden: boolean) => Promise<any[]>;
      getFileInfo: (path: string) => Promise<any>;
      getDrives: () => Promise<any[]>;
      getCloudFolders: () => Promise<any[]>;
      createFolder: (parent: string, name: string) => Promise<string>;
      createFile: (parent: string, name: string) => Promise<string>;
      renameItem: (path: string, newName: string) => Promise<string>;
      copyItems: (sources: string[], destination: string) => Promise<boolean>;
      moveItems: (sources: string[], destination: string) => Promise<boolean>;
      deleteItems: (paths: string[], useTrash: boolean) => Promise<boolean>;
      openPath: (path: string) => Promise<boolean>;
      searchFiles: (root: string, filter: any) => Promise<any[]>;
    };
  }
}

export const api = {
  getHomeDir: () => window.clearchives.getHomeDir(),
  listDirectory: (path: string, showHidden: boolean) => window.clearchives.listDirectory(path, showHidden),
  getFileInfo: (path: string) => window.clearchives.getFileInfo(path),
  getDrives: () => window.clearchives.getDrives(),
  getCloudFolders: () => window.clearchives.getCloudFolders(),
  createFolder: (parent: string, name: string) => window.clearchives.createFolder(parent, name),
  createFile: (parent: string, name: string) => window.clearchives.createFile(parent, name),
  renameItem: (path: string, newName: string) => window.clearchives.renameItem(path, newName),
  copyItems: (sources: string[], destination: string) => window.clearchives.copyItems(sources, destination),
  moveItems: (sources: string[], destination: string) => window.clearchives.moveItems(sources, destination),
  deleteItems: (paths: string[], useTrash: boolean) => window.clearchives.deleteItems(paths, useTrash),
  openPath: (path: string) => window.clearchives.openPath(path),
  searchFiles: (root: string, filter: any) => window.clearchives.searchFiles(root, filter),
};