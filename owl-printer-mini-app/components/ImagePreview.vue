<template>
  <view class="image-preview">
    <!-- Toggle: Original / Dithered -->
    <view class="preview-toggle">
      <view
        class="toggle-option"
        :class="{ active: mode === 'original' }"
        @tap="mode = 'original'"
      >
        <text>原图</text>
      </view>
      <view
        class="toggle-option"
        :class="{ active: mode === 'dithered' }"
        @tap="mode = 'dithered'"
      >
        <text>打印效果</text>
      </view>
    </view>

    <!-- Preview area -->
    <view class="preview-area">
      <view class="preview-wrapper">
        <image
          class="preview-image"
          :class="{ dithered: mode === 'dithered' }"
          :src="imagePath"
          mode="aspectFit"
          :style="ditheredStyle"
        />
        <!-- Dithered mode overlay -->
        <view v-if="mode === 'dithered'" class="dithered-overlay">
          <view class="overlay-grid"></view>
          <view class="overlay-label">
            <text v-if="hasData">打印模拟 · 深{{ darkness > 0 ? '+' : '' }}{{ darkness }} 对{{ contrast > 0 ? '+' : '' }}{{ contrast }}</text>
            <text v-else>处理中，请稍候...</text>
          </view>
        </view>
      </view>
    </view>

    <!-- Status info -->
    <view v-if="mode === 'dithered' && hasData" class="preview-info">
      <text class="info-text">{{ dataSize }} bytes 打印数据就绪</text>
    </view>
  </view>
</template>

<script>
import { ref, computed } from 'vue'

export default {
  props: {
    imagePath: { type: String, default: '' },
    processedData: { default: null },
    darkness: { type: Number, default: 0 },
    contrast: { type: Number, default: 0 }
  },
  setup(props) {
    const mode = ref('original')

    const hasData = computed(() => {
      return props.processedData && props.processedData.length > 0
    })

    const dataSize = computed(() => {
      return hasData.value ? props.processedData.length : 0
    })

    // Dynamic CSS filter based on darkness/contrast sliders
    // darkness: -100→0→100  maps to  brightness: 0.5→1.0→1.5
    // contrast: -100→0→100  maps to  contrast: 0.8→1.8→3.0
    const ditheredStyle = computed(() => {
      const brightness = 1.0 + (props.darkness / 100) * 0.5
      const c = 1.8 + (props.contrast / 100) * 1.2
      return `filter: grayscale(1) contrast(${c.toFixed(2)}) brightness(${brightness.toFixed(2)})`
    })

    return { mode, hasData, dataSize, ditheredStyle }
  }
}
</script>

<style lang="scss" scoped>
.image-preview { position: relative; }

.preview-toggle {
  display: flex;
  background: $app-bg;
  border-radius: $app-radius-sm;
  padding: 4rpx;
  margin-bottom: $app-space-md;
}

.toggle-option {
  flex: 1;
  text-align: center;
  padding: 12rpx 0;
  font-size: $app-font-sm;
  color: $app-text-secondary;
  border-radius: $app-radius-sm - 2rpx;
  transition: all 0.2s;

  &.active {
    background: $app-bg-card;
    color: $app-primary;
    font-weight: 600;
    box-shadow: $app-shadow-sm;
  }
}

.preview-area {
  display: flex;
  justify-content: center;
}

.preview-wrapper {
  position: relative;
  width: 400rpx;
  height: 400rpx;
  border-radius: $app-radius-sm;
  overflow: hidden;
  background: $app-bg;
}

.preview-image {
  width: 100%;
  height: 100%;
}

.dithered-overlay {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  pointer-events: none;

  .overlay-grid {
    position: absolute;
    top: 0; left: 0; right: 0; bottom: 0;
    background-image:
      repeating-linear-gradient(0deg, transparent, transparent 2rpx, rgba(0,0,0,0.03) 2rpx, rgba(0,0,0,0.03) 3rpx),
      repeating-linear-gradient(90deg, transparent, transparent 2rpx, rgba(0,0,0,0.03) 2rpx, rgba(0,0,0,0.03) 3rpx);
  }

  .overlay-label {
    position: absolute;
    bottom: 0; left: 0; right: 0;
    padding: 12rpx 16rpx;
    background: linear-gradient(transparent, rgba(0,0,0,0.5));
    text-align: center;

    text { font-size: $app-font-xs; color: #fff; }
  }
}

.preview-info {
  margin-top: $app-space-sm;
  text-align: center;
}

.info-text {
  font-size: $app-font-xs;
  color: $app-text-muted;
}
</style>
