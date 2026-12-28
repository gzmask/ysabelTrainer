import { defineConfig, type PreviewServer, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'

// Match GitHub Pages directory-index resolution before Vite falls back to the SPA.
function upgradeRoute({ middlewares }: ViteDevServer | PreviewServer) {
  middlewares.use((req, _res, next) => {
    const path = req.url?.split('?')[0]
    if (path?.endsWith('/upgrade') || path?.endsWith('/upgrade/')) {
      req.url = path.replace(/\/?$/, '/index.html')
    }
    next()
  })
}

export default defineConfig({
  base: './',
  plugins: [
    react(),
    { name: 'upgrade-route', configureServer: upgradeRoute, configurePreviewServer: upgradeRoute },
  ],
})
