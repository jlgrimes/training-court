// Learn more https://docs.expo.dev/guides/customizing-metro
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const coreRoot = path.resolve(projectRoot, '../packages/core');
// The website's translation files, shared so the app follows the device language like trainingcourt.app.
const translationsRoot = path.resolve(projectRoot, '../public/_gt');

const config = getDefaultConfig(projectRoot);

// packages/core (shared with the Next.js web app) lives outside this folder.
config.watchFolders = [...(config.watchFolders ?? []), coreRoot, translationsRoot];
// Resolve every dependency, including ones imported from packages/core, from the app's own node_modules.
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];
config.resolver.extraNodeModules = {
  ...(config.resolver.extraNodeModules ?? {}),
  '@training-court/core': coreRoot,
};

module.exports = config;
