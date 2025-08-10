// babel.config.js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      // Expo’s preset includes React, React Native and JSX support
      "babel-preset-expo"
    ],
    // No additional plugins needed for plain JS/JSX
  };
};
