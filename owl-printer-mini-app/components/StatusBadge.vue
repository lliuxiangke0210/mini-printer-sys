<template>
  <view class="status-badge" :class="stateClass">
    <view class="status-dot"></view>
    <text class="status-label">{{ label }}</text>
  </view>
</template>

<script>
import { computed } from 'vue'
import { CONNECTION_STATE } from '@/utils/constants'

export default {
  props: {
    state: {
      type: String,
      default: CONNECTION_STATE.IDLE
    }
  },
  setup(props) {
    const stateClass = computed(() => {
      switch (props.state) {
        case CONNECTION_STATE.CONNECTED: return 'connected'
        case CONNECTION_STATE.CONNECTING:
        case CONNECTION_STATE.DISCOVERING: return 'connecting'
        case CONNECTION_STATE.SCANNING: return 'scanning'
        case CONNECTION_STATE.ERROR: return 'error'
        default: return 'idle'
      }
    })

    const label = computed(() => {
      switch (props.state) {
        case CONNECTION_STATE.CONNECTED: return '已连接'
        case CONNECTION_STATE.CONNECTING: return '连接中...'
        case CONNECTION_STATE.DISCOVERING: return '发现服务...'
        case CONNECTION_STATE.SCANNING: return '扫描中...'
        case CONNECTION_STATE.DISCONNECTING: return '断开中...'
        case CONNECTION_STATE.ERROR: return '连接失败'
        default: return '未连接'
      }
    })

    return { stateClass, label }
  }
}
</script>

<style lang="scss" scoped>
.status-badge {
  display: inline-flex;
  align-items: center;
  padding: 6rpx 16rpx;
  border-radius: 32rpx;
  font-size: $app-font-xs;
  font-weight: 500;

  &.connected {
    background: rgba($app-status-connected, 0.1);
    color: darken($app-status-connected, 10%);
  }

  &.connecting, &.scanning {
    background: rgba($app-status-connecting, 0.1);
    color: darken($app-status-connecting, 10%);
  }

  &.error {
    background: rgba($app-status-error, 0.1);
    color: $app-status-error;
  }

  &.idle {
    background: rgba($app-status-disconnected, 0.1);
    color: $app-status-disconnected;
  }
}

.status-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  margin-right: 8rpx;

  .connected & { background: $app-status-connected; }
  .connecting &, .scanning & { background: $app-status-connecting; }
  .error & { background: $app-status-error; }
  .idle & { background: $app-status-disconnected; }
}

.status-label {
  white-space: nowrap;
}
</style>
