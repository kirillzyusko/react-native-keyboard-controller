/** @type {import('@jest/types').Config.InitialOptions} */
module.exports = {
  preset: "ts-jest",
  testMatch: ["<rootDir>/**/*.e2e.ts"],
  testTimeout: 120000,
  maxWorkers: 1,
  globalSetup: "detox/runners/jest/globalSetup",
  globalTeardown: "detox/runners/jest/globalTeardown",
  reporters: ["detox/runners/jest/reporter"],
  testEnvironment: "<rootDir>/setup/testEnvironment.js",
  setupFilesAfterEnv: ["<rootDir>/setup-jest.ts"],
  verbose: true,
};
