// Integration tests: real screens + data layer + packages/core, with an in-memory Supabase
// (test/fake-supabase.ts) standing in for the network. Run with `npm test` in mobile/.
// Every suite runs twice: once as iOS (jest-expo/ios, *.ios.tsx files) and once as Android
// (jest-expo/android, *.android.tsx files, Platform.OS === 'android'), so both apps are covered.
const shared = {
  roots: ['<rootDir>/__tests__'],
  setupFilesAfterEnv: ['<rootDir>/test/setup.tsx'],
  moduleNameMapper: {
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@training-court/core$': '<rootDir>/../packages/core/src/index.ts',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|@supabase/.*|@tanstack/.*)',
  ],
  // packages/core lives outside mobile/: resolve its imports from mobile/node_modules (like metro.config.js).
  moduleDirectories: ['node_modules', '<rootDir>/node_modules'],
};

module.exports = {
  projects: [
    { ...shared, preset: 'jest-expo/ios', displayName: { name: 'iOS', color: 'blue' } },
    { ...shared, preset: 'jest-expo/android', displayName: { name: 'Android', color: 'green' } },
  ],
  testTimeout: 20000,
  // The rendered-app suites leave a handle open after they finish (it predates the Stats/Replay work;
  // CI already passes --forceExit). Exit once results are in so local runs don't hang.
  forceExit: true,
};
