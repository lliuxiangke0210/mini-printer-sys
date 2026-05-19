<template>
  <view class="print-controls">
    <!-- Darkness slider -->
    <view class="control-row">
      <view class="control-header">
        <text class="control-label">打印深度</text>
        <text class="control-value">{{ darkness > 0 ? '+' : '' }}{{ darkness }}</text>
      </view>
      <view class="slider-wrapper">
        <text class="slider-end">浅</text>
        <slider
          class="control-slider"
          :value="darkness"
          :min="-100"
          :max="100"
          :step="5"
          activeColor="#2c4f4e"
          backgroundColor="#dee2e6"
          block-size="22"
          @change="onDarknessChange"
        />
        <text class="slider-end">深</text>
      </view>
    </view>

    <!-- Contrast slider -->
    <view class="control-row">
      <view class="control-header">
        <text class="control-label">对比度</text>
        <text class="control-value">{{ contrast > 0 ? '+' : '' }}{{ contrast }}</text>
      </view>
      <view class="slider-wrapper">
        <text class="slider-end">低</text>
        <slider
          class="control-slider"
          :value="contrast"
          :min="-100"
          :max="100"
          :step="5"
          activeColor="#2c4f4e"
          backgroundColor="#dee2e6"
          block-size="22"
          @change="onContrastChange"
        />
        <text class="slider-end">高</text>
      </view>
    </view>

    <!-- Quick presets -->
    <view class="preset-row">
      <text class="preset-label">预设</text>
      <view class="preset-buttons">
        <button
          v-for="preset in presets"
          :key="preset.label"
          class="preset-btn"
          :class="{ active: isPresetActive(preset) }"
          @tap="applyPreset(preset)"
        >
          {{ preset.label }}
        </button>
      </view>
    </view>
  </view>
</template>

<script>
import { computed } from 'vue'

export default {
  props: {
    darkness: {
      type: Number,
      default: 0
    },
    contrast: {
      type: Number,
      default: 0
    }
  },
  emits: ['update:darkness', 'update:contrast', 'change'],
  setup(props, { emit }) {
    const presets = [
      { label: '标准', darkness: 0, contrast: 0 },
      { label: '加深', darkness: 30, contrast: 0 },
      { label: '更亮', darkness: -20, contrast: 10 },
      { label: '高对比', darkness: 0, contrast: 40 },
      { label: '柔和', darkness: -10, contrast: -15 }
    ]

    function isPresetActive(preset) {
      return props.darkness === preset.darkness && props.contrast === preset.contrast
    }

    function onDarknessChange(e) {
      emit('update:darkness', e.detail.value)
      emit('change', { darkness: e.detail.value, contrast: props.contrast })
    }

    function onContrastChange(e) {
      emit('update:contrast', e.detail.value)
      emit('change', { darkness: props.darkness, contrast: e.detail.value })
    }

    function applyPreset(preset) {
      emit('update:darkness', preset.darkness)
      emit('update:contrast', preset.contrast)
      emit('change', { darkness: preset.darkness, contrast: preset.contrast })
    }

    return {
      presets,
      isPresetActive,
      onDarknessChange,
      onContrastChange,
      applyPreset
    }
  }
}
</script>

<style lang="scss" scoped>
.print-controls {
  position: relative;
}

.control-row {
  margin-bottom: $app-space-lg;
}

.control-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: $app-space-sm;
}

.control-label {
  font-size: $app-font-sm;
  color: $app-text;
  font-weight: 500;
}

.control-value {
  font-size: $app-font-sm;
  color: $app-primary;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.slider-wrapper {
  display: flex;
  align-items: center;
  gap: $app-space-sm;
}

.slider-end {
  font-size: $app-font-xs;
  color: $app-text-muted;
  flex-shrink: 0;
}

.control-slider {
  flex: 1;
}

.preset-row {
  display: flex;
  align-items: center;
}

.preset-label {
  font-size: $app-font-sm;
  color: $app-text-secondary;
  margin-right: $app-space-sm;
  flex-shrink: 0;
}

.preset-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: $app-space-xs;
}

.preset-btn {
  font-size: $app-font-xs;
  padding: 8rpx 20rpx;
  border-radius: 32rpx;
  background: $app-bg;
  color: $app-text-secondary;
  border: 1rpx solid $app-border;
  transition: all 0.2s;

  &.active {
    background: $app-primary;
    color: #fff;
    border-color: $app-primary;
  }

  &:active {
    opacity: 0.8;
  }
}
</style>
