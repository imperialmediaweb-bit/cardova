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

/** Web NFC, available in Chrome on Android only. */
interface NDEFReader {
  write(message: { records: { recordType: string; data: string }[] }): Promise<void>;
}

interface Window {
  NDEFReader?: new () => NDEFReader;
}
