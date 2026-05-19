/**
 * uni.storage wrapper with JSON serialization and error handling.
 */

export function getStorage(key, defaultValue = null) {
  try {
    const raw = uni.getStorageSync(key)
    if (raw === '' || raw === undefined || raw === null) return defaultValue
    return JSON.parse(raw)
  } catch (e) {
    return defaultValue
  }
}

export function setStorage(key, value) {
  try {
    uni.setStorageSync(key, JSON.stringify(value))
    return true
  } catch (e) {
    console.error(`[storage] Failed to write key "${key}":`, e)
    return false
  }
}

export function removeStorage(key) {
  try {
    uni.removeStorageSync(key)
    return true
  } catch (e) {
    return false
  }
}

export function clearStorage() {
  try {
    uni.clearStorageSync()
    return true
  } catch (e) {
    return false
  }
}
