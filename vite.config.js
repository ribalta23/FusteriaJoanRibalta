import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    {
      // `npm run preview` fa el mateix que el .htaccess: les rutes de Vue van a app.html
      name: 'preview-app-html',
      configurePreviewServer(server) {
        server.middlewares.use((req, _res, next) => {
          const path = req.url.split('?')[0]
          if (path === '/privacitat') req.url = '/privacitat/index.html'
          else if (path !== '/' && !path.includes('.') && !path.startsWith('/privacitat')) req.url = '/app.html'
          next()
        })
      },
    },
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  server: {
    host: true, // This exposes the server to your network
    port: 5173,  // Specify a port to avoid the "trying another one" message
  }
})
