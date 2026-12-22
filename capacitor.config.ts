const config = {
  appId: 'app.motionframe.studio',
  appName: 'MotionFrame',
  webDir: 'dist',
  bundledWebRuntime: false,
  backgroundColor: '#0B0D12',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
