// BLE Service & Characteristic UUIDs
export const OWL_BLE_SERVICE_UUID      = '4e3eeda0-83bf-45d7-8707-769d6348411c'
export const OWL_BLE_DATA_INPUT_UUID   = '4e3eedb1-83bf-45d7-8707-769d6348411c'
export const OWL_BLE_STATUS_REPORT_UUID = '4e3eedb2-83bf-45d7-8707-769d6348411c'

// Device name filter
export const OWL_DEVICE_NAME = 'OWL-Printer-MINI'

// Packet protocol constants (must match firmware)
export const MAGIC_BYTES = [0x4F, 0x57, 0x4C] // "OWL"
export const PKT_TYPE_START = 0x01
export const PKT_TYPE_DATA  = 0x02
export const PKT_TYPE_TEST  = 0x03
export const PKT_TYPE_END   = 0xFF

export const PKT_CMD_LEN  = 4    // START/END packet size
export const PKT_DATA_LEN = 52   // DATA packet size (3 magic + 1 type + 48 data)
export const PKT_TEST_LEN = 1    // TEST packet size

export const NBYTES_PER_LINE = 48   // Bytes per print line
export const PRINT_WIDTH     = 384  // Dots per line (48 bytes * 8 bits)
export const PRINT_HEIGHT    = 600  // Total lines per image (adjustable, roll paper)
export const BUFFER_LINES    = 400  // Firmware circular buffer size
export const BATCH_LINES     = 100  // Firmware processes up to 100 lines per batch

// Timing (from firmware measurements)
export const PER_LINE_TIME_MS = 30     // ~29.6ms per line (SPI + motor + heater)
export const TOTAL_PRINT_TIME_MS = PRINT_HEIGHT * PER_LINE_TIME_MS // ~11.5s

// BLE settings
export const BLE_MTU_TARGET = 52       // Minimum MTU needed for DATA packets
export const BLE_CONNECT_TIMEOUT = 3000
export const BLE_SCAN_TIMEOUT = 60000  // 60 seconds
export const BLE_WRITE_MAX_RETRIES = 3
export const BLE_WRITE_RETRY_BASE_DELAY = 50 // ms
export const STATUS_POLL_INTERVAL = 2000    // 2 seconds

// Storage keys
export const STORAGE_KEY_HISTORY = 'owl_print_history'
export const STORAGE_KEY_SETTINGS = 'owl_print_settings'
export const MAX_HISTORY = 50

// AI Image Generation
export const AI_IMAGE_BASE_URL = 'https://image.pollinations.ai/prompt/'
export const AI_IMAGE_TIMEOUT = 60000
export const AI_IMAGE_MAX_LENGTH = 500

// Print state enum
export const PRINT_STATE = {
  IDLE:       'idle',
  PROCESSING: 'processing',
  READY:      'ready',
  PRINTING:   'printing',
  DONE:       'done',
  ERROR:      'error',
  ABORTED:    'aborted'
}

// Connection state enum
export const CONNECTION_STATE = {
  IDLE:          'idle',
  SCANNING:      'scanning',
  CONNECTING:    'connecting',
  DISCOVERING:   'discovering',
  CONNECTED:     'connected',
  DISCONNECTING: 'disconnecting',
  ERROR:         'error'
}
