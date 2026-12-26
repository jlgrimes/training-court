const os = require('node:os')
const nextJest = require('next/jest.js')

// Load this config directly in Node. Next's SWC transform still handles TS/TSX tests.
const createJestConfig = nextJest({ dir: './' })
const cpus = os.availableParallelism?.() ?? os.cpus().length

/** @type {import('jest').Config} */
const config = {
  coverageProvider: 'v8',
  testEnvironment: 'jsdom',
  // Bound concurrent jsdom workers on shared machines. CLI flags still take precedence.
  maxWorkers: Math.max(1, Math.min(2, cpus - 1)),
  testPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/e2e/', '<rootDir>/mobile/', '<rootDir>/updates-server/'],
  modulePathIgnorePatterns: ['<rootDir>/mobile/'],
}

module.exports = createJestConfig(config)
