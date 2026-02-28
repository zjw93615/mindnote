# Migration Guide: Flutter to React + Electron

## Overview
This project has been migrated from Flutter to a React + Electron architecture to provide better web support and desktop integration.

## Project Structure
- `frontend/`: Root of the new project.
  - `src/`: React source code.
    - `pages/`: Application pages (Login, Register, Notebooks, Editor).
    - `store/`: Zustand state management (Auth, Notebooks).
    - `utils/`: Helper functions (Upload).
    - `api.ts`: Axios configuration.
  - `electron/`: Electron main process code.
  - `dist/`: Built web assets.
  - `dist-electron/`: Built Electron main process assets.

## Running the Project

### Prerequisites
- Node.js (v16+)
- npm

### Development
1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Start the development server (runs both Vite and Electron):
   ```bash
   npm run dev
   ```

### Building
- **Web Build**:
  ```bash
  npm run build
  ```
  Output: `dist/`

- **Desktop Build (Mac/Windows)**:
  ```bash
  npm run electron:build
  ```
  Output: `release/`

## Key Changes from Flutter
- **State Management**: Replaced Riverpod with Zustand.
- **Routing**: Replaced GoRouter with React Router v6.
- **UI Components**: Custom Tailwind CSS components instead of Material widgets.
- **Editor**: `@uiw/react-markdown-editor` provides a similar split-view experience.
- **Storage**: `localStorage` (via Zustand persist) replaces Hive for auth tokens.

## Troubleshooting
- If `npm run dev` fails on Electron launch, ensure no other Electron instances are running.
- If API calls fail, check `VITE_API_URL` in `.env` or `api.ts`. Default is `http://localhost:8000/api/v1`.
