const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('glb');
// Fiber patches Three's native loaders. Keep ESM imports and CJS requires
// on the same copy, or GLTFLoader will try to use browser APIs on a phone.
config.resolver.resolveRequest = (context, name, platform) => {
  if (name === 'three' && platform !== 'web') {
    return { type: 'sourceFile', filePath: require.resolve('three') };
  }
  return context.resolveRequest(context, name, platform);
};
module.exports = config;
