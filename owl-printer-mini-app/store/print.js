import { reactive } from 'vue'
import { PRINT_STATE, MAX_HISTORY, STORAGE_KEY_HISTORY, STORAGE_KEY_SETTINGS } from '@/utils/constants'
import { getStorage, setStorage } from '@/utils/storage'

const state = reactive({
  // Image
  selectedImagePath: null,
  originalImageInfo: null,

  // Processed bitmap data (Uint8ClampedArray, 384 * 48 = 18432 bytes)
  processedImageData: null,

  // Settings
  darkness: 15,  // -100 to 100 (1800us heater + threshold 120 handles density)
  contrast: 20,  // -100 to 100 (stronger contrast for sharper edges)

  // Print state
  printState: PRINT_STATE.IDLE,
  printProgress: { sent: 0, total: 384 },
  lastError: null,

  // History (loaded lazily)
  printHistory: [],

  // Abort controller
  _abortFlag: false
})

export function usePrintStore() {
  // ---- Getters ----

  const canPrint = () => {
    return state.processedImageData !== null &&
           state.printState === PRINT_STATE.READY
  }

  const isFromEditor = () => {
    return state.processedImageData !== null && state.selectedImagePath === null
  }

  const progressPercent = () => {
    if (state.printProgress.total === 0) return 0
    return Math.round(state.printProgress.sent / state.printProgress.total * 100)
  }

  // ---- Settings ----

  function loadSettings() {
    const saved = getStorage(STORAGE_KEY_SETTINGS, {})
    if (saved.darkness !== undefined) state.darkness = saved.darkness
    if (saved.contrast !== undefined) state.contrast = saved.contrast
  }

  function saveSettings() {
    setStorage(STORAGE_KEY_SETTINGS, {
      darkness: state.darkness,
      contrast: state.contrast
    })
  }

  function setDarkness(val) {
    state.darkness = Math.max(-100, Math.min(100, val))
    saveSettings()
  }

  function setContrast(val) {
    state.contrast = Math.max(-100, Math.min(100, val))
    saveSettings()
  }

  // ---- Image ----

  function setSelectedImage(path, info = null) {
    state.selectedImagePath = path
    state.originalImageInfo = info
    state.processedImageData = null
    state.printState = PRINT_STATE.IDLE
  }

  function setProcessedImage(data) {
    state.processedImageData = data
    state.printState = PRINT_STATE.READY
    state.lastError = null
  }

  function clearImage() {
    state.selectedImagePath = null
    state.originalImageInfo = null
    state.processedImageData = null
    state.printState = PRINT_STATE.IDLE
  }

  // ---- Print flow ----

  function startPrinting() {
    state.printState = PRINT_STATE.PRINTING
    state.printProgress = { sent: 0, total: 384 }
    state.lastError = null
    state._abortFlag = false
  }

  function updateProgress(sent) {
    state.printProgress.sent = sent
  }

  function printDone() {
    state.printState = PRINT_STATE.DONE
  }

  function printError(errMsg) {
    state.printState = PRINT_STATE.ERROR
    state.lastError = errMsg
  }

  function abortPrint() {
    state._abortFlag = true
  }

  function isAborted() {
    return state._abortFlag
  }

  function resetPrintState() {
    state.printState = state.processedImageData ? PRINT_STATE.READY : PRINT_STATE.IDLE
    state.printProgress = { sent: 0, total: 384 }
    state.lastError = null
    state._abortFlag = false
  }

  // ---- History ----

  function loadHistory() {
    state.printHistory = getStorage(STORAGE_KEY_HISTORY, [])
  }

  /**
   * Copy image from temp path to persistent app storage.
   * Temp paths from chooseMedia become invalid after the session.
   */
  function persistImage(tempPath) {
    return new Promise((resolve) => {
      if (!tempPath) return resolve(null)

      const fs = uni.getFileSystemManager()
      const fileName = `print_${Date.now()}.jpg`
      const destPath = `${uni.env.USER_DATA_PATH}/${fileName}`

      try {
        fs.saveFile({
          tempFilePath: tempPath,
          filePath: destPath,
          success: (res) => {
            resolve(res.savedFilePath || destPath)
          },
          fail: (err) => {
            console.warn('[Store] Failed to persist image:', err.errMsg)
            // Fall back to original temp path (may still work briefly)
            resolve(tempPath)
          }
        })
      } catch (e) {
        console.warn('[Store] saveFile exception:', e)
        resolve(tempPath)
      }
    })
  }

  async function addToHistory(entry) {
    loadHistory()

    // Persist the image to app storage so it survives session restarts
    const persistentPath = await persistImage(state.selectedImagePath)

    const record = {
      id: Date.now().toString(36) + Math.random().toString(36).substr(2, 6),
      timestamp: Date.now(),
      imagePath: persistentPath,  // Persistent path, not temp
      darkness: state.darkness,
      contrast: state.contrast,
      ...entry
    }
    state.printHistory.unshift(record)

    // Prune old entries
    while (state.printHistory.length > MAX_HISTORY) {
      const removed = state.printHistory.pop()
      removeHistoryFile(removed)
    }

    setStorage(STORAGE_KEY_HISTORY, state.printHistory)
  }

  function removeHistoryFile(item) {
    if (item && item.imagePath && item.imagePath.includes(uni.env.USER_DATA_PATH)) {
      try {
        uni.getFileSystemManager().unlink({
          filePath: item.imagePath,
          fail: () => { /* file may already be gone */ }
        })
      } catch (e) { /* ignore */ }
    }
  }

  function removeHistory(id) {
    const item = state.printHistory.find(h => h.id === id)
    if (item) removeHistoryFile(item)
    state.printHistory = state.printHistory.filter(h => h.id !== id)
    setStorage(STORAGE_KEY_HISTORY, state.printHistory)
  }

  function clearHistory() {
    // Clean up all persisted image files
    for (const item of state.printHistory) {
      removeHistoryFile(item)
    }
    state.printHistory = []
    setStorage(STORAGE_KEY_HISTORY, [])
  }

  return {
    state,
    // getters
    canPrint,
    isFromEditor,
    progressPercent,
    // settings
    loadSettings,
    saveSettings,
    setDarkness,
    setContrast,
    // image
    setSelectedImage,
    setProcessedImage,
    clearImage,
    // print flow
    startPrinting,
    updateProgress,
    printDone,
    printError,
    abortPrint,
    isAborted,
    resetPrintState,
    // history
    loadHistory,
    addToHistory,
    removeHistory,
    clearHistory
  }
}
