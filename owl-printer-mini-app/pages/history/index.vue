<template>
  <view class="page-container">
    <!-- Header -->
    <view class="history-header" v-if="history.length > 0">
      <text class="history-count">{{ history.length }} 条记录</text>
      <button class="clear-btn" @tap="handleClearAll">清空全部</button>
    </view>

    <!-- History list -->
    <view v-if="history.length > 0" class="history-list">
      <view
        v-for="item in history"
        :key="item.id"
        class="card history-item"
        @tap="toggleDetail(item.id)"
      >
        <!-- Main row: thumbnail + info -->
        <view class="history-main">
          <!-- Thumbnail -->
          <view class="thumbnail-wrap">
            <image
              v-if="item.imagePath"
              class="thumbnail"
              :src="item.imagePath"
              mode="aspectFill"
            />
            <view v-else class="thumbnail-placeholder">
              <text>🖼️</text>
            </view>
          </view>

          <!-- Info -->
          <view class="history-info">
            <view class="info-top">
              <text class="history-time">{{ formatTime(item.timestamp) }}</text>
              <view class="history-status" :class="item.status">
                {{ item.status === 'success' ? '✓ 成功' : '✗ 失败' }}
              </view>
            </view>
            <view class="info-meta">
              <text class="meta-tag">暗度 {{ item.darkness > 0 ? '+' : '' }}{{ item.darkness || 0 }}</text>
              <text class="meta-tag">对比 {{ item.contrast > 0 ? '+' : '' }}{{ item.contrast || 0 }}</text>
            </view>
          </view>

          <!-- Expand indicator -->
          <view class="expand-arrow" :class="{ expanded: detailId === item.id }">›</view>
        </view>

        <!-- Detail panel (expandable) -->
        <view v-if="detailId === item.id" class="history-detail">
          <!-- Full size preview -->
          <view class="detail-preview" @tap.stop="previewImage(item.imagePath)">
            <image
              v-if="item.imagePath"
              class="detail-image"
              :src="item.imagePath"
              mode="widthFix"
            />
          </view>

          <!-- Detail info grid -->
          <view class="detail-grid">
            <view class="detail-row">
              <text class="detail-label">打印时间</text>
              <text class="detail-value">{{ formatFullTime(item.timestamp) }}</text>
            </view>
            <view class="detail-row">
              <text class="detail-label">打印状态</text>
              <text class="detail-value" :class="item.status">
                {{ item.status === 'success' ? '打印成功' : '打印失败' }}
              </text>
            </view>
            <view class="detail-row">
              <text class="detail-label">打印深度</text>
              <text class="detail-value">{{ item.darkness > 0 ? '+' : '' }}{{ item.darkness || 0 }}</text>
            </view>
            <view class="detail-row">
              <text class="detail-label">对比度</text>
              <text class="detail-value">{{ item.contrast > 0 ? '+' : '' }}{{ item.contrast || 0 }}</text>
            </view>
            <view class="detail-row" v-if="item.error">
              <text class="detail-label">错误信息</text>
              <text class="detail-value error-text">{{ item.error }}</text>
            </view>
          </view>

          <!-- Detail actions -->
          <view class="detail-actions">
            <button class="btn-primary detail-btn" @tap.stop="handleReprint(item)">
              重新打印
            </button>
            <button class="detail-delete-btn" @tap.stop="handleDelete(item.id)">
              删除记录
            </button>
          </view>
        </view>
      </view>
    </view>

    <!-- Empty state -->
    <view v-else class="empty-state">
      <text class="empty-icon">📋</text>
      <text class="empty-title">暂无打印记录</text>
      <text class="empty-desc">完成打印后，打印内容和参数会自动保存在这里</text>
    </view>
  </view>
</template>

<script>
import { ref, computed } from 'vue'
import { usePrintStore } from '@/store/print'

export default {
  setup() {
    const printStore = usePrintStore()
    const detailId = ref(null)

    printStore.loadHistory()

    const history = computed(() => printStore.state.printHistory)

    function toggleDetail(id) {
      detailId.value = detailId.value === id ? null : id
    }

    function formatTime(ts) {
      const d = new Date(ts)
      const now = new Date()
      const pad = n => String(n).padStart(2, '0')

      // Today: show time only
      if (d.toDateString() === now.toDateString()) {
        return `今天 ${pad(d.getHours())}:${pad(d.getMinutes())}`
      }

      // Yesterday
      const yesterday = new Date(now)
      yesterday.setDate(yesterday.getDate() - 1)
      if (d.toDateString() === yesterday.toDateString()) {
        return `昨天 ${pad(d.getHours())}:${pad(d.getMinutes())}`
      }

      // This year: month-day time
      if (d.getFullYear() === now.getFullYear()) {
        return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
      }

      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    }

    function formatFullTime(ts) {
      const d = new Date(ts)
      const pad = n => String(n).padStart(2, '0')
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
    }

    function previewImage(path) {
      if (!path) return
      uni.previewImage({
        urls: [path],
        current: path
      })
    }

    function handleDelete(id) {
      uni.showModal({
        title: '确认删除',
        content: '确定要删除这条打印记录和图片吗？',
        success: (res) => {
          if (res.confirm) {
            printStore.removeHistory(id)
            if (detailId.value === id) detailId.value = null
          }
        }
      })
    }

    function handleClearAll() {
      uni.showModal({
        title: '确认清空',
        content: '确定要清空所有打印记录和图片吗？此操作不可恢复。',
        success: (res) => {
          if (res.confirm) {
            printStore.clearHistory()
            detailId.value = null
          }
        }
      })
    }

    function handleReprint(item) {
      if (item.darkness !== undefined) printStore.setDarkness(item.darkness)
      if (item.contrast !== undefined) printStore.setContrast(item.contrast)
      // If we have a persistent image path, pre-load it
      if (item.imagePath) {
        printStore.setSelectedImage(item.imagePath)
      }
      uni.switchTab({ url: '/pages/print/index' })
    }

    return {
      history,
      detailId,
      toggleDetail,
      formatTime,
      formatFullTime,
      previewImage,
      handleDelete,
      handleClearAll,
      handleReprint
    }
  }
}
</script>

<style lang="scss" scoped>
.history-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: $app-space-md;
}

.history-count {
  font-size: $app-font-sm;
  color: $app-text-secondary;
}

.clear-btn {
  font-size: $app-font-sm;
  color: $app-danger;
  padding: $app-space-xs $app-space-sm;
}

.history-list {
  margin-top: $app-space-sm;
}

/* ---- Card ---- */
.history-item {
  padding: 0;
  margin-bottom: $app-space-md;
  overflow: hidden;
  transition: all 0.2s;
}

.history-main {
  display: flex;
  align-items: center;
  padding: $app-space-md;
}

/* ---- Thumbnail ---- */
.thumbnail-wrap {
  width: 100rpx;
  height: 100rpx;
  border-radius: $app-radius-sm;
  overflow: hidden;
  background: $app-bg;
  flex-shrink: 0;
  margin-right: $app-space-md;
}

.thumbnail {
  width: 100%;
  height: 100%;
}

.thumbnail-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  background: $app-bg;
}

/* ---- Info ---- */
.history-info {
  flex: 1;
  min-width: 0;
}

.info-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6rpx;
}

.history-time {
  font-size: $app-font-base;
  font-weight: 600;
  color: $app-text;
}

.history-status {
  font-size: $app-font-xs;
  font-weight: 600;
  padding: 2rpx 12rpx;
  border-radius: $app-radius-sm;
  flex-shrink: 0;
  margin-left: $app-space-sm;

  &.success {
    background: rgba($app-success, 0.1);
    color: $app-success;
  }

  &.failed {
    background: rgba($app-danger, 0.1);
    color: $app-danger;
  }
}

.info-meta {
  display: flex;
  gap: $app-space-sm;
  margin-top: 4rpx;
}

.meta-tag {
  font-size: $app-font-xs;
  color: $app-text-muted;
  background: $app-bg;
  padding: 2rpx 10rpx;
  border-radius: 4rpx;
}

.expand-arrow {
  font-size: 36rpx;
  color: $app-text-muted;
  margin-left: $app-space-sm;
  transition: transform 0.2s;
  flex-shrink: 0;

  &.expanded {
    transform: rotate(90deg);
  }
}

/* ---- Detail Panel ---- */
.history-detail {
  border-top: 1rpx solid $app-border-light;
  padding: $app-space-md;
  background: $app-bg;
}

.detail-preview {
  text-align: center;
  margin-bottom: $app-space-md;
}

.detail-image {
  width: 100%;
  max-height: 500rpx;
  border-radius: $app-radius-sm;
  background: #fff;
}

.detail-grid {
  margin-bottom: $app-space-md;
}

.detail-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 10rpx 0;
}

.detail-label {
  font-size: $app-font-sm;
  color: $app-text-secondary;
  flex-shrink: 0;
  margin-right: $app-space-md;
}

.detail-value {
  font-size: $app-font-sm;
  color: $app-text;
  text-align: right;
  word-break: break-all;

  &.success { color: $app-success; font-weight: 500; }
  &.failed { color: $app-danger; font-weight: 500; }
}

.error-text {
  color: $app-danger;
  font-size: $app-font-xs;
}

.detail-actions {
  display: flex;
  gap: $app-space-sm;
}

.detail-btn {
  flex: 1;
  height: 72rpx;
  font-size: $app-font-base;
  border-radius: $app-radius-sm;
}

.detail-delete-btn {
  height: 72rpx;
  padding: 0 $app-space-lg;
  font-size: $app-font-sm;
  color: $app-danger;
  background: rgba($app-danger, 0.06);
  border-radius: $app-radius-sm;
  border: 1rpx solid rgba($app-danger, 0.25);
  transition: all 0.2s;

  &:active {
    background: rgba($app-danger, 0.12);
    border-color: $app-danger;
  }
}

/* ---- Empty ---- */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 160rpx 48rpx;
}

.empty-icon {
  font-size: 96rpx;
  margin-bottom: $app-space-md;
  opacity: 0.3;
}

.empty-title {
  font-size: $app-font-lg;
  font-weight: 600;
  color: $app-text;
  margin-bottom: $app-space-sm;
}

.empty-desc {
  font-size: $app-font-sm;
  color: $app-text-muted;
  text-align: center;
  line-height: 1.5;
}
</style>
