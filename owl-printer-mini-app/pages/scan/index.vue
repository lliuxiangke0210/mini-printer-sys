<template>
  <view class="page-container">
    <!-- Scan button -->
    <view class="scan-actions">
      <button
        class="btn-primary scan-btn"
        :disabled="!adapterReady"
        @tap="toggleScan"
      >
        <text class="scan-btn-icon">{{ scanning ? '⏹' : '🔍' }}</text>
        <text>{{ scanning ? '停止扫描' : '开始扫描' }}</text>
      </button>
      <!-- Connected device quick info -->
      <view v-if="deviceStore.isConnected()" class="conn-tip">
        <view class="conn-dot"></view>
        <text class="conn-text">已连接 {{ deviceStore.state.connectedDevice?.name }}</text>
        <text class="conn-status">{{ deviceStore.deviceStatusText() }}</text>
      </view>
    </view>

    <!-- Scanning indicator -->
    <view v-if="scanning" class="scanning-hint">
      <view class="scanning-dot"></view>
      <text class="scanning-text">正在搜索设备...</text>
    </view>

    <!-- Device list -->
    <view v-if="deviceList.length > 0" class="device-list">
      <DeviceCard
        v-for="device in deviceList"
        :key="device.deviceId"
        :device="device"
        :is-connected="deviceStore.state.connectedDevice?.deviceId === device.deviceId"
        :is-connecting="connectingId === device.deviceId"
        @connect="handleConnect"
        @disconnect="handleDisconnect"
      />
    </view>

    <!-- Empty state -->
    <view v-else-if="!scanning" class="empty-state">
      <text class="empty-icon">{{ adapterReady ? '📡' : '⚠️' }}</text>
      <text class="empty-text">{{ adapterReady ? '未发现设备' : '蓝牙未就绪' }}</text>
      <text class="empty-subtext">
        {{ adapterReady ? '点击"开始扫描"搜索附近的打印机' : '请检查手机蓝牙是否已开启' }}
      </text>
    </view>
  </view>
</template>

<script>
import { computed } from 'vue'
import { useDeviceStore } from '@/store/device'
import { useBluetooth } from '@/composables/useBluetooth'
import { useDeviceDiscovery } from '@/composables/useDeviceDiscovery'
import { useDeviceConnection } from '@/composables/useDeviceConnection'
import DeviceCard from '@/components/DeviceCard.vue'

export default {
  components: { DeviceCard },
  setup() {
    const deviceStore = useDeviceStore()
    const { adapterReady, initBluetooth } = useBluetooth()
    const { scanning, startScan, stopScan } = useDeviceDiscovery()
    const { connectingId, connectToDevice, disconnectDevice } = useDeviceConnection()

    const deviceList = computed(() => deviceStore.sortedDevices())

    async function toggleScan() {
      if (scanning.value) {
        await stopScan()
      } else {
        await startScan()
      }
    }

    async function handleConnect(deviceId) {
      await connectToDevice(deviceId)
    }

    async function handleDisconnect() {
      await disconnectDevice()
    }

    initBluetooth()

    return {
      deviceStore, adapterReady, scanning, connectingId, deviceList,
      toggleScan, handleConnect, handleDisconnect
    }
  }
}
</script>

<style lang="scss" scoped>
.scan-actions {
  margin-bottom: $app-space-md;
}

.scan-btn {
  width: 100%;
  height: 96rpx;
  font-size: $app-font-lg;
}

.scan-btn-icon {
  margin-right: $app-space-sm;
  font-size: $app-font-xl;
}

.conn-tip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin-top: $app-space-sm;
  padding: 12rpx 16rpx;
  background: rgba($app-success, 0.06);
  border-radius: $app-radius-sm;
}

.conn-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  background: $app-success;
  margin-right: 8rpx;
  flex-shrink: 0;
}

.conn-text {
  font-size: $app-font-sm;
  color: $app-success;
  font-weight: 500;
  margin-right: 12rpx;
}

.conn-status {
  font-size: $app-font-xs;
  color: $app-text-secondary;
}

.scanning-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: $app-space-lg;
  margin-bottom: $app-space-md;
}

.scanning-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: $app-primary;
  margin-right: $app-space-sm;
  animation: pulse 1.2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 0.3; transform: scale(0.8); }
  50% { opacity: 1; transform: scale(1.2); }
}

.scanning-text {
  font-size: $app-font-base;
  color: $app-text-secondary;
}

.device-list {
  margin-top: $app-space-sm;
}

.empty-subtext {
  font-size: $app-font-sm;
  color: $app-text-muted;
  margin-top: $app-space-sm;
}
</style>
