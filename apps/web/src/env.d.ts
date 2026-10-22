/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BLAGUE_NYAN?: string;
  readonly VITE_BLAGUE_NYAN_VOLUME?: string;
  readonly VITE_BLAGUE_NYAN_LOCAL?: string;
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<object, object, unknown>;
  export default component;
}
