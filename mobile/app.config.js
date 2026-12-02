const { withEntitlementsPlist } = require('expo/config-plugins');
const appJson = require('./app.json');

function pluginName(plugin) {
  return Array.isArray(plugin) ? plugin[0] : plugin;
}

module.exports = () => {
  const skipPushOnIos = process.env.EAS_BUILD_PLATFORM === 'ios';

  const plugins = [
    ...appJson.expo.plugins.filter((plugin) => {
      if (skipPushOnIos && pluginName(plugin) === 'expo-notifications') {
        return false;
      }
      return true;
    }),
    '@react-native-community/datetimepicker',
  ];

  let config = {
    ...appJson.expo,
    plugins,
  };

  if (skipPushOnIos) {
    config = withEntitlementsPlist(config, (modConfig) => {
      delete modConfig.modResults['aps-environment'];
      return modConfig;
    });
  }

  return config;
};
