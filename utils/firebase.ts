import firebase from 'firebase/compat/app'
import 'firebase/compat/firestore'

const firebaseConfig = {
  apiKey: process.env.API_KEY,
  projectId: process.env.PROJECT_ID,
  appId: process.env.APP_ID,
}

const firebaseApp = firebase.apps[0] || firebase.initializeApp(firebaseConfig)

const uiTests = process.env.UI_TESTS === '1'

const db = firebaseApp.firestore()
if (uiTests) {
  if (
    !/^demo-coronabingo-ui-[a-f0-9]{8}$/.test(process.env.PROJECT_ID || '') ||
    !/^127\.0\.0\.1:\d{4,5}$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')
  ) {
    throw new Error('UI tests require the local demo Firestore emulator.')
  }
  db.settings({ host: process.env.FIRESTORE_EMULATOR_HOST, ssl: false })
}

const server = uiTests
  ? `http://${process.env.FIRESTORE_EMULATOR_HOST}`
  : 'https://firestore.googleapis.com'

/** Whether the server answers at all. It names no document: no reads. */
const isServerReachable = async () => {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 10000)
  try {
    await fetch(server, {
      cache: 'no-store',
      credentials: 'omit',
      method: 'HEAD',
      mode: 'no-cors',
      signal: controller.signal,
    })
    return true
  } catch {
    return false
  } finally {
    window.clearTimeout(timer)
  }
}

/**
 * Replaces connections that may be dead. Until the server confirms the data
 * again, snapshots say that they come from the local copy.
 */
const reconnect = async () => {
  await db.disableNetwork()
  await db.enableNetwork()
}

const { FieldValue, Timestamp } = firebase.firestore

const roomsRef = db.collection('rooms')

const runTransaction = db.runTransaction.bind(db)

export {
  FieldValue,
  isServerReachable,
  reconnect,
  roomsRef,
  runTransaction,
  Timestamp,
}
