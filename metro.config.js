const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// The browser version's database, sql.js, mentions Node modules that it only uses in Node.
const NODE_ONLY = ['fs', 'path', 'crypto'];
config.resolver.resolveRequest = (context, name, platform) =>
  NODE_ONLY.includes(name) && context.originModulePath.includes('/sql.js/') ? { type: 'empty' } : context.resolveRequest(context, name, platform);

module.exports = config;
