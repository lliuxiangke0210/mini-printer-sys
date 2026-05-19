import { useDeviceStore } from '@/store/device'
import {
  subscribeToStatus,
  pollStatus
} from '@/services/ble-adapter'
import { STATUS_POLL_INTERVAL } from '@/utils/constants'

export function useDeviceStatus() {
  const deviceStore = useDeviceStore()

  let unsubscribe = null
  let pollCleanup = null

  function startStatusMonitoring(deviceId, serviceId, statusCharId) {
    // Try NOTIFY-based subscription first
    try {
      unsubscribe = subscribeToStatus(deviceId, serviceId, statusCharId, (status) => {
        deviceStore.updateDeviceStatus(
          status.temp,
          status.voltage,
          status.paperOk
        )
      })
      console.log('[BLE] Status NOTIFY subscription active')
    } catch (e) {
      console.warn('[BLE] NOTIFY not available, falling back to polling:', e.message)
      unsubscribe = null
    }

    // Always start polling as fallback (firmware NOTIFY not implemented).
    // The firmware's ble_report_status() function body is empty,
    // so we use periodic readCharacteristic instead.
    // Results come through the onBLECharacteristicValueChange callback
    // registered by subscribeToStatus above.
    pollCleanup = pollStatus(
      deviceId, serviceId, statusCharId,
      STATUS_POLL_INTERVAL
    )

    // Return cleanup function
    return () => {
      stopStatusMonitoring()
    }
  }

  function stopStatusMonitoring() {
    if (unsubscribe) {
      try { unsubscribe() } catch (e) { /* ignore */ }
      unsubscribe = null
    }
    if (pollCleanup) {
      try { pollCleanup() } catch (e) { /* ignore */ }
      pollCleanup = null
    }
  }

  return {
    startStatusMonitoring,
    stopStatusMonitoring
  }
}
