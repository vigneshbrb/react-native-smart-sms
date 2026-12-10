module.exports = api => {
  const isProd = api.env('production');
  return {
    presets: ['module:@react-native/babel-preset'],
    // local-data-privacy spec: release builds never log message content.
    plugins: isProd ? ['transform-remove-console'] : [],
  };
};
