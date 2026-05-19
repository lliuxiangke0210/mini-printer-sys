import { ref } from 'vue'
import { useDeviceStore } from '@/store/device'
import { useDeviceStatus } from '@/composables/useDeviceStatus'
import {
  createBLEConnection,
  closeBLEConnection,
  discoverPrinterServices,
  negotiateMTU,
  onBLEConnectionStateChange
} from '@/services/ble-adapter'

export function useDeviceConnection() {
  const deviceStore = useDeviceStore()
  const { startStatusMonitoring, stopStatusMonitoring } = useDeviceStatus()
  const connectingId = ref(null)

  let cleanupStatusMonitor = null
  let cleanupConnectionListener = null

  function setupConnectionMonitor() {
    // Listen for unexpected disconnections (device out of range, powered off, etc.)
    cleanupConnectionListener = onBLEConnectionStateChange((res) => {
      if (!res.connected) {
        const storeDevice = deviceStore.state.connectedDevice
        if (storeDevice && storeDevice.deviceId === res.deviceId) {
          console.log('[BLE] Connection lost unexpectedly')

          // Clean up status monitoring
          if (cleanupStatusMonitor) {
            cleanupStatusMonitor()
            cleanupStatusMonitor = null
          }

          // Clean up this listener
          if (cleanupConnectionListener) {
            cleanupConnectionListener()
            cleanupConnectionListener = null
          }

          // Update store
          deviceStore.setDisconnected()

          uni.showToast({
            title: '设备已断开连接',
            icon: 'none',
            duration: 2500
          })
        }
      }
    })
  }

  async function connectToDevice(deviceId) {
    if (connectingId.value) return

    connectingId.value = deviceId
    deviceStore.setConnecting()

    try {
      // Stop scanning before connecting (important for reliability)
      try { await uni.stopBluetoothDevicesDiscovery() } catch (e) { /* ignore */ }

      // Create BLE connection
      await createBLEConnection(deviceId)

      // Discover services and validate characteristics
      deviceStore.setDiscovering()
      const { serviceId, dataCharId, statusCharId } = await discoverPrinterServices(deviceId)

      // Negotiate MTU for larger packet support
      // #ifdef MP-WEIXIN
      const mtu = await negotiateMTU(deviceId, 52)
      if (mtu < 52) {
        console.warn(`[BLE] MTU ${mtu} < 52, large packet writes may be fragmented`)
      }
      // #endif

      // Get device info for the store
      const device = deviceStore.state.devices[deviceId]
      const deviceInfo = {
        deviceId,
        name: device?.name || 'OWL-Printer-MINI'
      }

      // Update store
      deviceStore.setConnected(deviceInfo, serviceId, dataCharId)

      // Start monitoring device status
      cleanupStatusMonitor = startStatusMonitoring(deviceId, serviceId, statusCharId)

      // Monitor for unexpected disconnections
      setupConnectionMonitor()

      uni.showToast({
        title: '连接成功',
        icon: 'success',
        duration: 1500
      })

    } catch (err) {
      console.error('[BLE] Connection failed:', err)
      deviceStore.setConnectionError(err.message)
      uni.showToast({
        title: err.message || '连接失败',
        icon: 'none',
        duration: 2500
      })
    } finally {
      connectingId.value = null
    }
  }

  async function disconnectDevice() {
    const device = deviceStore.state.connectedDevice
    if (!device) return

    deviceStore.setDisconnecting()

    try {
      // Stop connection state listener
      if (cleanupConnectionListener) {
        cleanupConnectionListener()
        cleanupConnectionListener = null
      }

      // Stop status monitoring
      if (cleanupStatusMonitor) {
        cleanupStatusMonitor()
        cleanupStatusMonitor = null
      }

      // Close BLE connection
      await closeBLEConnection(device.deviceId)

    } catch (e) {
      console.warn('[BLE] Disconnect error:', e)
    } finally {
      deviceStore.setDisconnected()
    }
  }

  return {
    connectingId,
    connectToDevice,
    disconnectDevice
  }
}
