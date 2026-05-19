<template>
  <view
    class="device-card"
    :class="{
      connected: isConnected,
      connecting: isConnecting
    }"
    @tap="handleTap"
  >
    <!-- Left status bar -->
    <view class="card-status-bar"></view>

    <!-- Signal strength indicator -->
    <view class="signal-bars">
      <view
        v-for="i in 4"
        :key="i"
        class="signal-bar"
        :class="{ active: i <= signalLevel }"
        :style="{ height: (i * 7 + 4) + 'rpx' }"
      ></view>
    </view>

    <!-- Device info -->
    <view class="device-info">
      <text class="device-name">{{ device.name || '未知设备' }}</text>
      <view class="device-subtitle">
        <text class="device-id">{{ shortenedId }}</text>
        <text class="device-rssi">{{ device.RSSI || '--' }} dBm</text>
      </view>
    </view>

    <!-- State badge / button -->
    <view class="device-action">
      <!-- Connected state -->
      <view v-if="isConnected" class="state-badge connected-badge">
        <view class="badge-dot"></view>
        <text>已连接</text>
      </view>

      <!-- Connecting state -->
      <view v-else-if="isConnecting" class="state-badge connecting-badge">
        <view class="badge-spinner"></view>
        <text>连接中</text>
      </view>

      <!-- Disconnected: show connect hint -->
      <view v-else class="connect-hint">
        <text>点击连接</text>
      </view>
    </view>
  </view>
</template>

<script>
import { computed } from 'vue'

export default {
  props: {
    device: { type: Object, required: true },
    isConnected: { type: Boolean, default: false },
    isConnecting: { type: Boolean, default: false }
  },
  emits: ['connect', 'disconnect'],
  setup(props, { emit }) {
    const signalLevel = computed(() => {
      const rssi = props.device.RSSI
      if (rssi === undefined || rssi === null) return 0
      if (rssi >= -50) return 4
      if (rssi >= -65) return 3
      if (rssi >= -80) return 2
      return 1
    })

    const shortenedId = computed(() => {
      const id = props.device.deviceId || ''
      if (id.length > 24) return id.substring(0, 12) + '...' + id.substring(id.length - 6)
      return id
    })

    function handleTap() {
      if (props.isConnected) {
        emit('disconnect', props.device.deviceId)
      } else if (!props.isConnecting) {
        emit('connect', props.device.deviceId)
      }
    }

    return { signalLevel, shortenedId, handleTap }
  }
}
</script>

<style lang="scss" scoped>
.device-card {
  position: relative;
  display: flex;
  align-items: center;
  padding: 24rpx 24rpx 24rpx 0;
  margin-bottom: 12rpx;
  background: $app-bg-card;
  border-radius: $app-radius-md;
  box-shadow: $app-shadow-sm;
  overflow: hidden;
  transition: all 0.25s;

  &:active { background: darken($app-bg-card, 2%); }

  &.connecting {
    .card-status-bar { background: $app-accent; width: 8rpx; }
  }

  &.connected {
    .card-status-bar { background: $app-success; width: 8rpx; }
  }
}

/* Left border indicator */
.card-status-bar {
  width: 4rpx;
  height: 60rpx;
  border-radius: 0 4rpx 4rpx 0;
  background: $app-border-light;
  margin-right: 16rpx;
  flex-shrink: 0;
  transition: all 0.3s;
}

/* Signal bars */
.signal-bars {
  display: flex;
  align-items: flex-end;
  gap: 3rpx;
  margin-right: 20rpx;
  flex-shrink: 0;
  width: 28rpx;
}

.signal-bar {
  flex: 1;
  width: 100%;
  border-radius: 2rpx;
  background: $app-border;
  transition: background 0.3s;

  &.active {
    background: $app-primary;
    .connected & { background: $app-success; }
    .connecting & { background: $app-accent; }
  }
}

/* Device info */
.device-info {
  flex: 1;
  min-width: 0;
}

.device-name {
  font-size: $app-font-base;
  font-weight: 600;
  color: $app-text;
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.device-subtitle {
  display: flex;
  align-items: center;
  margin-top: 4rpx;
  gap: 12rpx;
}

.device-id {
  font-size: $app-font-xs;
  color: $app-text-muted;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.device-rssi {
  font-size: $app-font-xs;
  color: $app-text-secondary;
  flex-shrink: 0;
}

/* Action area */
.device-action {
  flex-shrink: 0;
  margin-left: 16rpx;
}

/* State badges */
.state-badge {
  display: flex;
  align-items: center;
  padding: 8rpx 18rpx;
  border-radius: 32rpx;
  font-size: $app-font-xs;
  font-weight: 600;

  &.connected-badge {
    background: rgba($app-success, 0.1);
    color: $app-success;
  }

  &.connecting-badge {
    background: rgba($app-accent, 0.1);
    color: $app-accent;
  }
}

.badge-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  margin-right: 8rpx;

  .connected-badge & {
    background: $app-success;
    box-shadow: 0 0 6rpx rgba($app-success, 0.5);
  }
}

.badge-spinner {
  width: 14rpx;
  height: 14rpx;
  border: 3rpx solid rgba($app-accent, 0.3);
  border-top-color: $app-accent;
  border-radius: 50%;
  margin-right: 8rpx;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.connect-hint {
  font-size: $app-font-xs;
  color: $app-text-muted;
  padding: 8rpx 0;
}
</style>
