# CleArchives

Explorador y administrador de archivos moderno desarrollado por **Studio Clearline**.

## Stack

- **Frontend:** React 19 + TypeScript + Vite
- **Desktop:** Electron (acceso real al sistema de archivos vía Node.js en el proceso principal)
- **UI:** CSS puro, identidad Clearline (Deep Azure #0062E0)

## Desarrollo

```bash
npm install
npm run electron:dev
```

## Build

```bash
npm run electron:build
```

## Estructura

```
src/                # Frontend React
electron/           # Proceso principal Electron + preload
  main.cjs          # IPC y acceso al sistema de archivos
  preload.cjs       # Puente seguro al renderer
```

## Seguridad

- No se eliminan ni modifican archivos del sistema automáticamente.
- Operaciones destructivas requieren confirmación.
- Directorios protegidos bloquean eliminación/movimiento/renombrado.