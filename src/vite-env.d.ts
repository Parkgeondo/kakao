/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_NANA_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
