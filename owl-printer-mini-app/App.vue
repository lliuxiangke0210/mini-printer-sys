<script>
export default {
  onLaunch: function() {
    console.log('[App] Launch')
  },
  onShow: function() {
    console.log('[App] Show')
  },
  onHide: function() {
    console.log('[App] Hide')
  }
}
</script>

<style lang="scss">
@import '@/uni.scss';

page {
  font-family: $app-font-family;
  font-size: $app-font-base;
  color: $app-text;
  background-color: $app-bg;
  -webkit-font-smoothing: antialiased;
}

/* Reset */
view, text, image, button, input, textarea, scroll-view, swiper {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

button {
  border: none;
  outline: none;
  background: transparent;
  padding: 0;
  margin: 0;
  line-height: inherit;
  font-size: inherit;
}

button::after {
  border: none;
}

/* Utility classes */
.flex-center {
  display: flex;
  align-items: center;
  justify-content: center;
}

.flex-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.text-ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Page layout */
.page-container {
  min-height: 100vh;
  padding: $app-space-md;
  padding-bottom: calc($app-space-xl + env(safe-area-inset-bottom));
}

/* Card */
.card {
  background: $app-bg-card;
  border-radius: $app-radius-md;
  padding: $app-space-md;
  margin-bottom: $app-space-md;
  box-shadow: $app-shadow-sm;
}

/* Primary button */
.btn-primary {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 88rpx;
  background: linear-gradient(135deg, $app-primary, $app-primary-light);
  color: $app-text-inverse;
  font-size: $app-font-md;
  font-weight: 600;
  border-radius: $app-radius-md;
  padding: 0 $app-space-lg;
  transition: all 0.2s;

  &:active {
    opacity: 0.85;
    transform: scale(0.98);
  }

  &[disabled] {
    opacity: 0.4;
    transform: none;
  }
}

/* Secondary button */
.btn-secondary {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 80rpx;
  background: $app-bg-card;
  color: $app-primary;
  font-size: $app-font-base;
  font-weight: 500;
  border-radius: $app-radius-md;
  border: 2rpx solid $app-primary;
  padding: 0 $app-space-lg;

  &:active {
    background: $app-bg;
  }
}

/* Danger button */
.btn-danger {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 80rpx;
  background: $app-danger;
  color: $app-text-inverse;
  font-size: $app-font-base;
  font-weight: 500;
  border-radius: $app-radius-md;
  padding: 0 $app-space-lg;

  &:active {
    opacity: 0.85;
  }
}

/* Form row */
.form-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $app-space-sm 0;

  .form-label {
    font-size: $app-font-base;
    color: $app-text;
    flex-shrink: 0;
    margin-right: $app-space-md;
  }

  .form-value {
    font-size: $app-font-base;
    color: $app-text-secondary;
    text-align: right;
  }
}

/* Empty state */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: $app-space-xxl $app-space-lg;

  .empty-icon {
    font-size: 96rpx;
    margin-bottom: $app-space-md;
    opacity: 0.3;
  }

  .empty-text {
    font-size: $app-font-base;
    color: $app-text-muted;
    text-align: center;
  }
}
</style>
