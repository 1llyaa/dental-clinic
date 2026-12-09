import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { rename, rmdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { COMING_SOON } from './src/config.ts';

const locales = ['cs', 'en', 'de', 'it'];

// Astro emits /404.html for the root, but /en/404/index.html for locale 404s.
// Static hosts look for <dir>/404.html, so flatten those after build.
const flattenLocale404 = {
  name: 'flatten-locale-404',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const out = fileURLToPath(dir);
      for (const locale of locales.slice(1)) {
        const nested = `${out}${locale}/404/index.html`;
        try {
          await rename(nested, `${out}${locale}/404.html`);
          await rmdir(`${out}${locale}/404`);
        } catch (e) {
          if (e.code !== 'ENOENT') throw e;
        }
      }
    },
  },
};

export default defineConfig({
  output: 'static',
  site: 'https://dentiyak.com',
  integrations: [
    sitemap({
      filter: (page) =>
        COMING_SOON ? page === 'https://dentiyak.com/' : !/\/404\/?$/.test(page),
    }),
    flattenLocale404,
  ],
  image: {
    endpoint: {
      route: '/_image',
      entrypoint: './src/dev-image-endpoint.ts',
    },
  },
  i18n: {
    defaultLocale: 'cs',
    locales,
    routing: {
      prefixDefaultLocale: false
    }
  }
});
