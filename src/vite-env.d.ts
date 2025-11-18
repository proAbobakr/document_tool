/// <reference types="vite/client" />

interface Window {
  electronAPI: {
    selectFolder: () => Promise<string | null>;
    selectFile: () => Promise<string | null>;
  };
}
