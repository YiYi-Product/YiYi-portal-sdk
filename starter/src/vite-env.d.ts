/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_YIYI_API_BASE?: string;
  readonly VITE_YIYI_PROXY_TARGET?: string;
  readonly VITE_MOCK_MODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
