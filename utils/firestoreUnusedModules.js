/*
  Firestore's browser build imports two things this app never runs. See the
  webpack rule in next.config.js and tests/unit/firestore-bundle.test.ts.
*/

// Only pipeline queries (like, regex_contains, regex_match) use it.
export const RE2JS = {
  compile() {
    throw new Error('re2js is not bundled: Firestore pipelines are unsupported')
  },
}

// Only `value instanceof Buffer || value instanceof Uint8Array` uses it.
export const Buffer = Uint8Array
