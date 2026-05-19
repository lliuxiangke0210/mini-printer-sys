import { ref } from 'vue'
import { useDeviceStore } from '@/store/device'
import { openBluetoothAdapter, getBluetoothAdapterState } from '@/services/ble-adapter'

// Module-level guard: BLE adapter state listener only registered once
let adapterListenerRegistered = false

export function useBluetooth() {
  const deviceStore = useDeviceStore()
  const adapterReady = ref(false)
  const initializing = ref(false)
  const initError = ref(null)

  async function initBluetooth() {
    if (initializing.value) return
    initializing.value = true
    initError.value = null

    try {
      // Check if adapter is already available
      try {
        const state = await getBluetoothAdapterState()
        if (state.available) {
          adapterReady.value = true
          deviceStore.setAdapterReady(true)
          initializing.value = false
          return
        }
      } catch (e) {
        // Adapter not opened yet, try opening it
      }

      await openBluetoothAdapter()
      adapterReady.value = true
      deviceStore.setAdapterReady(true)

      // Register adapter state listener ONCE (not per page load)
      if (!adapterListenerRegistered) {
        adapterListenerRegistered = true
        uni.onBluetoothAdapterStateChange((res) => {
          adapterReady.value = res.available
          deviceStore.setAdapterReady(res.available)
          if (!res.available) {
            initError.value = '蓝牙已关闭'
          }
        })
      }

    } catch (err) {
      adapterReady.value = false
      deviceStore.setAdapterReady(false)
      initError.value = err.message

      uni.showToast({
        title: '请开启手机蓝牙',
        icon: 'none',
        duration: 2500
      })
    } finally {
      initializing.value = false
    }
  }

  return {
    adapterReady,
    initializing,
    initError,
    initBluetooth
  }
}
