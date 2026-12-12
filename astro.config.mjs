import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://purebudsmarket.com',

  /**
   * Fully static. Every route is prerendered to HTML in `dist/` and served
   * from Cloudflare Pages' CDN; there is no server code and no Worker. The
   * checkout emails the order through the forms endpoint (src/config/forms.ts)
   * and hands payment off to the shopper's chosen method — nothing is charged
   * on the site itself.
   */
  output: 'static',

  integrations: [svelte(), sitemap()],
  build: {
    inlineStylesheets: 'auto',
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
});
