<template>
  <view v-if="isConnected" class="card connection-bar">
    <view class="conn-indicator connected"></view>
    <view class="conn-info">
      <text class="conn-device">{{ deviceName }}</text>
      <text class="conn-stats">{{ statusText }}</text>
    </view>
    <StatusBadge :state="connectionState" />
  </view>
  <view v-else class="card connection-bar disconnected">
    <view class="conn-indicator"></view>
    <view class="conn-info">
      <text class="conn-device">未连接设备</text>
      <text class="conn-stats">请在设备页面选择打印机</text>
    </view>
    <StatusBadge :state="connectionState" />
  </view>
</template>

<script>
import { computed } from 'vue'
import { useDeviceStore } from '@/store/device'
import StatusBadge from './StatusBadge.vue'

export default {
  components: { StatusBadge },
  setup() {
    const deviceStore = useDeviceStore()

    const isConnected = computed(() => deviceStore.isConnected())

    const connectionState = computed(() => deviceStore.state.connectionState)

    const deviceName = computed(() => {
      return deviceStore.state.connectedDevice?.name || 'OWL-Printer-MINI'
    })

    const statusText = computed(() => {
      return deviceStore.deviceStatusText()
    })

    return {
      isConnected,
      connectionState,
      deviceName,
      statusText
    }
  }
}
</script>

<style lang="scss" scoped>
.connection-bar {
  display: flex;
  align-items: center;
  padding: 16rpx 24rpx;
  margin-bottom: $app-space-md;

  &.disconnected {
    opacity: 0.7;
  }
}

.conn-indicator {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: $app-status-disconnected;
  margin-right: 16rpx;
  flex-shrink: 0;

  &.connected {
    background: $app-status-connected;
    box-shadow: 0 0 8rpx rgba($app-status-connected, 0.4);
  }
}

.conn-info {
  flex: 1;
  min-width: 0;
  margin-right: 16rpx;
}

.conn-device {
  font-size: $app-font-base;
  font-weight: 600;
  color: $app-text;
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conn-stats {
  font-size: $app-font-xs;
  color: $app-text-secondary;
  margin-top: 4rpx;
  display: block;
}
</style>
