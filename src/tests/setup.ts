import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { webcrypto } from 'node:crypto'

// jsdom exposes window.crypto without SubtleCrypto; auth hashing needs it.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
    writable: true,
  })
}

// jsdom has no IndexedDB quota behaviour; make quota errors explicit if used.
if (!globalThis.URL.createObjectURL) {
  Object.defineProperty(globalThis.URL, 'createObjectURL', {
    value: () => 'blob:test',
    configurable: true,
    writable: true,
  })
  Object.defineProperty(globalThis.URL, 'revokeObjectURL', {
    value: () => undefined,
    configurable: true,
    writable: true,
  })
}
