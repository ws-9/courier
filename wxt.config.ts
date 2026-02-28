import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [
      tailwindcss(),
    ],
  }),
  manifest: {
    name: 'AI Planner Courier',
    version: '0.1.0',
    description: 'Syncs Canvas assignments to your AI Planner.',
    permissions: ['storage', 'cookies', 'notifications'],
    optional_host_permissions: ['https://*/*'],
    action: {
      default_title: 'AI Planner',
    },
  },
});
