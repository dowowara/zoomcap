// ============================================================
// ZoomCap – Recording Storage (IndexedDB)
// Speichert Recording-Blobs ohne Base64-Overhead
// Shared zwischen offscreen (write) und editor (read)
// ============================================================

const DB_NAME = 'zoomcap_recordings'
const DB_VERSION = 1
const STORE_NAME = 'blobs'
const LATEST_KEY = 'latest_recording'
const WEBCAM_KEY = 'latest_webcam'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// WICHTIG: Alle write-Operationen resolven bei tx.oncomplete,
// NICHT bei request.onsuccess. Erst oncomplete garantiert dass
// die Daten committed sind und von anderen Connections gelesen
// werden können.

export async function saveRecordingBlob(blob: Blob): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(blob, LATEST_KEY)
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); reject(tx.error) }
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error('Transaction aborted')) }
  })
}

export async function loadRecordingBlob(): Promise<Blob | null> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const request = tx.objectStore(STORE_NAME).get(LATEST_KEY)
    tx.oncomplete = () => {
      db.close()
      const result = request.result as Blob | undefined
      resolve(result ?? null)
    }
    tx.onerror = () => { db.close(); reject(tx.error) }
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error('Transaction aborted')) }
  })
}

export async function saveWebcamBlob(blob: Blob): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(blob, WEBCAM_KEY)
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); reject(tx.error) }
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error('Transaction aborted')) }
  })
}

export async function loadWebcamBlob(): Promise<Blob | null> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const request = tx.objectStore(STORE_NAME).get(WEBCAM_KEY)
    tx.oncomplete = () => {
      db.close()
      const result = request.result as Blob | undefined
      resolve(result ?? null)
    }
    tx.onerror = () => { db.close(); reject(tx.error) }
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error('Transaction aborted')) }
  })
}

export async function clearRecordingBlob(): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(LATEST_KEY)
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); reject(tx.error) }
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error('Transaction aborted')) }
  })
}
