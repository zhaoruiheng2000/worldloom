import { defineConfig } from 'vite'

export default defineConfig({
  // 相对 base：构建产物可部署在任意子路径（例如 GitHub Pages 的 /<repo>/）
  base: './',
  publicDir: 'worlds',
  server: { watch: { ignored: ['**/worlds/**'] } },
})
