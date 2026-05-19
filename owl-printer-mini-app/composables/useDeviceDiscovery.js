import { ref } from 'vue'
import { useDeviceStore } from '@/store/device'
import { BLE_SCAN_TIMEOUT } from '@/utils/constants'

export function useDeviceDiscovery() {
  const deviceStore = useDeviceStore()
  const scanning = ref(false)
  let scanTimerId = null

  async function startScan() {
    if (scanning.value) return

    // Guard: don't allow scanning while connected (reset would disconnect)
    if (deviceStore.isConnected()) {
      uni.showToast({ title: '请先断开当前连接', icon: 'none', duration: 2000 })
      return
    }

    deviceStore.clearDevices()

    try {
      // Reset bluetooth adapter for a clean BLE state.
      // This fixes the WeChat bug where stop+restart discovery fails.
      await new Promise((resolve) => {
        uni.closeBluetoothAdapter({ complete: resolve })
      })
      await new Promise(r => setTimeout(r, 300))

      await new Promise((resolve, reject) => {
        uni.openBluetoothAdapter({
          success: resolve,
          fail: (err) => reject(new Error(err.errMsg || '蓝牙初始化失败'))
        })
      })

      // Register device found callback fresh after adapter reset
      uni.onBluetoothDeviceFound((res) => {
        if (!scanning.value) return
        if (res.devices && res.devices.length > 0) {
          for (const device of res.devices) {
            const name = device.name || device.localName || ''
            if (name && name.includes('OWL')) {
              deviceStore.upsertDevice(device)
            }
          }
        }
      })

      // Start discovery
      await new Promise((resolve, reject) => {
        uni.startBluetoothDevicesDiscovery({
          allowDuplicatesKey: false,
          success: resolve,
          fail: (err) => reject(new Error(err.errMsg || '扫描启动失败'))
        })
      })

      scanning.value = true
      deviceStore.setScanning(true)

      scanTimerId = setTimeout(() => stopScan(), BLE_SCAN_TIMEOUT)

    } catch (err) {
      scanning.value = false
      deviceStore.setScanning(false)
      uni.showToast({ title: err.message || '扫描失败', icon: 'none', duration: 2500 })
    }
  }

  async function stopScan() {
    scanning.value = false
    deviceStore.setScanning(false)

    if (scanTimerId) {
      clearTimeout(scanTimerId)
      scanTimerId = null
    }

    await new Promise((resolve) => {
      uni.stopBluetoothDevicesDiscovery({ complete: resolve })
    })
  }

  return { scanning, startScan, stopScan }
}
