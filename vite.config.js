import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

/**
 * Vite 配置文件
 * 支持开发和生产环境的不同配置
 */
export default defineConfig(({ mode }) => {
    // 加载环境变量
    const env = loadEnv(mode, process.cwd(), '')
    const is_production = mode === 'production'

    const preview_port = Number(env.PORT || 3000)
    const allowed_hosts = env.ALLOWED_HOSTS
        ? env.ALLOWED_HOSTS.split(/\s*,\s*/).filter(Boolean)
        : []

    // 公共配置
    const common_config = {
        plugins: [vue()],
        resolve: {
            alias: {
                '@': resolve(__dirname, 'src'),
            },
        },
        // CSS 相关配置，支持 SCSS 预处理器
        css: {
            preprocessorOptions: {
                scss: {
                    api: 'modern-compiler', // 使用现代 SCSS 编译器
                },
            },
        },
    }

    // 开发环境配置
    const dev_config = {
        server: {
            port: Number(env.VITE_DEV_PORT || 5173),
            open: false,
            host: '0.0.0.0',
            proxy: {
                // 代理所有 API v1 路由和静态资源
                '^/(api|uploads)': {
                    // 使用环境变量或回退到 IPv4，避免 ::1 连接问题
                    target: env.VITE_API_BASE_URL || 'http://127.0.0.1:3000',
                    changeOrigin: true,
                    secure: false,
                },
            },
        },
    }

    // 生产环境配置
    const prod_config = {
        build: {
            minify: 'terser',
            terserOptions: {
                compress: {
                    drop_console: true,
                    drop_debugger: true,
                },
            },
            rollupOptions: {
                output: {
                    manualChunks: {
                        vue_core: ['vue', 'vue-router', 'pinia'],
                        element_plus: ['element-plus'],
                    },
                },
            },
            chunkSizeWarningLimit: 1000,
        },
        preview: {
            port: preview_port,
            host: '0.0.0.0',
            allowedHosts: allowed_hosts.length ? allowed_hosts : true,
        },
    }

    // 合并配置
    return {
        ...common_config,
        ...(is_production ? prod_config : dev_config),
    }
})
