const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Required for Firebase JS SDK on Expo SDK 53+ (Hermes release builds crash without this).
// https://docs.expo.dev/guides/using-firebase/#configure-metro
config.resolver.sourceExts.push('cjs');
config.resolver.unstable_enablePackageExports = false;

// With packageExports disabled, `firebase/auth` resolves to the web build which has
// in-memory persistence only. Point native at the RN entry so AsyncStorage persistence works.
const rnAuthEntry = path.resolve(__dirname, 'node_modules/@firebase/auth/dist/rn/index.js');
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    (platform === 'android' || platform === 'ios') &&
    (moduleName === 'firebase/auth' || moduleName === '@firebase/auth')
  ) {
    return { type: 'sourceFile', filePath: rnAuthEntry };
  }
  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
