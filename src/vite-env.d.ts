/// <reference types="vite/client" />

/** Fonts in public/fonts, listed at build time by vite.config.ts. */
declare module "virtual:bundled-fonts" {
  const fonts: {
    name: string;
    familyName: string;
    subfamily: string;
    src: string;
  }[];
  export default fonts;
}
