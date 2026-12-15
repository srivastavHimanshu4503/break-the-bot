/// <reference types="vite/client" />

// Binary assets imported as URLs (Vite handles both; see assetsInclude in vite.config.ts).
declare module '*.glb' {
  const url: string;
  export default url;
}
declare module '*.png' {
  const url: string;
  export default url;
}
