import { Home, Star, Clock, HardDrive, Trash2, X, Cloud } from "lucide-react";
import type { DiskInfo } from "../types";

interface SidebarProps {
  quickPaths: string[];
  disks: DiskInfo[];
  cloudFolders: { name: string; path: string }[];
  favorites: string[];
  recents: string[];
  currentPath: string;
  onNavigate: (path: string) => void;
  onAddFavorite: (path: string) => void;
  onRemoveFavorite: (path: string) => void;
}

function label(p: string) {
  const parts = p.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || p;
}

export function Sidebar(props: SidebarProps) {
  const { quickPaths, disks, cloudFolders, favorites, recents, currentPath, onNavigate, onRemoveFavorite } = props;
  return (
    <aside className="sidebar">
      <section className="sidebar-section">
        <h3>Acceso rápido</h3>
        {quickPaths.map((p) => (
          <button
            key={p}
            className={`sidebar-item ${currentPath === p ? "active" : ""}`}
            onClick={() => onNavigate(p)}
            title={p}
          >
            <Home size={16} /> <span>{label(p)}</span>
          </button>
        ))}
        <button className="sidebar-item" onClick={() => onNavigate("C:\\")} title="Este equipo">
          <HardDrive size={16} /> <span>Este equipo</span>
        </button>
      </section>

      <section className="sidebar-section">
        <h3>Unidades</h3>
        {disks.map((d) => (
          <button
            key={d.mount_point}
            className={`sidebar-item ${currentPath === d.mount_point ? "active" : ""}`}
            onClick={() => onNavigate(d.mount_point)}
            title={d.mount_point}
          >
            <HardDrive size={16} /> <span>{d.name || d.mount_point}</span>
          </button>
        ))}
      </section>

      <section className="sidebar-section">
        <h3>Nube</h3>
        {cloudFolders.length === 0 && <div className="sidebar-empty">Sin carpetas de nube detectadas</div>}
        {cloudFolders.map((c) => (
          <button
            key={c.path}
            className={`sidebar-item ${currentPath === c.path ? "active" : ""}`}
            onClick={() => onNavigate(c.path)}
            title={c.path}
          >
            <Cloud size={16} /> <span>{c.name}</span>
          </button>
        ))}
      </section>

      <section className="sidebar-section">
        <h3>Favoritos</h3>
        {favorites.length === 0 && <div className="sidebar-empty">Sin favoritos</div>}
        {favorites.map((p) => (
          <div key={p} className={`sidebar-item row ${currentPath === p ? "active" : ""}`}>
            <button className="sidebar-item-btn" onClick={() => onNavigate(p)} title={p}>
              <Star size={16} /> <span>{label(p)}</span>
            </button>
            <button className="sidebar-remove" onClick={() => onRemoveFavorite(p)} title="Quitar">
              <X size={14} />
            </button>
          </div>
        ))}
      </section>

      <section className="sidebar-section">
        <h3>Recientes</h3>
        {recents.length === 0 && <div className="sidebar-empty">Sin recientes</div>}
        {recents.slice(0, 10).map((p) => (
          <button
            key={p}
            className={`sidebar-item ${currentPath === p ? "active" : ""}`}
            onClick={() => onNavigate(p)}
            title={p}
          >
            <Clock size={16} /> <span>{label(p)}</span>
          </button>
        ))}
      </section>

      <section className="sidebar-section">
        <h3>Papelera</h3>
        <button className="sidebar-item" onClick={() => onNavigate("C:\\$Recycle.Bin")} title="Papelera">
          <Trash2 size={16} /> <span>Papelera</span>
        </button>
      </section>
    </aside>
  );
}