import type { CapacitorConfig } from '@capacitor/cli'

// The app opens the live site, so website updates reach the app without a new store release.
const config: CapacitorConfig = {
  // Permanent once the app is in the stores. Do not change.
  appId: 'ca.rommana.rewards',
  appName: 'Rommana Rewards',
  webDir: 'mobile-shell',
  backgroundColor: '#f8f5f0',
  server: {
    url: 'https://rommana-loyalty.vercel.app/dashboard',
    errorPath: 'offline.html',
  },
  ios: { contentInset: 'always' },
  plugins: {
    FirebaseMessaging: { presentationOptions: ['alert', 'sound'] },
  },
}

export default config
