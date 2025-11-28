import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer';
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    ViteImageOptimizer({
      /* Image optimization settings */
      png: {
        quality: 80,
      },
      jpeg: {
        quality: 80,
      },
      jpg: {
        quality: 80,
      },
      webp: {
        quality: 80,
      },
      // Optimize SVGs
      svg: {
        multipass: true,
        plugins: [
          {
            name: 'preset-default',
            params: {
              overrides: {
                cleanupNumericValues: false,
                removeViewBox: false,
              },
              cleanupIDs: {
                minify: false,
              },
            },
          },
        ],
      },
    }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'mask-icon.svg'],
      manifest: {
        name: 'Smart Campus Assistant',
        short_name: 'Campus Assistant',
        description: 'Comprehensive campus management system with AI-powered assistance',
        theme_color: '#3b82f6',
        background_color: '#ffffff',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        orientation: 'portrait-primary',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/api\./i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 5 * 60 // 5 minutes
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              }
            }
          }
        ],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true
      },
      devOptions: {
        enabled: false,
        type: 'module'
      }
    }),
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      buffer: 'buffer',
      path: 'path-browserify',
      zlib: 'browserify-zlib',
      util: 'util',
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
    include: ['socket.io-client', 'eventemitter3'], // Include eventemitter3 for proper ESM conversion
    force: true, // Force cache rebuild - remove this after cache is fixed
    // Let Vite auto-discover dependencies instead of manually including them
    // This avoids resolution issues with packages like react-router-dom
    esbuildOptions: {
      // Force CommonJS modules to be converted properly
      mainFields: ['module', 'main'],
    },
    needsInterop: ['eventemitter3'], // Force interop for eventemitter3
  },
  build: {
    target: 'es2020', // Better CommonJS compatibility than esnext
    minify: 'terser',
    commonjsOptions: {
      include: [/node_modules/],
      transformMixedEsModules: true, // Allow mixing CommonJS and ESM
    },
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        pure_funcs: ['console.log', 'console.info'],
      },
      mangle: {
        safari10: true,
      },
    },
    rollupOptions: {
      // Handle CommonJS/ESM compatibility issues
      shimMissingExports: true, // Auto-fix missing exports
      output: {
        // manualChunks: {
        // Vendor chunks
        // 'react-vendor': ['react', 'react-dom'],
        // 'router-vendor': ['react-router-dom'],
        // 'query-vendor': ['@tanstack/react-query'],
        // 'ui-vendor': ['framer-motion', 'lucide-react'],
        // 'chart-vendor': ['recharts'],
        // 'utils-vendor': ['axios', 'string-similarity'],
        // App chunks
        // 'pages-student': [
        //   './src/pages/StudentDashboard',
        //   './src/pages/StudentAIAssistant',
        //   './src/pages/StudentNotifications',
        // ],
        // 'pages-professor': [
        //   './src/pages/ProfessorDashboard',
        //   './src/pages/ProfessorAttendance',
        //   './src/pages/ProfessorChatbot',
        //   './src/pages/ProfessorNotifications',
        //   './src/pages/ProfessorProfile',
        // ],
        // 'pages-shared': [
        //   './src/pages/Login',
        //   './src/pages/Schedule',
        //   './src/pages/Attendance',
        //   './src/pages/Profile',
        //   './src/pages/MyCourses',
        //   './src/pages/ComingSoon',
        // ],
        // },
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId
            ? chunkInfo.facadeModuleId.split('/').pop()?.replace('.tsx', '').replace('.ts', '')
            : 'chunk';
          return `js/${facadeModuleId}-[hash].js`;
        },
        entryFileNames: 'js/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          const extType = assetInfo.name?.split('.').pop();
          if (/png|jpe?g|svg|gif|tiff|bmp|ico/i.test(extType || '')) {
            return `images/[name]-[hash][extname]`;
          }
          if (/woff2?|eot|ttf|otf/i.test(extType || '')) {
            return `fonts/[name]-[hash][extname]`;
          }
          return `assets/[name]-[hash][extname]`;
        },
      },
    },
    // Enable source maps for production debugging
    sourcemap: process.env.NODE_ENV === 'development',
    // Increase chunk size warning limit
    chunkSizeWarningLimit: 1000,
    // Enable CSS code splitting
    cssCodeSplit: true,
    // Optimize CSS
    cssMinify: true,
  },
  server: {
    host: '0.0.0.0', // Listen on all network interfaces (required for network access)
    port: 5173,
    strictPort: false,
    hmr: {
      port: 5173,
    },
    // Enable CORS for network access
    cors: true,
    // Proxy removed: API client (src/services/api.ts) connects directly to backend
    // using the correct hostname (localhost or 192.168.1.4) automatically
    // proxy: {
    //   '/api': {
    //     target: 'http://localhost:3001',
    //     changeOrigin: true,
    //   }
    // }
  },
  // Performance optimizations
  esbuild: {
    logOverride: { 'this-is-undefined-in-esm': 'silent' },
  },
  // Enable gzip compression
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version),
    'process.env': {},
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
    global: 'globalThis',
    module: '{}',
  },
  // Add polyfills for Node.js globals - merged with existing resolve
});
