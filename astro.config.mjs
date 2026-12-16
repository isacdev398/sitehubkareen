import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://kareenguimaraess.com.br',
  integrations: [react()],
  devToolbar: { enabled: false },
  // "file" mantém os endereços de sempre: / e /cupons.html
  build: { format: 'file', inlineStylesheets: 'always' },
});
