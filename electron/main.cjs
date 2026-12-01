const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");

const isDev = !app.isPackaged;
const VITE_DEV_URL = process.env.VITE_DEV_SERVER_URL || "http://localhost:5173";

function runPowerShell(script) {
  const out = execFileSync("powershell.exe", [
    "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script
  ], { encoding: "utf8", windowsHide: true, maxBuffer: 1024 * 1024 * 50 });
  const trimmed = out.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch (e) {
    // maybe multiple JSON lines
    return [];
  }
}

function psQuote(s) { return s.replace(/'/g, "''"); }

function listDirectory(dirPath, showHidden) {
  process.env.CLEARCHIVES_TARGET = dirPath;
  const script = `
    $p = $env:CLEARCHIVES_TARGET
    $items = Get-ChildItem -LiteralPath $p -Force -ErrorAction Stop
    $result = foreach ($i in $items) {
      [pscustomobject]@{
        name = $i.Name
        path = $i.FullName
        is_dir = $i.PSIsContainer
        size = if ($i.PSIsContainer) { 0 } else { $i.Length }
        modified = ([DateTimeOffset]$i.LastWriteTimeUtc).ToUnixTimeMilliseconds()
        created = ([DateTimeOffset]$i.CreationTimeUtc).ToUnixTimeMilliseconds()
        attributes = [int]$i.Attributes
        extension = $i.Extension.TrimStart('.')
      }
    }
    $result | ConvertTo-Json -Compress
  `;
  const rows = runPowerShell(script);
  const entries = rows.map((r) => ({
    name: r.name,
    path: r.path,
    is_dir: !!r.is_dir,
    is_hidden: (r.attributes & 2) !== 0 || String(r.name).startsWith("."),
    size: Number(r.size || 0),
    modified: r.modified ? Number(r.modified) : null,
    created: r.created ? Number(r.created) : null,
    extension: r.extension ? String(r.extension) : null,
  }));
  if (!showHidden) return entries.filter((e) => !e.is_hidden);
  return entries;
}

function getFileInfo(filePath) {
  process.env.CLEARCHIVES_TARGET = filePath;
  const script = `
    $p = $env:CLEARCHIVES_TARGET
    $i = Get-Item -LiteralPath $p -Force -ErrorAction Stop
    [pscustomobject]@{
      name = $i.Name
      path = $i.FullName
      is_dir = $i.PSIsContainer
      size = if ($i.PSIsContainer) { 0 } else { $i.Length }
      modified = ([DateTimeOffset]$i.LastWriteTimeUtc).ToUnixTimeMilliseconds()
      created = ([DateTimeOffset]$i.CreationTimeUtc).ToUnixTimeMilliseconds()
      attributes = [int]$i.Attributes
      extension = $i.Extension.TrimStart('.')
    } | ConvertTo-Json -Compress
  `;
  const rows = runPowerShell(script);
  const r = rows[0];
  return {
    name: r.name,
    path: r.path,
    is_dir: !!r.is_dir,
    is_hidden: (r.attributes & 2) !== 0 || String(r.name).startsWith("."),
    size: Number(r.size || 0),
    modified: r.modified ? Number(r.modified) : null,
    created: r.created ? Number(r.created) : null,
    extension: r.extension ? String(r.extension) : null,
  };
}

function getDrives() {
  const script = `
    Get-Volume | Where-Object { $_.DriveLetter } | ForEach-Object {
      [pscustomobject]@{
        name = $_.FileSystemLabel
        mount_point = "$($_.DriveLetter):\\"
        total_space = $_.Size
        available_space = $_.SizeRemaining
        fs_type = $_.FileSystemType
      }
    } | ConvertTo-Json -Compress
  `;
  let rows = [];
  try { rows = runPowerShell(script); } catch (e) { rows = []; }
  if (!rows || rows.length === 0) {
    for (let i = 65; i <= 90; i++) {
      const letter = String.fromCharCode(i);
      const mp = letter + ":\\";
      try {
        if (fs.existsSync(mp)) {
          rows.push({ name: letter + ":", mount_point: mp, total_space: 0, available_space: 0, fs_type: "" });
        }
      } catch {}
    }
  }
  return rows.map((r) => ({
    name: r.name || r.mount_point,
    mount_point: r.mount_point,
    total_space: Number(r.total_space || 0),
    available_space: Number(r.available_space || 0),
    is_removable: false,
    fs_type: r.fs_type || "",
  }));
}

function getCloudFolders() {
  const home = process.env.USERPROFILE || process.env.HOME || "";
  const candidates = [];
  const bases = [home];
  // common names
  const names = [
    "OneDrive", "OneDrive - Personal", "OneDrive - Empresa",
    "Dropbox", "Google Drive", "My Drive", "iCloudDrive", "iCloud Drive"
  ];
  for (const base of bases) {
    if (!base) continue;
    for (const n of names) {
      const p = path.join(base, n);
      try { if (fs.existsSync(p) && fs.statSync(p).isDirectory()) candidates.push({ name: n, path: p }); } catch {}
    }
    // scan home for OneDrive* / Dropbox* / Google Drive*
    try {
      for (const e of fs.readdirSync(base, { withFileTypes: true })) {
        if (!e.isDirectory()) continue;
        const n = e.name;
        if (/^onedrive/i.test(n) || /^dropbox/i.test(n) || /google.*drive/i.test(n) || /icloud/i.test(n)) {
          const p = path.join(base, n);
          if (!candidates.some((c) => c.path === p)) candidates.push({ name: n, path: p });
        }
      }
    } catch {}
  }
  return candidates;
}

function isProtected(p) {
  const s = p.toLowerCase();
  if (/^[a-z]:\\?$/i.test(p.replace(/\//g, "\\"))) return true;
  const protected = ["c:\\windows", "c:\\program files", "c:\\program files (x86)", "c:\\programdata"];
  return protected.some((x) => s === x || s.startsWith(x + "\\"));
}

function createFolder(parent, name) {
  if (!name || /[\\/:\*\?"<>\|]/.test(name)) throw new Error("Nombre de carpeta inválido");
  const target = path.join(parent, name);
  if (fs.existsSync(target)) throw new Error("Ya existe un elemento con ese nombre");
  fs.mkdirSync(target, { recursive: false });
  return target;
}

function createFile(parent, name) {
  if (!name || /[\\/:\*\?"<>\|]/.test(name)) throw new Error("Nombre de archivo inválido");
  const target = path.join(parent, name);
  if (fs.existsSync(target)) throw new Error("Ya existe un elemento con ese nombre");
  fs.writeFileSync(target, "");
  return target;
}

function renameItem(oldPath, newName) {
  if (!fs.existsSync(oldPath)) throw new Error("El elemento no existe");
  if (isProtected(oldPath)) throw new Error("No se puede renombrar un elemento protegido");
  if (!newName || /[\\/:\*\?"<>\|]/.test(newName)) throw new Error("Nombre inválido");
  const parent = path.dirname(oldPath);
  const target = path.join(parent, newName);
  if (fs.existsSync(target)) throw new Error("Ya existe un elemento con ese nombre");
  fs.renameSync(oldPath, target);
  return target;
}

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      copyRecursive(path.join(src, entry.name), path.join(dest, entry.name));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function moveRecursive(src, dest) {
  try {
    fs.renameSync(src, dest);
    return;
  } catch (e) {
    copyRecursive(src, dest);
    const st = fs.statSync(src);
    if (st.isDirectory()) fs.rmSync(src, { recursive: true, force: true });
    else fs.unlinkSync(src);
  }
}

function copyItems(sources, destination) {
  if (!fs.statSync(destination).isDirectory()) throw new Error("El destino no es un directorio");
  for (const s of sources) {
    if (!fs.existsSync(s)) continue;
    const name = path.basename(s);
    const target = path.join(destination, name);
    if (fs.existsSync(target)) throw new Error(`Ya existe: ${target}`);
    copyRecursive(s, target);
  }
}

function moveItems(sources, destination) {
  if (!fs.statSync(destination).isDirectory()) throw new Error("El destino no es un directorio");
  for (const s of sources) {
    if (!fs.existsSync(s)) continue;
    if (isProtected(s)) throw new Error("No se puede mover un elemento protegido");
    const name = path.basename(s);
    const target = path.join(destination, name);
    if (fs.existsSync(target)) throw new Error(`Ya existe: ${target}`);
    if (target.toLowerCase().startsWith(s.toLowerCase() + path.sep)) throw new Error("No se puede mover una carpeta dentro de sí misma");
    moveRecursive(s, target);
  }
}

async function deleteItems(paths, useTrash) {
  const trash = (await import("trash")).default;
  for (const p of paths) {
    if (!fs.existsSync(p)) continue;
    if (isProtected(p)) throw new Error(`No se puede eliminar elemento protegido: ${p}`);
    if (useTrash) {
      await trash(p);
    } else {
      const st = fs.statSync(p);
      if (st.isDirectory()) fs.rmSync(p, { recursive: true, force: true });
      else fs.unlinkSync(p);
    }
  }
}

function searchFiles(root, filter) {
  const q = (filter.query || "").toLowerCase();
  const extFilter = (filter.extension || "").toLowerCase();
  const kind = filter.kind || "all";
  const showHidden = !!filter.show_hidden;
  const results = [];
  const max = 2000;
  function walk(dir, depth) {
    if (depth > 10 || results.length >= max) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (results.length >= max) break;
      const full = path.join(dir, e.name);
      if (e.name === "" ) continue;
      const hidden = e.name.startsWith(".") ; // heuristic
      if (!showHidden && hidden) continue;
      if (q && !e.name.toLowerCase().includes(q)) {
        // still recurse
      } else {
        const isDir = e.isDirectory();
        if (kind === "file" && isDir) { /* skip push */ }
        else if (kind === "folder" && !isDir) { /* skip push */ }
        else {
          if (extFilter && !isDir) {
            const ext = path.extname(e.name).replace(/^\./, "").toLowerCase();
            if (ext !== extFilter) { /* skip push */ } else { pushEntry(full, isDir); }
          } else {
            // if query empty push all; if query present and name matches push
            if (!q || e.name.toLowerCase().includes(q)) pushEntry(full, isDir);
          }
        }
      }
      if (e.isDirectory()) walk(full, depth + 1);
    }
  }
  function pushEntry(full, isDir) {
    try {
      const st = fs.statSync(full);
      results.push({
        name: path.basename(full),
        path: full,
        is_dir: isDir,
        is_hidden: path.basename(full).startsWith("."),
        size: isDir ? 0 : st.size,
        modified: st.mtimeMs ? Math.round(st.mtimeMs) : null,
        created: st.birthtimeMs ? Math.round(st.birthtimeMs) : null,
        extension: path.extname(full).replace(/^\./, "") || null,
      });
    } catch {}
  }
  walk(root, 0);
  return results;
}

function createWindow() {
  const win = new BrowserWindow({
    title: "CleArchives",
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  if (isDev) {
    win.loadURL(VITE_DEV_URL);
  } else {
    win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }
}

app.whenReady().then(() => {
  // IPC handlers
  ipcMain.handle("fs:getHomeDir", async () => {
    return process.env.USERPROFILE || process.env.HOME || "C:\\";
  });
  ipcMain.handle("fs:listDirectory", async (_e, { path: p, showHidden }) => listDirectory(p, !!showHidden));
  ipcMain.handle("fs:getFileInfo", async (_e, { path: p }) => getFileInfo(p));
  ipcMain.handle("fs:getDrives", async () => getDrives());
  ipcMain.handle("fs:createFolder", async (_e, { parent, name }) => createFolder(parent, name));
  ipcMain.handle("fs:createFile", async (_e, { parent, name }) => createFile(parent, name));
  ipcMain.handle("fs:renameItem", async (_e, { path: p, newName }) => renameItem(p, newName));
  ipcMain.handle("fs:copyItems", async (_e, { sources, destination }) => { copyItems(sources, destination); return true; });
  ipcMain.handle("fs:moveItems", async (_e, { sources, destination }) => { moveItems(sources, destination); return true; });
  ipcMain.handle("fs:deleteItems", async (_e, { paths, useTrash }) => { await deleteItems(paths, !!useTrash); return true; });
  ipcMain.handle("fs:openPath", async (_e, { path: p }) => { await shell.openPath(p); return true; });
  ipcMain.handle("fs:searchFiles", async (_e, { root, filter }) => searchFiles(root, filter || {}));
  ipcMain.handle("fs:getCloudFolders", async () => getCloudFolders());

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});