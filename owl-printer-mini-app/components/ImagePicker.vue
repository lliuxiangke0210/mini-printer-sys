<template>
  <view class="image-picker">
    <!-- Selected image thumbnail -->
    <view v-if="imagePath" class="selected-image" @tap="handlePreview">
      <image
        class="thumbnail"
        :src="imagePath"
        mode="aspectFill"
      />
      <view class="image-overlay">
        <text class="overlay-text">点击更换图片</text>
        <button class="clear-btn" @tap.stop="handleClear">✕</button>
      </view>
    </view>

    <!-- Empty picker -->
    <view v-else class="picker-placeholder" @tap="handlePick">
      <text class="placeholder-icon">📷</text>
      <text class="placeholder-text">点击选择图片</text>
      <text class="placeholder-hint">支持相册中的任意图片</text>
    </view>
  </view>
</template>

<script>
export default {
  props: {
    imagePath: {
      type: String,
      default: null
    },
    disabled: {
      type: Boolean,
      default: false
    }
  },
  emits: ['select', 'clear', 'preview'],
  setup(props, { emit }) {
    function handlePick() {
      if (props.disabled) return

      uni.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album'],
        sizeType: ['original'],
        success: (res) => {
          const path = res.tempFiles[0].tempFilePath
          emit('select', path)
        },
        fail: (err) => {
          if (err.errMsg && err.errMsg.includes('cancel')) return
          uni.showToast({
            title: '选择图片失败',
            icon: 'none',
            duration: 2000
          })
        }
      })
    }

    function handleClear() {
      uni.showModal({
        title: '清除图片',
        content: '确定要清除已选择的图片吗？',
        success: (res) => {
          if (res.confirm) emit('clear')
        }
      })
    }

    function handlePreview() {
      uni.previewImage({
        urls: [props.imagePath],
        current: props.imagePath
      })
    }

    return {
      handlePick,
      handleClear,
      handlePreview
    }
  }
}
</script>

<style lang="scss" scoped>
.image-picker {
  width: 100%;
}

.selected-image {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  border-radius: $app-radius-md;
  overflow: hidden;
  background: $app-bg;

  .thumbnail {
    width: 100%;
    height: 100%;
  }

  .image-overlay {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: $app-space-sm $app-space-md;
    background: linear-gradient(transparent, rgba(0, 0, 0, 0.5));
  }

  .overlay-text {
    font-size: $app-font-sm;
    color: #fff;
  }

  .clear-btn {
    width: 48rpx;
    height: 48rpx;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.3);
    color: #fff;
    font-size: $app-font-base;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}

.picker-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80rpx 48rpx;
  border: 3rpx dashed $app-border;
  border-radius: $app-radius-md;
  background: $app-bg;
  transition: all 0.2s;

  &:active {
    background: darken($app-bg, 3%);
    border-color: $app-primary-light;
  }
}

.placeholder-icon {
  font-size: 72rpx;
  margin-bottom: $app-space-sm;
  opacity: 0.6;
}

.placeholder-text {
  font-size: $app-font-base;
  font-weight: 500;
  color: $app-text;
  margin-bottom: $app-space-xs;
}

.placeholder-hint {
  font-size: $app-font-xs;
  color: $app-text-muted;
}
</style>
