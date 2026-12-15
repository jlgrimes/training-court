// Picks the over-the-air update channel at build time. Store builds use "production" (the default).
// Set TC_UPDATES_CHANNEL=preview when building a test build that should follow the preview channel.
// The channel is part of the runtime fingerprint, so scripts/publish-update.mjs sets the same variable
// when it computes the runtime version and exports the bundle.
const CHANNELS = ['production', 'preview'];

module.exports = ({ config }) => {
  const channel = process.env.TC_UPDATES_CHANNEL || 'production';
  if (!CHANNELS.includes(channel)) {
    throw new Error('TC_UPDATES_CHANNEL must be one of ' + CHANNELS.join(', ') + ' (got "' + channel + '")');
  }
  return {
    ...config,
    updates: {
      ...config.updates,
      requestHeaders: { ...(config.updates && config.updates.requestHeaders), 'expo-channel-name': channel },
    },
  };
};
