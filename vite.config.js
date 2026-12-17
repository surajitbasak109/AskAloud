import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Relative asset paths let the built app run from a static host or subfolder.
  base: './',
  plugins: [tailwindcss()],
});
