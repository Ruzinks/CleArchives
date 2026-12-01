import { Folder, File } from "lucide-react";
import type { FileEntry, ViewMode } from "../types";
import { formatBytes, formatDate } from "../lib/format";

interface FileAreaProps {
  entries: FileEntry[];
  selected: Set<string>;
  viewMode: ViewMode;
  loading: boolean;
  error: string | null;
  currentPath: string;
  onToggleSelect: (path: string, multi: boolean) => void;
  onOpen: (path: string) => void;
  onContextMenu: (e: React.MouseEvent, path: string | null) => void;
  onNavigate: (path: string) => void;
  onMoveItems?: (sources: string[], destination: string) => void;
}

function iconFor(e: FileEntry, viewMode: ViewMode) {
  if (e.is_dir) return <Folder size={viewMode === "grid" ? 40 : 18} />;
  return <File size={viewMode === "grid" ? 40 : 18} />;
}

export function FileArea(props: FileAreaProps) {
  const { entries, selected, viewMode, loading, error, onToggleSelect, onOpen, onContextMenu, onNavigate, onMoveItems } = props;

  const handleDragStart = (e: React.DragEvent, path: string) => {
    const paths = selected.has(path) ? [...selected] : [path];
    e.dataTransfer.setData("text/plain", JSON.stringify(paths));
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDropOnItem = (e: React.DragEvent, targetPath: string, isDir: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDir) return;
    try {
      const raw = e.dataTransfer.getData("text/plain");
      const paths: string[] = JSON.parse(raw);
      const filtered = paths.filter((p) => p !== targetPath);
      if (filtered.length && onMoveItems) onMoveItems(filtered, targetPath);
    } catch {}
  };

  if (loading) {
    return <main className="file-area"><div className="state-msg">Cargando…</div></main>;
  }
  if (error) {
    return <main className="file-area"><div className="state-msg error">{error}</div></main>;
  }
  if (entries.length === 0) {
    return <main className="file-area"><div className="state-msg">Carpeta vacía</div></main>;
  }

  const itemClass = (e: FileEntry) =>
    `file-item ${viewMode} ${selected.has(e.path) ? "selected" : ""}`;

  const handleDoubleClick = (e: FileEntry) => {
    if (e.is_dir) onNavigate(e.path);
    else onOpen(e.path);
  };

  if (viewMode === "grid") {
    return (
      <main className="file-area" onContextMenu={(e) => onContextMenu(e, null)}>
        <div className="grid-view">
          {entries.map((e) => (
            <div
              key={e.path}
              className={itemClass(e)}
              draggable
              onDragStart={(ev) => handleDragStart(ev, e.path)}
              onDragOver={(ev) => { if (e.is_dir) { ev.preventDefault(); } }}
              onDrop={(ev) => handleDropOnItem(ev, e.path, e.is_dir)}
              onClick={(ev) => onToggleSelect(e.path, ev.ctrlKey || ev.metaKey)}
              onDoubleClick={() => handleDoubleClick(e)}
              onContextMenu={(ev) => onContextMenu(ev, e.path)}
            >
              <div className="grid-icon">{iconFor(e, viewMode)}</div>
              <div className="grid-name" title={e.name}>{e.name}</div>
            </div>
          ))}
        </div>
      </main>
    );
  }

  // list / details
  return (
    <main className="file-area" onContextMenu={(e) => onContextMenu(e, null)}>
      <div className={`list-view ${viewMode}`}>
        <div className="list-header">
          <div className="col-name">Nombre</div>
          {viewMode === "details" && (
            <>
              <div className="col-size">Tamaño</div>
              <div className="col-type">Tipo</div>
              <div className="col-modified">Modificado</div>
            </>
          )}
        </div>
        {entries.map((e) => (
          <div
            key={e.path}
            className={itemClass(e)}
            draggable
            onDragStart={(ev) => handleDragStart(ev, e.path)}
            onDragOver={(ev) => { if (e.is_dir) ev.preventDefault(); }}
            onDrop={(ev) => handleDropOnItem(ev, e.path, e.is_dir)}
            onClick={(ev) => onToggleSelect(e.path, ev.ctrlKey || ev.metaKey)}
            onDoubleClick={() => handleDoubleClick(e)}
            onContextMenu={(ev) => onContextMenu(ev, e.path)}
          >
            <div className="col-name">
              <span className="file-icon">{iconFor(e, viewMode)}</span>
              <span className="file-name" title={e.name}>{e.name}</span>
              {e.is_hidden && <span className="hidden-badge">oculto</span>}
            </div>
            {viewMode === "details" && (
              <>
                <div className="col-size">{e.is_dir ? "—" : formatBytes(e.size)}</div>
                <div className="col-type">{e.extension ? e.extension.toUpperCase() : (e.is_dir ? "Carpeta" : "Archivo")}</div>
                <div className="col-modified">{formatDate(e.modified)}</div>
              </>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}