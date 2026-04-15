/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests/unit'],
  moduleNameMapper: {
    '^@shared/(.*)$': '<rootDir>/src/shared/$1',
    '^@background/(.*)$': '<rootDir>/src/background/$1',
    '^@content/(.*)$': '<rootDir>/src/content/$1',
    '^@offscreen/(.*)$': '<rootDir>/src/offscreen/$1',
    '^@popup/(.*)$': '<rootDir>/src/popup/$1',
    '^@editor/(.*)$': '<rootDir>/src/editor/$1',
  },
};
