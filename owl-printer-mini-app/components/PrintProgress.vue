<template>
  <view class="print-progress">
    <!-- Progress header -->
    <view class="progress-header">
      <text class="progress-title">打印进度</text>
      <text class="progress-percent">{{ progress }}%</text>
    </view>

    <!-- Progress bar -->
    <view class="progress-bar-wrapper">
      <view
        class="progress-bar-fill"
        :class="progressClass"
        :style="{ width: progress + '%' }"
      ></view>
    </view>

    <!-- Status text -->
    <view class="progress-status">
      <template v-if="state === 'printing'">
        <view class="status-animation">
          <view class="dot"></view>
          <view class="dot"></view>
          <view class="dot"></view>
        </view>
        <text class="status-text printing">正在发送打印数据...</text>
      </template>
      <template v-else-if="state === 'done'">
        <text class="status-icon">✓</text>
        <text class="status-text done">数据发送完成，打印机工作中</text>
      </template>
      <template v-else-if="state === 'error'">
        <text class="status-icon">✗</text>
        <text class="status-text error">{{ error || '打印失败' }}</text>
      </template>
      <template v-else-if="state === 'aborted'">
        <text class="status-icon">⏹</text>
        <text class="status-text aborted">打印已取消</text>
      </template>
    </view>

    <!-- Time estimate (during printing) -->
    <view v-if="state === 'printing'" class="time-estimate">
      <text>预计剩余时间: {{ estimatedRemaining }}</text>
    </view>
  </view>
</template>

<script>
import { computed } from 'vue'

export default {
  props: {
    progress: {
      type: Number,
      default: 0
    },
    state: {
      type: String,
      default: 'idle'
    },
    error: {
      type: String,
      default: null
    }
  },
  setup(props) {
    const progressClass = computed(() => {
      if (props.state === 'done') return 'done'
      if (props.state === 'error') return 'error'
      if (props.state === 'aborted') return 'aborted'
      return ''
    })

    const estimatedRemaining = computed(() => {
      if (props.progress <= 0) return '计算中...'

      // Rough estimate: ~30ms per line, 384 total lines
      const remainingLines = 384 - (384 * props.progress / 100)
      const remainingMs = remainingLines * 30

      if (remainingMs < 1000) return '小于1秒'
      if (remainingMs < 60000) return `${Math.ceil(remainingMs / 1000)}秒`
      return `${Math.ceil(remainingMs / 60000)}分钟`
    })

    return {
      progressClass,
      estimatedRemaining
    }
  }
}
</script>

<style lang="scss" scoped>
.print-progress {
  position: relative;
}

.progress-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: $app-space-sm;
}

.progress-title {
  font-size: $app-font-base;
  font-weight: 600;
  color: $app-text;
}

.progress-percent {
  font-size: $app-font-lg;
  font-weight: 700;
  color: $app-primary;
  font-variant-numeric: tabular-nums;
}

.progress-bar-wrapper {
  height: 12rpx;
  background: $app-bg;
  border-radius: 6rpx;
  overflow: hidden;
  margin-bottom: $app-space-md;
}

.progress-bar-fill {
  height: 100%;
  border-radius: 6rpx;
  background: linear-gradient(90deg, $app-primary, $app-primary-light);
  transition: width 0.15s ease;

  &.done {
    background: linear-gradient(90deg, $app-success, lighten($app-success, 10%));
  }

  &.error {
    background: linear-gradient(90deg, $app-danger, lighten($app-danger, 10%));
  }

  &.aborted {
    background: $app-text-muted;
  }
}

.progress-status {
  display: flex;
  align-items: center;
  margin-bottom: $app-space-xs;
}

.status-animation {
  display: flex;
  align-items: center;
  margin-right: $app-space-sm;

  .dot {
    width: 8rpx;
    height: 8rpx;
    border-radius: 50%;
    background: $app-primary;
    margin: 0 3rpx;
    animation: bounce 1.2s ease-in-out infinite;

    &:nth-child(1) { animation-delay: 0s; }
    &:nth-child(2) { animation-delay: 0.2s; }
    &:nth-child(3) { animation-delay: 0.4s; }
  }
}

@keyframes bounce {
  0%, 80%, 100% { transform: translateY(0); opacity: 0.3; }
  40% { transform: translateY(-6rpx); opacity: 1; }
}

.status-icon {
  margin-right: $app-space-sm;
  font-size: $app-font-md;
}

.status-text {
  font-size: $app-font-sm;

  &.printing { color: $app-primary; }
  &.done { color: $app-success; }
  &.error { color: $app-danger; }
  &.aborted { color: $app-text-muted; }
}

.time-estimate {
  text-align: center;
  font-size: $app-font-xs;
  color: $app-text-muted;
  margin-top: $app-space-xs;
}
</style>
