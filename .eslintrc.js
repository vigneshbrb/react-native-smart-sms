module.exports = {
  root: true,
  extends: '@react-native',
  ignorePatterns: ['android/**/build/', '.claude/worktrees/'],
  rules: {
    // native-theming spec: text must always render in the OS system font.
    'no-restricted-syntax': [
      'error',
      {selector: "Property[key.name='fontFamily']", message: 'Do not set fontFamily: the app uses the OS system font.'},
      {selector: "JSXAttribute[name.name='fontFamily']", message: 'Do not set fontFamily: the app uses the OS system font.'},
    ],
    'react-native/no-inline-styles': 'off',
    'react/no-unstable-nested-components': ['warn', {allowAsProps: true}],
  },
};
