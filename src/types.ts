export interface FileEntry {
  name: string;
  path: string;
  is_dir: boolean;
  is_hidden: boolean;
  size: number;
  modified: number | null;
  created: number | null;
  extension: string | null;
}

export interface CloudFolder {
  name: string;
  path: string;
}

export interface DiskInfo {
  name: string;
  mount_point: string;
  total_space: number;
  available_space: number;
  is_removable: boolean;
  fs_type: string;
}

export type ViewMode = "list" | "grid" | "details";

export type SortKey = "name" | "size" | "modified" | "type" | "extension";

export type SortDir = "asc" | "desc";

export interface SearchFilter {
  query: string;
  extension?: string;
  kind?: "all" | "file" | "folder";
  show_hidden?: boolean;
}

export interface AppState {
  currentPath: string;
  entries: FileEntry[];
  selected: Set<string>;
  viewMode: ViewMode;
  showHidden: boolean;
  sortKey: SortKey;
  sortDir: SortDir;
  searchQuery: string;
  searchResults: FileEntry[] | null;
  loading: boolean;
  error: string | null;
}