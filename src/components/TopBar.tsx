import {
  ArrowLeft, ArrowRight, ArrowUp, Search, Grid, List, LayoutList,
  Eye, EyeOff, FolderPlus, FilePlus, Copy, Scissors, ClipboardPaste,
  Trash2, CheckSquare, X, SortAsc, SortDesc
} from "lucide-react";
import type { ViewMode, SortKey } from "../types";

interface TopBarProps {
  currentPath: string;
  onBack: () => void;
  onForward: () => void;
  onUp: () => void;
  canBack: boolean;
  canForward: boolean;
  searchQuery: string;
  onSearch: (q: string) => void;
  viewMode: ViewMode;
  onViewMode: (v: ViewMode) => void;
  showHidden: boolean;
  onToggleHidden: () => void;
  selectedCount: number;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onCreateFolder: () => void;
  onCreateFile: () => void;
  onCopy: () => void;
  onCut: () => void;
  onPaste: () => void;
  onDelete: () => void;
  hasClipboard: boolean;
  sortKey: SortKey;
  sortDir: "asc" | "desc";
  onSort: (k: SortKey) => void;
}

export function TopBar(props: TopBarProps) {
  const {
    onBack, onForward, onUp, canBack, canForward, searchQuery, onSearch,
    viewMode, onViewMode, showHidden, onToggleHidden, selectedCount,
    onSelectAll, onClearSelection, onCreateFolder, onCreateFile,
    onCopy, onCut, onPaste, onDelete, hasClipboard, sortKey, sortDir, onSort
  } = props;

  return (
    <header className="topbar">
      <div className="topbar-nav">
        <button className="icon-btn" onClick={onBack} disabled={!canBack} title="Atrás"><ArrowLeft size={18} /></button>
        <button className="icon-btn" onClick={onForward} disabled={!canForward} title="Adelante"><ArrowRight size={18} /></button>
        <button className="icon-btn" onClick={onUp} title="Carpeta superior"><ArrowUp size={18} /></button>
      </div>
      <div className="topbar-path">
        <span className="path-text" title={props.currentPath}>{props.currentPath}</span>
      </div>
      <div className="topbar-search">
        <Search size={16} className="search-icon" />
        <input
          type="text"
          placeholder="Buscar en esta ubicación..."
          value={searchQuery}
          onChange={(e) => onSearch(e.target.value)}
        />
      </div>
      <div className="topbar-actions">
        <button className="icon-btn" onClick={onCreateFolder} title="Nueva carpeta"><FolderPlus size={18} /></button>
        <button className="icon-btn" onClick={onCreateFile} title="Nuevo archivo"><FilePlus size={18} /></button>
        <button className="icon-btn" onClick={onCopy} disabled={selectedCount === 0} title="Copiar"><Copy size={18} /></button>
        <button className="icon-btn" onClick={onCut} disabled={selectedCount === 0} title="Cortar"><Scissors size={18} /></button>
        <button className="icon-btn" onClick={onPaste} disabled={!hasClipboard} title="Pegar"><ClipboardPaste size={18} /></button>
        <button className="icon-btn danger" onClick={onDelete} disabled={selectedCount === 0} title="Eliminar"><Trash2 size={18} /></button>
        {selectedCount > 0 && (
          <button className="icon-btn" onClick={onClearSelection} title="Limpiar selección"><X size={18} /></button>
        )}
        <button className="icon-btn" onClick={onSelectAll} title="Seleccionar todo"><CheckSquare size={18} /></button>
        <button className={`icon-btn ${showHidden ? "active" : ""}`} onClick={onToggleHidden} title="Mostrar ocultos">
          {showHidden ? <Eye size={18} /> : <EyeOff size={18} />}
        </button>
        <div className="view-toggle">
          <button className={viewMode === "list" ? "active" : ""} onClick={() => onViewMode("list")} title="Lista"><List size={18} /></button>
          <button className={viewMode === "grid" ? "active" : ""} onClick={() => onViewMode("grid")} title="Cuadrícula"><Grid size={18} /></button>
          <button className={viewMode === "details" ? "active" : ""} onClick={() => onViewMode("details")} title="Detalles"><LayoutList size={18} /></button>
        </div>
        <div className="sort-control">
          <select value={sortKey} onChange={(e) => onSort(e.target.value as SortKey)} title="Ordenar por">
            <option value="name">Nombre</option>
            <option value="size">Tamaño</option>
            <option value="modified">Fecha</option>
            <option value="extension">Tipo</option>
          </select>
          <button className="icon-btn" onClick={() => onSort(sortKey)} title="Invertir orden">
            {sortDir === "asc" ? <SortAsc size={18} /> : <SortDesc size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}