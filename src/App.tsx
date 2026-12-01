import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./lib/tauri";
import type { FileEntry, DiskInfo, ViewMode, SortKey, SortDir, SearchFilter } from "./types";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { FileArea } from "./components/FileArea";
import { StatusBar } from "./components/StatusBar";
import { ContextMenu } from "./components/ContextMenu";
import "./App.css";

function parentOf(p: string): string {
  // handle both \ and /
  const idx = Math.max(p.lastIndexOf("\\"), p.lastIndexOf("/"));
  if (idx <= 2 && p.length > 3 && p[1] === ":") {
    // drive root like C:\ -> stay
    return p.slice(0, 3);
  }
  if (idx <= 0) return p;
  return p.slice(0, idx);
}

function sortEntries(entries: FileEntry[], key: SortKey, dir: SortDir): FileEntry[] {
  const sorted = [...entries].sort((a, b) => {
    // folders first
    if (a.is_dir !== b.is_dir) return a.is_dir ? -1 : 1;
    let cmp = 0;
    switch (key) {
      case "name":
        cmp = a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
        break;
      case "size":
        cmp = a.size - b.size;
        break;
      case "modified":
        cmp = (a.modified ?? 0) - (b.modified ?? 0);
        break;
      case "type":
      case "extension":
        cmp = (a.extension ?? "").localeCompare(b.extension ?? "");
        break;
    }
    return dir === "asc" ? cmp : -cmp;
  });
  return sorted;
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>("");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [showHidden, setShowHidden] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FileEntry[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [disks, setDisks] = useState<DiskInfo[]>([]);
  const [cloudFolders, setCloudFolders] = useState<{ name: string; path: string }[]>([]);
  const [quickPaths, setQuickPaths] = useState<string[]>([]);
  const [recents, setRecents] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; path: string | null } | null>(null);
  const [clipboard, setClipboard] = useState<{ paths: string[]; mode: "copy" | "cut" } | null>(null);

  const historyRef = useRef<string[]>([]);
  const forwardRef = useRef<string[]>([]);

  const loadDir = useCallback(async (path: string) => {
    setLoading(true);
    setError(null);
    setSearchResults(null);
    setSearchQuery("");
    try {
      const data = await api.listDirectory(path, showHidden);
      setEntries(data);
      setCurrentPath(path);
      setSelected(new Set());
      // recents
      setRecents((prev) => {
        const next = [path, ...prev.filter((p) => p !== path)].slice(0, 20);
        return next;
      });
    } catch (e: any) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [showHidden]);

  // initial
  useEffect(() => {
    (async () => {
      try {
        const home = await api.getHomeDir();
        const d = await api.getDrives();
        setDisks(d);
        try { setCloudFolders(await api.getCloudFolders()); } catch {}
        setQuickPaths([home]);
        await loadDir(home);
      } catch (e: any) {
        setError(String(e));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // reload when showHidden changes
  useEffect(() => {
    if (currentPath) loadDir(currentPath);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showHidden]);

  const navigate = useCallback((path: string) => {
    if (path === currentPath) return;
    historyRef.current.push(currentPath);
    forwardRef.current = [];
    loadDir(path);
  }, [currentPath, loadDir]);

  const goBack = useCallback(() => {
    const prev = historyRef.current.pop();
    if (!prev) return;
    forwardRef.current.push(currentPath);
    loadDir(prev);
  }, [currentPath, loadDir]);

  const goForward = useCallback(() => {
    const next = forwardRef.current.pop();
    if (!next) return;
    historyRef.current.push(currentPath);
    loadDir(next);
  }, [currentPath, loadDir]);

  const goUp = useCallback(() => {
    if (!currentPath) return;
    const p = parentOf(currentPath);
    if (p !== currentPath) navigate(p);
  }, [currentPath, navigate]);

  const displayed = useMemo(() => {
    const base = searchResults ?? entries;
    return sortEntries(base, sortKey, sortDir);
  }, [entries, searchResults, sortKey, sortDir]);

  const handleSearch = useCallback(async (q: string) => {
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchResults(null);
      return;
    }
    setLoading(true);
    try {
      const filter: SearchFilter = { query: q, kind: "all", show_hidden: showHidden };
      const res = await api.searchFiles(currentPath, filter);
      setSearchResults(res);
    } catch (e: any) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [currentPath, showHidden]);

  const toggleSelect = useCallback((path: string, multi: boolean) => {
    setSelected((prev) => {
      const next = new Set(multi ? prev : []);
      if (prev.has(path) && multi) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelected(new Set(displayed.map((e) => e.path)));
  }, [displayed]);

  const clearSelection = useCallback(() => setSelected(new Set()), []);

  const handleCreateFolder = useCallback(async () => {
    const name = prompt("Nombre de la nueva carpeta:");
    if (!name) return;
    try {
      await api.createFolder(currentPath, name);
      await loadDir(currentPath);
    } catch (e: any) {
      alert(String(e));
    }
  }, [currentPath, loadDir]);

  const handleCreateFile = useCallback(async () => {
    const name = prompt("Nombre del nuevo archivo:");
    if (!name) return;
    try {
      await api.createFile(currentPath, name);
      await loadDir(currentPath);
    } catch (e: any) {
      alert(String(e));
    }
  }, [currentPath, loadDir]);

  const handleRename = useCallback(async (path: string) => {
    const entry = entries.find((e) => e.path === path) ?? searchResults?.find((e) => e.path === path);
    const name = prompt("Nuevo nombre:", entry?.name ?? "");
    if (!name) return;
    try {
      await api.renameItem(path, name);
      await loadDir(currentPath);
    } catch (e: any) {
      alert(String(e));
    }
  }, [entries, searchResults, currentPath, loadDir]);

  const handleDelete = useCallback(async (paths: string[], permanent = false) => {
    if (paths.length === 0) return;
    const msg = permanent
      ? `¿Eliminar permanentemente ${paths.length} elemento(s)?`
      : `¿Mover ${paths.length} elemento(s) a la papelera?`;
    if (!confirm(msg)) return;
    try {
      await api.deleteItems(paths, !permanent);
      await loadDir(currentPath);
    } catch (e: any) {
      alert(String(e));
    }
  }, [currentPath, loadDir]);

  const handleCopy = useCallback((paths: string[]) => {
    setClipboard({ paths, mode: "copy" });
  }, []);

  const handleCut = useCallback((paths: string[]) => {
    setClipboard({ paths, mode: "cut" });
  }, []);

  const handlePaste = useCallback(async () => {
    if (!clipboard) return;
    try {
      if (clipboard.mode === "copy") {
        await api.copyItems(clipboard.paths, currentPath);
      } else {
        await api.moveItems(clipboard.paths, currentPath);
        setClipboard(null);
      }
      await loadDir(currentPath);
    } catch (e: any) {
      alert(String(e));
    }
  }, [clipboard, currentPath, loadDir]);

  const handleOpen = useCallback(async (path: string) => {
    try {
      await api.openPath(path);
    } catch (e: any) {
      alert(String(e));
    }
  }, []);

  const addFavorite = useCallback((path: string) => {
    setFavorites((prev) => (prev.includes(path) ? prev : [...prev, path]));
  }, []);

  const removeFavorite = useCallback((path: string) => {
    setFavorites((prev) => prev.filter((p) => p !== path));
  }, []);

  const onContextMenu = useCallback((e: React.MouseEvent, path: string | null) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, path });
  }, []);

  return (
    <div className="app" onContextMenu={(e) => { if (e.target === e.currentTarget) onContextMenu(e, null); }}>
      <TopBar
        currentPath={currentPath}
        onBack={goBack}
        onForward={goForward}
        onUp={goUp}
        canBack={historyRef.current.length > 0}
        canForward={forwardRef.current.length > 0}
        searchQuery={searchQuery}
        onSearch={handleSearch}
        viewMode={viewMode}
        onViewMode={setViewMode}
        showHidden={showHidden}
        onToggleHidden={() => setShowHidden((v) => !v)}
        selectedCount={selected.size}
        onSelectAll={selectAll}
        onClearSelection={clearSelection}
        onCreateFolder={handleCreateFolder}
        onCreateFile={handleCreateFile}
        onCopy={() => handleCopy([...selected])}
        onCut={() => handleCut([...selected])}
        onPaste={handlePaste}
        onDelete={() => handleDelete([...selected])}
        hasClipboard={!!clipboard}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={(k) => {
          if (k === sortKey) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
          else { setSortKey(k); setSortDir("asc"); }
        }}
      />
      <div className="app-body">
        <Sidebar
          quickPaths={quickPaths}
          disks={disks}
          cloudFolders={cloudFolders}
          favorites={favorites}
          recents={recents}
          currentPath={currentPath}
          onNavigate={navigate}
          onAddFavorite={addFavorite}
          onRemoveFavorite={removeFavorite}
        />
        <FileArea
          entries={displayed}
          selected={selected}
          viewMode={viewMode}
          loading={loading}
          error={error}
          currentPath={currentPath}
          onToggleSelect={toggleSelect}
          onOpen={handleOpen}
          onContextMenu={onContextMenu}
          onNavigate={navigate}
          onMoveItems={async (sources, destination) => {
            try {
              await api.moveItems(sources, destination);
              await loadDir(currentPath);
            } catch (e: any) {
              alert(String(e));
            }
          }}
        />
      </div>
      <StatusBar
        currentPath={currentPath}
        totalCount={displayed.length}
        selectedCount={selected.size}
        loading={loading}
      />
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          path={contextMenu.path}
          selected={[...selected]}
          onClose={() => setContextMenu(null)}
          onOpen={handleOpen}
          onRename={handleRename}
          onDelete={handleDelete}
          onCopy={handleCopy}
          onCut={handleCut}
          onPaste={handlePaste}
          onNewFolder={handleCreateFolder}
          onNewFile={handleCreateFile}
          onAddFavorite={addFavorite}
          hasClipboard={!!clipboard}
        />
      )}
    </div>
  );
}