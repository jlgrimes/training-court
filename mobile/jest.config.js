// Integration tests: real screens + data layer + packages/core, with an in-memory Supabase
// (test/fake-supabase.ts) standing in for the network. Run with `npm test` in mobile/.
module.exports = {
  preset: 'jest-expo/ios',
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
  testTimeout: 20000,
};
