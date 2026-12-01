// no unused imports

interface StatusBarProps {
  currentPath: string;
  totalCount: number;
  selectedCount: number;
  loading: boolean;
}

export function StatusBar(props: StatusBarProps) {
  return (
    <footer className="statusbar">
      <span className="status-path">{props.currentPath}</span>
      <span className="status-info">
        {props.loading ? "Cargando…" : `${props.totalCount} elementos`}
        {props.selectedCount > 0 ? ` · ${props.selectedCount} seleccionados` : ""}
      </span>
    </footer>
  );
}