import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.taraveda.app',
  appName: 'TaraVeda',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    Keyboard: {
      resize: 'body',
      resizeOnFullScreen: true,
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
    },
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#0B0F17',
      showSpinner: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_taraveda',
      iconColor: '#D4AF37',
    },
  },
};

export default config;
