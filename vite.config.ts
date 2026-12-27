import { defineConfig } from 'vite'

export default defineConfig({
  publicDir: 'worlds',
  server: { watch: { ignored: ['**/worlds/**'] } },
})
