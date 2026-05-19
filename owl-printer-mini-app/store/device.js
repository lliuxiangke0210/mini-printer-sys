import { reactive } from 'vue'
import { CONNECTION_STATE } from '@/utils/constants'

const state = reactive({
  // Bluetooth adapter
  adapterReady: false,

  // Scanning
  isScanning: false,
  devices: {},

  // Connection
  connectionState: CONNECTION_STATE.IDLE,
  connectedDevice: null,
  connectedServiceId: null,
  connectedCharId: null,

  // Device status (from status report characteristic)
  deviceStatus: {
    temp: null,
    voltage: null,
    paperOk: null
  },

  // Error
  lastError: null
})

export function useDeviceStore() {
  // ---- Getters ----

  const sortedDevices = () => {
    return Object.values(state.devices)
      .filter(d => d.name && d.name.includes('OWL'))
      .sort((a, b) => (b.RSSI || -100) - (a.RSSI || -100))
  }

  const isConnected = () => state.connectionState === CONNECTION_STATE.CONNECTED

  const deviceStatusText = () => {
    const s = state.deviceStatus
    const parts = []
    if (s.temp !== null) parts.push(`${s.temp.toFixed(1)}°C`)
    if (s.voltage !== null) parts.push(`${s.voltage.toFixed(1)}V`)
    if (s.paperOk !== null) parts.push(s.paperOk ? '有纸' : '缺纸')
    return parts.join('  |  ')
  }

  // ---- Actions ----

  function setAdapterReady(ready) {
    state.adapterReady = ready
  }

  function setScanning(scanning) {
    state.isScanning = scanning
    if (scanning) {
      state.connectionState = CONNECTION_STATE.SCANNING
    }
  }

  function upsertDevice(device) {
    const existing = state.devices[device.deviceId]
    state.devices[device.deviceId] = {
      deviceId: device.deviceId,
      name: device.name || device.localName || '未知设备',
      RSSI: device.RSSI,
      advertisData: device.advertisData,
      localName: device.localName
    }
  }

  function clearDevices() {
    state.devices = {}
  }

  function setConnecting() {
    state.connectionState = CONNECTION_STATE.CONNECTING
    state.lastError = null
  }

  function setDiscovering() {
    state.connectionState = CONNECTION_STATE.DISCOVERING
  }

  function setConnected(device, serviceId, charId) {
    state.connectedDevice = device
    state.connectedServiceId = serviceId
    state.connectedCharId = charId
    state.connectionState = CONNECTION_STATE.CONNECTED
    state.lastError = null
  }

  function setDisconnecting() {
    state.connectionState = CONNECTION_STATE.DISCONNECTING
  }

  function setDisconnected() {
    state.connectedDevice = null
    state.connectedServiceId = null
    state.connectedCharId = null
    state.connectionState = CONNECTION_STATE.IDLE
    state.deviceStatus = { temp: null, voltage: null, paperOk: null }
  }

  function setConnectionError(errMsg) {
    state.connectionState = CONNECTION_STATE.ERROR
    state.lastError = errMsg
  }

  function updateDeviceStatus(temp, voltage, paperOk) {
    state.deviceStatus.temp = temp
    state.deviceStatus.voltage = voltage
    state.deviceStatus.paperOk = paperOk
  }

  function clearError() {
    state.lastError = null
  }

  return {
    state,
    // getters
    sortedDevices,
    isConnected,
    deviceStatusText,
    // actions
    setAdapterReady,
    setScanning,
    upsertDevice,
    clearDevices,
    setConnecting,
    setDiscovering,
    setConnected,
    setDisconnecting,
    setDisconnected,
    setConnectionError,
    updateDeviceStatus,
    clearError
  }
}
