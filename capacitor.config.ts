const config = {
  appId: 'app.motionframe.studio',
  appName: 'MotionFrame',
  webDir: 'dist',
  backgroundColor: '#0B0D12',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    buildOptions: {
      releaseType: 'AAB',
    },
  },
};

export default config;
