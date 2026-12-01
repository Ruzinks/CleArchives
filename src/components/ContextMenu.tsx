import { FolderPlus, FilePlus, Copy, Scissors, ClipboardPaste, Trash2, Pencil, Star, FolderOpen, Info } from "lucide-react";

interface ContextMenuProps {
  x: number;
  y: number;
  path: string | null;
  selected: string[];
  onClose: () => void;
  onOpen: (path: string) => void;
  onRename: (path: string) => void;
  onDelete: (paths: string[], permanent?: boolean) => void;
  onCopy: (paths: string[]) => void;
  onCut: (paths: string[]) => void;
  onPaste: () => void;
  onNewFolder: () => void;
  onNewFile: () => void;
  onAddFavorite: (path: string) => void;
  hasClipboard: boolean;
}

export function ContextMenu(props: ContextMenuProps) {
  const { x, y, path, selected, onClose, onOpen, onRename, onDelete, onCopy, onCut, onPaste, onNewFolder, onNewFile, onAddFavorite, hasClipboard } = props;
  const targets = path ? (selected.includes(path) ? selected : [path]) : selected;

  const run = (fn: () => void) => { fn(); onClose(); };

  return (
    <div className="context-menu" style={{ left: x, top: y }} onClick={(e) => e.stopPropagation()}>
      {path && (
        <>
          <button onClick={() => run(() => onOpen(path))}><FolderOpen size={14} /> Abrir</button>
          <button onClick={() => run(() => onRename(path))}><Pencil size={14} /> Renombrar</button>
          <button onClick={() => run(() => onAddFavorite(path))}><Star size={14} /> Añadir a favoritos</button>
        </>
      )}
      <button onClick={() => run(() => onCopy(targets))} disabled={targets.length === 0}><Copy size={14} /> Copiar</button>
      <button onClick={() => run(() => onCut(targets))} disabled={targets.length === 0}><Scissors size={14} /> Cortar</button>
      <button onClick={() => run(() => onPaste())} disabled={!hasClipboard}><ClipboardPaste size={14} /> Pegar</button>
      <button onClick={() => run(() => onDelete(targets))} disabled={targets.length === 0} className="danger"><Trash2 size={14} /> Eliminar</button>
      <button onClick={() => run(() => onDelete(targets, true))} disabled={targets.length === 0} className="danger"><Trash2 size={14} /> Eliminar permanentemente</button>
      <hr />
      <button onClick={() => run(() => onNewFolder())}><FolderPlus size={14} /> Nueva carpeta</button>
      <button onClick={() => run(() => onNewFile())}><FilePlus size={14} /> Nuevo archivo</button>
      <button onClick={onClose}><Info size={14} /> Cerrar menú</button>
    </div>
  );
}