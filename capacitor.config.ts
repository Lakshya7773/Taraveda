import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.taraveda.app',
  appName: 'TaraVeda',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#FAF8F5',
      showSpinner: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_taraveda',
      iconColor: '#D97706',
    },
  },
};

export default config;
