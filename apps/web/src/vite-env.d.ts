/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_STRIPE_PUBLISHABLE_KEY: string;
  readonly VITE_PUBLIC_HOST?: string;
  readonly VITE_APP_HOSTS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
