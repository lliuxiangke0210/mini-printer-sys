/**
 * Platform-abstracted BLE adapter.
 *
 * Wraps uni.* BLE APIs with Promise-based interfaces, MTU negotiation,
 * write-with-retry, and service discovery. Uses #ifdef conditional
 * compilation for platform-specific behavior.
 */

import {
  OWL_BLE_SERVICE_UUID,
  OWL_BLE_DATA_INPUT_UUID,
  OWL_BLE_STATUS_REPORT_UUID,
  OWL_DEVICE_NAME,
  BLE_MTU_TARGET,
  BLE_CONNECT_TIMEOUT,
  BLE_WRITE_MAX_RETRIES,
  BLE_WRITE_RETRY_BASE_DELAY
} from '@/utils/constants'

// ==================== Adapter Lifecycle ====================

export function openBluetoothAdapter() {
  return new Promise((resolve, reject) => {
    uni.openBluetoothAdapter({
      success: () => resolve(),
      fail: (err) => reject(new Error(`蓝牙初始化失败: ${err.errMsg || err}`))
    })
  })
}

export function closeBluetoothAdapter() {
  return new Promise((resolve) => {
    uni.closeBluetoothAdapter({
      complete: () => resolve()
    })
  })
}

export function getBluetoothAdapterState() {
  return new Promise((resolve, reject) => {
    uni.getBluetoothAdapterState({
      success: (res) => resolve(res),
      fail: (err) => reject(err)
    })
  })
}

// ==================== Device Discovery ====================

export function startDeviceDiscovery(services) {
  const options = { allowDuplicatesKey: false }
  // Only add services filter if non-empty array provided.
  // Empty array [] means "match nothing" in WeChat's BLE stack.
  if (services && services.length > 0) {
    options.services = services
  }
  return new Promise((resolve, reject) => {
    uni.startBluetoothDevicesDiscovery({
      ...options,
      success: () => resolve(),
      fail: (err) => reject(new Error(err.errMsg || '扫描启动失败'))
    })
  })
}

export function stopDeviceDiscovery() {
  return new Promise((resolve) => {
    uni.stopBluetoothDevicesDiscovery({
      complete: () => resolve()
    })
  })
}

export function onDeviceFound(callback) {
  uni.onBluetoothDeviceFound((res) => {
    if (res.devices && res.devices.length > 0) {
      callback(res.devices)
    }
  })
}

export function offDeviceFound() {
  uni.offBluetoothDeviceFound()
}

// ==================== Connection ====================

export function createBLEConnection(deviceId, timeout = BLE_CONNECT_TIMEOUT) {
  return new Promise((resolve, reject) => {
    // #ifdef MP-WEIXIN
    uni.createBLEConnection({
      deviceId,
      timeout,
      success: () => resolve(),
      fail: (err) => reject(new Error(`连接失败: ${err.errMsg || err}`))
    })
    // #endif

    // #ifdef APP-PLUS
    uni.createBLEConnection({
      deviceId,
      success: () => resolve(),
      fail: (err) => reject(new Error(`连接失败: ${err.errMsg || err}`))
    })
    // #endif
  })
}

export function closeBLEConnection(deviceId) {
  return new Promise((resolve) => {
    uni.closeBLEConnection({
      deviceId,
      complete: () => resolve()
    })
  })
}

/**
 * Listen for BLE connection state changes (unexpected disconnects).
 * Returns an unsubscribe function.
 */
export function onBLEConnectionStateChange(callback) {
  uni.onBLEConnectionStateChange((res) => {
    callback({
      deviceId: res.deviceId,
      connected: res.connected
    })
  })

  return () => {
    uni.offBLEConnectionStateChange()
  }
}

// ==================== MTU Negotiation ====================

export function negotiateMTU(deviceId, mtu = BLE_MTU_TARGET) {
  // #ifdef MP-WEIXIN
  return new Promise((resolve) => {
    uni.setBLEMTU({
      deviceId,
      mtu,
      success: (res) => {
        const negotiated = res.mtu || mtu
        console.log(`[BLE] MTU negotiated: ${negotiated} (requested: ${mtu})`)
        resolve(negotiated)
      },
      fail: (err) => {
        console.warn(`[BLE] MTU negotiation failed: ${err.errMsg || err}, using default 20`)
        // On failure, WeChat will use default MTU (20 bytes).
        // Firmware requires exactly 52 bytes for DATA packets, so this is problematic.
        resolve(20)
      }
    })
  })
  // #endif

  // #ifdef APP-PLUS
  // Native Android/iOS auto-negotiates MTU
  return Promise.resolve(512)
  // #endif

  // #ifndef MP-WEIXIN
  // #ifndef APP-PLUS
  return Promise.resolve(20)
  // #endif
  // #endif
}

// ==================== Service Discovery ====================

export function getBLEDeviceServices(deviceId) {
  return new Promise((resolve, reject) => {
    uni.getBLEDeviceServices({
      deviceId,
      success: (res) => resolve(res.services),
      fail: (err) => reject(new Error(`获取服务失败: ${err.errMsg || err}`))
    })
  })
}

export function getBLEDeviceCharacteristics(deviceId, serviceId) {
  return new Promise((resolve, reject) => {
    uni.getBLEDeviceCharacteristics({
      deviceId,
      serviceId,
      success: (res) => resolve(res.characteristics),
      fail: (err) => reject(new Error(`获取特征值失败: ${err.errMsg || err}`))
    })
  })
}

/**
 * Full service discovery: validates that the printer service and
 * required characteristics exist on the connected device.
 */
export async function discoverPrinterServices(deviceId) {
  // Get all services
  const services = await getBLEDeviceServices(deviceId)

  // Find printer service
  const targetService = services.find(
    s => s.uuid.toUpperCase() === OWL_BLE_SERVICE_UUID.toUpperCase()
  )
  if (!targetService) {
    throw new Error('未找到打印机服务，请确认连接的是OWL打印机')
  }

  // Get characteristics for printer service
  const chars = await getBLEDeviceCharacteristics(deviceId, targetService.uuid)

  const dataChar = chars.find(
    c => c.uuid.toUpperCase() === OWL_BLE_DATA_INPUT_UUID.toUpperCase()
  )
  const statusChar = chars.find(
    c => c.uuid.toUpperCase() === OWL_BLE_STATUS_REPORT_UUID.toUpperCase()
  )

  if (!dataChar) {
    throw new Error('未找到数据输入特征值')
  }
  if (!statusChar) {
    throw new Error('未找到状态报告特征值')
  }

  return {
    serviceId: targetService.uuid,
    dataCharId: dataChar.uuid,
    statusCharId: statusChar.uuid,
    dataCharProps: dataChar.properties,
    statusCharProps: statusChar.properties
  }
}

// ==================== Characteristic Operations ====================

export function writeCharacteristic(deviceId, serviceId, charId, buffer) {
  return new Promise((resolve, reject) => {
    uni.writeBLECharacteristicValue({
      deviceId,
      serviceId,
      characteristicId: charId,
      value: buffer,
      success: () => resolve(),
      fail: (err) => reject(new Error(`写入失败: ${err.errMsg || err}`))
    })
  })
}

/**
 * Write characteristic with retry (exponential backoff).
 */
export async function writeWithRetry(
  deviceId, serviceId, charId, buffer,
  maxRetries = BLE_WRITE_MAX_RETRIES,
  baseDelay = BLE_WRITE_RETRY_BASE_DELAY
) {
  let lastErr = null
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      await writeCharacteristic(deviceId, serviceId, charId, buffer)
      return
    } catch (err) {
      lastErr = err
      if (attempt < maxRetries) {
        const delay = baseDelay * Math.pow(2, attempt)
        console.warn(`[BLE] Write retry ${attempt + 1}/${maxRetries} after ${delay}ms: ${err.message}`)
        await new Promise(r => setTimeout(r, delay))
      }
    }
  }
  throw new Error(`写入失败(已重试${maxRetries}次): ${lastErr.message}`)
}

export function readCharacteristic(deviceId, serviceId, charId) {
  return new Promise((resolve, reject) => {
    uni.readBLECharacteristicValue({
      deviceId,
      serviceId,
      characteristicId: charId,
      success: (res) => resolve(res),
      fail: (err) => reject(new Error(`读取失败: ${err.errMsg || err}`))
    })
  })
}

export function notifyCharacteristic(deviceId, serviceId, charId, enable) {
  return new Promise((resolve, reject) => {
    uni.notifyBLECharacteristicValueChange({
      deviceId,
      serviceId,
      characteristicId: charId,
      state: enable,
      success: () => resolve(),
      fail: (err) => reject(new Error(`通知设置失败: ${err.errMsg || err}`))
    })
  })
}

/**
 * Subscribe to characteristic value changes.
 * Returns an unsubscribe function.
 */
export function onCharacteristicValueChange(callback) {
  uni.onBLECharacteristicValueChange((res) => {
    callback({
      deviceId: res.deviceId,
      serviceId: res.serviceId,
      characteristicId: res.characteristicId,
      value: res.value
    })
  })

  return () => {
    uni.offBLECharacteristicValueChange()
  }
}

/**
 * Subscribe to printer status notifications.
 * Parses Float32Array[3] = [temp, voltage, paperOk].
 */
export function subscribeToStatus(deviceId, serviceId, statusCharId, callback) {
  const unsubscribe = onCharacteristicValueChange((res) => {
    if (res.characteristicId.toUpperCase() === statusCharId.toUpperCase()) {
      try {
        const values = new Float32Array(res.value)
        if (values.length >= 3) {
          callback({
            temp: values[0],
            voltage: values[1],
            paperOk: values[2] === 0
          })
        }
      } catch (e) {
        console.warn('[BLE] Failed to parse status data:', e)
      }
    }
  })

  // Enable notifications
  notifyCharacteristic(deviceId, serviceId, statusCharId, true)
    .catch(err => console.warn('[BLE] Failed to enable status notifications:', err))

  return unsubscribe
}

/**
 * Poll status via read (fallback when NOTIFY is not available).
 */
export function pollStatus(deviceId, serviceId, statusCharId, interval = 2000) {
  let stopped = false

  const timerId = setInterval(async () => {
    if (stopped) return

    try {
      await readCharacteristic(deviceId, serviceId, statusCharId)
      // The value will come through onCharacteristicValueChange callback
      // (registered by subscribeToStatus)
    } catch (err) {
      const msg = err.message || ''
      // Auto-stop on connection loss to avoid spamming errors
      if (msg.includes('no connection') || msg.includes('disconnected') || msg.includes('not connected')) {
        console.warn('[BLE] Device disconnected, stopping status poll')
        stopped = true
        clearInterval(timerId)
        return
      }
      console.warn('[BLE] Status poll failed:', msg)
    }
  }, interval)

  return () => {
    stopped = true
    clearInterval(timerId)
  }
}
