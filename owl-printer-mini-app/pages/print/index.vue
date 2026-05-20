<template>
<view class="page-container" :class="{ 'has-print-btn': deviceStore.isConnected() && editor.elements.length > 0 }">
  <!-- Connection -->
  <view v-if="!deviceStore.isConnected()" class="card conn-warn">
    <text>🔌 未连接设备 · 请先在"设备"页连接打印机</text>
  </view>
  <view v-else class="card conn-ok">
    <view class="conn-dot"></view><text>{{ deviceStore.deviceStatusText() }}</text>
  </view>

  <!-- AI Image Generation overlay (edit mode only) - canvas hidden behind it -->
  <view v-if="showAiPrompt && !previewMode" class="ai-overlay" @tap="closeAiModal">
    <view class="ai-modal card" @tap.stop>
      <view class="ai-header">
        <text class="ai-title">🤖 AI 图片生成</text>
        <text v-if="!aiGenerating" class="ai-close" @tap="closeAiModal">✕</text>
      </view>
      <view class="ai-input-row">
        <input class="ai-textarea" v-model="aiPromptText"
          placeholder="描述你想要生成的图片"
          :maxlength="500" :disabled="aiGenerating" />
      </view>
      <text class="ai-count">{{ aiPromptText.length }}/500</text>

      <view class="ai-quick">
        <text class="ai-quick-label">快速提示词：</text>
        <view class="ai-chips">
          <view v-for="qp in quickPrompts" :key="qp" class="ai-chip"
            :class="{ disabled: aiGenerating }" @tap="useQuickPrompt(qp)">{{ qp }}</view>
        </view>
      </view>

      <view class="ai-actions">
        <template v-if="!aiGenerating">
          <button class="btn-primary" :disabled="!aiPromptText.trim()" @tap="handleAiGenerate">生成图片</button>
        </template>
        <template v-else>
          <view class="ai-loading">
            <view class="ai-spinner"></view>
            <text class="ai-loading-text">AI 正在生成图片...</text>
            <text class="ai-loading-hint">通常需要 5-20 秒</text>
            <button class="btn-danger sm-btn" @tap="handleAiCancel">取消生成</button>
          </view>
        </template>
      </view>
    </view>
  </view>

  <!-- Canvas (hidden when AI modal is open — native canvas layer blocks overlays) -->
  <view v-show="!showAiPrompt" class="canvas-card">
    <canvas canvas-id="main-canvas" id="main-canvas"
      class="main-canvas" :style="{ width: '384px', height: canvasHeight + 'px' }"
      @touchstart.prevent="onTouchStart" @touchmove.prevent="onTouchMove" @touchend="onTouchEnd"
      @tap="onCanvasTap" />
    <view v-if="selectedElement" class="sel-info">
      <text>已选中: {{ elementLabel(selectedElement) }}</text>
    </view>
    <view v-if="editor.elements.length === 0" class="empty-hint">
      <text>点击下方工具栏添加图片、文字或贴纸</text>
    </view>
  </view>

  <!-- Text input bar (shown when adding text, hidden in preview) -->
  <view v-if="showTextInput && !previewMode" class="card text-input-bar">
    <input class="ti-field" v-model="textInputVal" placeholder="输入文字后点确定添加到画布" @confirm="confirmAddText" />
    <view class="ti-actions">
      <button class="btn-secondary sm-btn" @tap="confirmAddText">确定</button>
      <button class="sm-btn cancel-btn" @tap="showTextInput = false">取消</button>
    </view>
  </view>

  <!-- Toolbar: add elements (edit mode only) -->
  <view v-if="!previewMode" class="toolbar">
    <view class="tbtn" @tap="openImagePicker"><text class="tbicon">🖼️</text><text>图片</text></view>
    <view class="tbtn" @tap="showTextInput = true"><text class="tbicon">📝</text><text>文字</text></view>
    <view class="tbtn" @tap="showAiPrompt = true"><text class="tbicon">🤖</text><text>AI绘图</text></view>
    <view class="tbtn" :class="{ active: drawingMode }" @tap="toggleDrawMode"><text class="tbicon">✏️</text><text>画笔</text></view>
    <view class="tbtn" @tap="showStickers = !showStickers"><text class="tbicon">🎨</text><text>贴纸</text></view>
    <view class="tbtn" :class="{ disabled: !selectedElement }" @tap="editor.removeSelected()"><text class="tbicon">🗑️</text><text>删除</text></view>
  </view>

  <!-- Toolbar: resize selected element (edit mode only) -->
  <view v-if="selectedElement && !previewMode" class="toolbar resize-bar">
    <text class="resize-label">大小</text>
    <view class="tbtn sm" @tap="resizeSel(-10, -10)"><text>-</text></view>
    <text class="resize-size">{{ Math.round(selectedElement.w) }}×{{ Math.round(selectedElement.h) }}</text>
    <view class="tbtn sm" @tap="resizeSel(10, 10)"><text>+</text></view>
    <view v-if="selectedElement.type === 'image'" class="tbtn sm" @tap="fillCanvas"><text>填满</text></view>
  </view>

  <!-- Sticker picker (edit mode only) -->
  <view v-if="showStickers && !previewMode" class="sticker-popup card">
    <view class="sticker-tabs">
      <view v-for="cat in stickerCategories" :key="cat.name"
        class="sticker-tab" :class="{ active: stickerCat === cat.name }"
        @tap="stickerCat = cat.name">{{ cat.name }}</view>
    </view>
    <view class="sticker-grid">
      <view v-for="item in currentStickers" :key="item.id"
        class="sticker-item" @tap="addStickerItem(item)">
        <text class="sticker-emoji">{{ item.emoji || item.label }}</text>
        <text class="sticker-desc">{{ item.desc }}</text>
      </view>
    </view>
    <button class="btn-secondary" style="width:100%;height:56rpx;" @tap="showStickers = false">关闭贴纸库</button>
  </view>

  <!-- Canvas height (always visible) -->
  <view class="card canvas-height-card">
    <view class="ch-row">
      <text class="ch-label">画布高度</text>
      <text class="ch-val">{{ canvasHeight }}</text>
      <slider class="ch-slider" :value="canvasHeight" :min="200" :max="600" :step="50"
        activeColor="#2c4f4e" backgroundColor="#dee2e6" block-size="16"
        @change="onHeightChange" />
    </view>
  </view>

  <!-- Preview & settings -->
  <view class="card">
    <view class="preview-bar">
      <view class="toggle-option" :class="{ active: !previewMode }" @tap="switchToEdit">编辑模式</view>
      <view class="toggle-option" :class="{ active: previewMode }" @tap="switchToPreview">打印效果</view>
    </view>
    <view v-if="previewMode" class="settings">
      <!-- Dither threshold -->
      <view class="dither-row">
        <text class="dither-label">黑度阈值 {{ ditherThreshold }}</text>
        <slider class="dither-slider" :value="ditherThreshold" :min="100" :max="150" :step="2"
          activeColor="#2c4f4e" backgroundColor="#dee2e6" block-size="18"
          @change="onDitherChange" />
      </view>

      <!-- Darkness presets -->
      <view class="quality-row">
        <text class="quality-label">黑度预设</text>
        <view class="quality-btns">
          <view v-for="p in qualityPresets" :key="p.id"
            class="quality-btn" :class="{ active: quality === p.id }"
            @tap="setQuality(p.id)">{{ p.label }}</view>
        </view>
      </view>

      <PrintControls :darkness="printStore.state.darkness" :contrast="printStore.state.contrast"
        @update:darkness="onDarkness" @update:contrast="onContrast" />
    </view>
  </view>

  <!-- Progress overlay (shown during transmission + printing) -->
  <view v-if="printing || printStore.state.printState === 'printing'" class="progress-overlay">
    <view class="progress-card">
      <text class="prog-title">{{ progressMsg }}</text>
      <view class="prog-bar-wrap">
        <view class="prog-bar-fill" :style="{ width: progressPct + '%' }"></view>
      </view>
      <text class="prog-num">{{ progressPct }}%</text>
      <text class="prog-detail">{{ progressDetail }}</text>
      <button v-if="printStore.state.printState === 'printing'" class="btn-danger sm-btn" @tap="handleAbort">取消</button>
    </view>
  </view>

  <!-- Error -->
  <view v-if="printStore.state.printState === 'error'" class="card error-card">
    <text class="error-text">{{ printStore.state.lastError }}</text>
    <button class="btn-secondary sm-btn" @tap="printStore.resetPrintState()">重试</button>
  </view>

  <!-- Hidden render canvas (384x384) -->
  <canvas canvas-id="render-canvas" :style="{ position:'fixed',left:'-9999px',top:'-9999px',width:'384px',height:canvasHeight+'px' }" />

  <!-- Print button -->
  <view v-if="deviceStore.isConnected() && editor.elements.length > 0" class="print-action">
    <button v-if="printing" class="btn-danger pbtn" @tap="handleAbort">取消打印</button>
    <button v-else class="btn-primary pbtn" @tap="handlePrint">开始打印</button>
  </view>
</view>
</template>

<script>
import { ref, computed, watch, nextTick } from 'vue'
import { useDeviceStore } from '@/store/device'
import { usePrintStore } from '@/store/print'
import { usePrintPipeline } from '@/composables/usePrintPipeline'
import { useCanvasEditor } from '@/composables/useCanvasEditor'
import { drawSticker, stickerCategories } from '@/services/sticker-library'
import { floydSteinbergDither, jarvisDither, sharpenImage } from '@/services/dithering'
import { generateAIImage } from '@/services/ai-image'
import PrintControls from '@/components/PrintControls.vue'

const CW = 384  // Print head width (hardware fixed)

function wrapText(text, maxW, fs) {
  const lines = []
  for (const para of text.split('\n')) {
    if (!para) { lines.push(''); continue }
    let line = ''
    for (const ch of para) {
      const test = line + ch
      let tw = 0
      for (const c of test) tw += /[^\x00-\x7f]/.test(c) ? fs : fs * 0.55
      if (tw > maxW && line.length > 0) { lines.push(line); line = ch }
      else line = test
    }
    if (line) lines.push(line)
  }
  return lines.length > 0 ? lines : ['']
}

export default {
  components: { PrintControls },
  setup() {
    const deviceStore = useDeviceStore()
    const printStore = usePrintStore()
    const editor = useCanvasEditor()
    const { executePrint, abortPrint } = usePrintPipeline()

    const previewMode = ref(false)
    const showStickers = ref(false)
    const stickerCat = ref('形状')
    const showTextInput = ref(false)
    const textInputVal = ref('')
    const printing = ref(false)
    const canvasHeight = ref(384)
    const drawingMode = ref(false)
    let currentStroke = []   // Current stroke points during drawing
    let allStrokes = []      // All strokes in current drawing session

    // AI Image Generation
    const showAiPrompt = ref(false)
    const aiPromptText = ref('')
    const aiGenerating = ref(false)
    const aiDownloadTask = ref(null)
    const quickPrompts = [
      '一只可爱的卡通猫，黑白简洁线条风格',
      '简约的花卉植物图案，线条画',
      '几何图形组成的抽象图案',
      '可爱的卡通人物头像，简单涂鸦',
      '复古风格的装饰边框花纹',
    ]

    function closeAiModal() {
      if (aiGenerating.value) return
      showAiPrompt.value = false
      aiPromptText.value = ''
    }

    function useQuickPrompt(prompt) {
      if (aiGenerating.value) return
      aiPromptText.value = prompt
    }

    async function handleAiGenerate() {
      const prompt = aiPromptText.value.trim()
      if (!prompt || aiGenerating.value) return

      aiGenerating.value = true
      try {
        const result = await generateAIImage(prompt, {
          onTask: (task) => { aiDownloadTask.value = task }
        })
        // Auto-size to fill canvas
        const margin = 4
        const maxW = CW - margin * 2
        const maxH = canvasHeight.value - margin * 2
        const scale = Math.min(maxW / result.width, maxH / result.height, 1.5)
        editor.addImage(result.path, Math.round(result.width * scale), Math.round(result.height * scale))
        renderMainCanvas()
        showAiPrompt.value = false
        aiPromptText.value = ''
        uni.showToast({ title: '图片已添加到画布', icon: 'success', duration: 1500 })
      } catch (err) {
        uni.showToast({ title: err.message || '生成失败', icon: 'none', duration: 2500 })
      } finally {
        aiGenerating.value = false
        aiDownloadTask.value = null
      }
    }

    function handleAiCancel() {
      if (aiDownloadTask.value) {
        try { aiDownloadTask.value.abort() } catch (e) {}
      }
      aiGenerating.value = false
      aiDownloadTask.value = null
    }

    // Quality presets
    const quality = ref('standard')
    const ditherThreshold = ref(120)
    const sharpenStrength = ref(5)
    const qualityPresets = [
      { id: 'standard', label: '标准', threshold: 120, sharpen: 5 },
      { id: 'medium', label: '适中', threshold: 110, sharpen: 5 },
      { id: 'dark', label: '浓郁', threshold: 100, sharpen: 5 },
      { id: 'contrast', label: '强对比', threshold: 115, sharpen: 7 },
      { id: 'sharp', label: '锐利', threshold: 120, sharpen: 9 },
    ]

    function setQuality(id) {
      quality.value = id
      const preset = qualityPresets.find(p => p.id === id)
      if (preset) {
        ditherThreshold.value = preset.threshold
        sharpenStrength.value = preset.sharpen
        if (previewMode.value) scheduleRegen()
      }
    }

    function onDitherChange(e) {
      ditherThreshold.value = e.detail.value
      quality.value = 'custom'
      if (previewMode.value) scheduleRegen()
    }

    const currentStickers = computed(() => {
      const cat = stickerCategories.find(c => c.name === stickerCat.value)
      return cat ? cat.items : []
    })

    // Cache selected element to avoid racing conditions in template
    const selectedElement = computed(() => {
      try { return editor.getSelected() } catch (e) { return null }
    })

    // Progress display
    const progressPct = computed(() => {
      const p = printStore.state.printProgress
      if (p.total === 0) return 0
      return Math.min(99, Math.round(p.sent / p.total * 100))
    })
    const progressMsg = computed(() => {
      if (printStore.state.printState === 'printing') return '正在传输数据...'
      if (printStore.state.printState === 'done') return '传输完成'
      return '准备打印...'
    })
    const progressDetail = computed(() => {
      const p = printStore.state.printProgress
      return `${p.sent} / ${p.total} 行`
    })

    function elementLabel(el) {
      if (!el) return ''
      if (el.type === 'image') return '图片'
      if (el.type === 'text') return `文字: ${el.text.substring(0, 15)}`
      if (el.type === 'sketch') return '手绘'
      return '贴纸'
    }

    // ======= RENDER =======
    function renderMainCanvas() {
      nextTick(() => {
        const ctx = uni.createCanvasContext('main-canvas')
        if (!ctx) return
        ctx.setFillStyle('#ffffff')
        ctx.fillRect(0, 0, CW, canvasHeight.value)

        for (const el of editor.elements) {
          const hw = el.w / 2, hh = el.h / 2
          ctx.save()
          // Clip to element bounds
          ctx.beginPath()
          ctx.rect(el.x - hw, el.y - hh, el.w, el.h)
          ctx.clip()

          if (el.type === 'image') {
            ctx.drawImage(el.imagePath, el.x - hw, el.y - hh, el.w, el.h)
          } else if (el.type === 'text') {
            ctx.setFillStyle('#000000')
            ctx.setFontSize(el.fontSize)
            if (el.bold) ctx.setFontWeight('bold')
            const lines = wrapText(el.text, el.w - 8, el.fontSize)
            const lh = el.fontSize * 1.3
            const startY = el.y - hh + el.fontSize
            for (let i = 0; i < lines.length; i++) {
              if (startY + i * lh > el.y + hh + el.fontSize) break
              ctx.fillText(lines[i], el.x - hw + 4, startY + i * lh)
            }
          } else if (el.type === 'sticker') {
            if (el.stickerId && el.stickerId.startsWith('emoji_')) {
              const map = { emoji_smile:'😊',emoji_heart:'❤',emoji_star:'⭐',emoji_cat:'🐱',emoji_dog:'🐶',emoji_flower:'🌸',emoji_sun:'☀',emoji_moon:'🌙',emoji_tree:'🌲',emoji_gift:'🎁',emoji_crown:'👑',emoji_ribbon:'🎀' }
              ctx.setFontSize(el.h * 0.75)
              ctx.setTextAlign('center')
              ctx.fillText(map[el.stickerId] || '❤', el.x, el.y + el.h * 0.3)
              ctx.setTextAlign('left')
            } else {
              drawSticker(ctx, el.stickerId, el.x, el.y, el.w, el.h)
            }
          } else if (el.type === 'sketch') {
            ctx.setStrokeStyle('#000000')
            ctx.setLineWidth(el.lineWidth || 3)
            ctx.setLineCap('round')
            ctx.setLineJoin('round')
            // Paths are relative to element center, offset by current position
            const ox = el.x; const oy = el.y
            for (const stroke of (el.paths || [])) {
              if (stroke.length < 2) continue
              ctx.beginPath()
              ctx.moveTo(ox + stroke[0].x, oy + stroke[0].y)
              for (let i = 1; i < stroke.length; i++) {
                ctx.lineTo(ox + stroke[i].x, oy + stroke[i].y)
              }
              ctx.stroke()
            }
          }
          ctx.restore()
        }

        // Selection border with drag handles
        if (!drawingMode.value) {
          const sel = editor.getSelected()
          if (sel) {
            const l = sel.x - sel.w/2, t = sel.y - sel.h/2, r = l + sel.w, b = t + sel.h
            // Dashed selection border (more visible)
            ctx.setStrokeStyle('#2c4f4e')
            ctx.setLineWidth(4)
            ctx.strokeRect(l - 3, t - 3, sel.w + 6, sel.h + 6)
            // White fill behind handles for contrast
            ctx.setFillStyle('#ffffff')
            const hs = 18
            ctx.fillRect(l - hs/2 - 1, t - hs/2 - 1, hs + 2, hs + 2)
            ctx.fillRect(r - hs/2 - 1, t - hs/2 - 1, hs + 2, hs + 2)
            ctx.fillRect(l - hs/2 - 1, b - hs/2 - 1, hs + 2, hs + 2)
            ctx.fillRect(r - hs/2 - 1, b - hs/2 - 1, hs + 2, hs + 2)
            // Blue corner handles (high contrast)
            ctx.setFillStyle('#ff4444')
            ctx.fillRect(l - hs/2, t - hs/2, hs, hs)
            ctx.fillRect(r - hs/2, t - hs/2, hs, hs)
            ctx.fillRect(l - hs/2, b - hs/2, hs, hs)
            ctx.fillRect(r - hs/2, b - hs/2, hs, hs)
          }
        }

        ctx.draw()
      })
    }

    // Watch element changes
    watch(() => editor.elements.length, renderMainCanvas)
    watch(() => editor.selectedId.value, renderMainCanvas)

    // ======= TOUCH =======
    let canvasRect = null
    async function getCanvasRect() {
      return new Promise(resolve => {
        uni.createSelectorQuery().select('#main-canvas').boundingClientRect(r => {
          canvasRect = r; resolve(r)
        }).exec()
      })
    }

    function getCanvasPt(e) {
      if (!canvasRect || !canvasRect.width) return null
      const t = e.touches[0] || e.changedTouches[0]
      if (!t) return null
      const scaleX = CW / canvasRect.width
      const scaleY = canvasHeight.value / (canvasRect.height || canvasHeight.value)
      return {
        x: Math.max(0, Math.min(CW, (t.clientX - canvasRect.left) * scaleX)),
        y: Math.max(0, Math.min(canvasHeight.value, (t.clientY - canvasRect.top) * scaleY))
      }
    }

    async function onTouchStart(e) {
      if (drawingMode.value && !previewMode.value) {
        await getCanvasRect()
        if (!canvasRect) return
        const pt = getCanvasPt(e)
        if (pt) {
          currentStroke = [pt]
          drawLiveStroke([pt])
        }
        return
      }

      await getCanvasRect()
      if (!canvasRect) return

      if (previewMode.value) {
        // In preview mode, allow drag to reposition elements then re-render
        const t = e.touches[0] || e.changedTouches[0]
        if (!t) return
        editor.onTouchStart(t.clientX, t.clientY, canvasRect, canvasHeight.value)
        return
      }

      const t = e.touches[0] || e.changedTouches[0]
      if (!t) return
      editor.onTouchStart(t.clientX, t.clientY, canvasRect, canvasHeight.value)
      renderMainCanvas()
    }

    async function onTouchMove(e) {
      if (drawingMode.value && !previewMode.value) {
        await getCanvasRect()
        if (!canvasRect) return
        const pt = getCanvasPt(e)
        if (pt && currentStroke.length > 0) {
          currentStroke.push(pt)
          drawLiveStroke(currentStroke)
        }
        return
      }

      if (!canvasRect) return

      const t = e.touches[0] || e.changedTouches[0]
      if (!t) return
      editor.onTouchMove(t.clientX, t.clientY, canvasRect, canvasHeight.value)

      if (previewMode.value) {
        // Show element position instantly during drag (no dithering)
        renderMainCanvas()
        return
      }

      renderMainCanvas()
    }

    function onTouchEnd() {
      if (drawingMode.value && !previewMode.value) {
        if (currentStroke.length > 0) {
          allStrokes.push([...currentStroke])
          currentStroke = []
        }
        return
      }

      editor.onTouchEnd()

      if (previewMode.value) {
        // Show final element position, then re-render preview
        renderMainCanvas()
        scheduleRegen()
        return
      }

      renderMainCanvas()
    }

    // Live drawing feedback: draws current stroke directly on canvas
    function drawLiveStroke(points) {
      if (points.length < 2) return
      const ctx = uni.createCanvasContext('main-canvas')
      if (!ctx) return
      ctx.setStrokeStyle('#000000')
      ctx.setLineWidth(3)
      ctx.setLineCap('round')
      ctx.setLineJoin('round')
      ctx.beginPath()
      ctx.moveTo(points[0].x, points[0].y)
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y)
      }
      ctx.stroke()
      ctx.draw(true)
    }

    function onCanvasTap() {
      if (previewMode.value) return
      renderMainCanvas()
    }

    // ======= TOOLBAR =======
    function openImagePicker() {
      uni.chooseMedia({
        count: 1, mediaType: ['image'], sourceType: ['album', 'camera'], sizeType: ['original'],
        success: (res) => {
          const path = res.tempFiles[0].tempFilePath
          // Get image dimensions to auto-size to fill canvas
          uni.getImageInfo({
            src: path,
            success: (info) => {
              const margin = 4  // Minimal margin to maximize print area
              const maxW = CW - margin * 2
              const maxH = canvasHeight.value - margin * 2
              const scale = Math.min(maxW / info.width, maxH / info.height, 1.5)
              const w = Math.round(info.width * scale)
              const h = Math.round(info.height * scale)
              editor.addImage(path, w, h)
              renderMainCanvas()
            },
            fail: () => {
              // Fallback: add with default size
              editor.addImage(path, 300, 300)
              renderMainCanvas()
            }
          })
        },
        fail: (e) => {
          if (e.errMsg && !e.errMsg.includes('cancel')) {
            uni.showToast({ title: '选图失败', icon: 'none' })
          }
        }
      })
    }

    function confirmAddText() {
      const val = textInputVal.value.trim()
      if (!val) return
      editor.addText(val)
      textInputVal.value = ''
      showTextInput.value = false
      renderMainCanvas()
    }

    function addStickerItem(item) {
      editor.addSticker(item.id)
      showStickers.value = false
      renderMainCanvas()
    }

    function toggleDrawMode() {
      drawingMode.value = !drawingMode.value
      if (drawingMode.value) {
        editor.deselectAll()
        allStrokes = []
        currentStroke = []
        uni.showToast({ title: '画笔模式：在画布上自由书写', icon: 'none', duration: 1500 })
      } else {
        // Save sketch if there are strokes
        if (allStrokes.length > 0 || currentStroke.length > 0) {
          const strokes = [...allStrokes]
          if (currentStroke.length > 0) strokes.push([...currentStroke])
          editor.addSketch(strokes, 3)
        }
        allStrokes = []
        currentStroke = []
        renderMainCanvas()
      }
    }

    function resizeSel(dw, dh) {
      const sel = editor.getSelected()
      if (!sel) return
      const oldW = sel.w, oldH = sel.h
      sel.w = Math.max(30, Math.min(384, sel.w + dw))
      sel.h = Math.max(30, Math.min(384, sel.h + dh))
      // Scale sketch paths to match new size
      if (sel.type === 'sketch' && sel.paths && oldW > 0 && oldH > 0) {
        const sx = sel.w / oldW
        const sy = sel.h / oldH
        for (const stroke of sel.paths) {
          for (const pt of stroke) {
            pt.x *= sx
            pt.y *= sy
          }
        }
      }
      renderMainCanvas()
    }

    // Scale selected image to fill canvas (cover mode, crops excess)
    function fillCanvas() {
      const sel = editor.getSelected()
      if (!sel || sel.type !== 'image') return
      uni.getImageInfo({
        src: sel.imagePath,
        success: (info) => {
          // Cover: scale to fill entire 384x384, cropping overflow
          const scale = Math.max(CW / info.width, canvasHeight.value / info.height)
          sel.w = Math.round(info.width * scale)
          sel.h = Math.round(info.height * scale)
          sel.x = CW / 2
          sel.y = canvasHeight.value / 2
          renderMainCanvas()
        },
        fail: () => {
          // Fallback: just stretch to 384x384
          sel.w = CW
          sel.h = canvasHeight.value
          sel.x = CW / 2
          sel.y = canvasHeight.value / 2
          renderMainCanvas()
        }
      })
    }

    // ======= PREVIEW =======
    async function switchToPreview() {
      if (editor.elements.length === 0) return
      // Close any open popups
      showStickers.value = false
      showTextInput.value = false
      showAiPrompt.value = false
      if (drawingMode.value) toggleDrawMode()
      uni.showLoading({ title: '渲染中...' })
      try {
        const bitmap = await renderToBitmap()
        printStore.setProcessedImage(bitmap)
        previewMode.value = true
        await nextTick()
        renderPreviewToCanvas(bitmap)
        uni.hideLoading()
      } catch (err) {
        uni.hideLoading()
        uni.showToast({ title: err.message || '渲染失败', icon: 'none', duration: 2000 })
      }
    }

    function switchToEdit() {
      previewMode.value = false
      nextTick(renderMainCanvas)
    }

    function renderToBitmap() {
      return new Promise((resolve, reject) => {
        const ctx = uni.createCanvasContext('render-canvas')
        ctx.setFillStyle('#ffffff')
        ctx.fillRect(0, 0, CW, canvasHeight.value)

        for (const el of editor.elements) {
          const hw = el.w / 2, hh = el.h / 2
          ctx.save()
          ctx.beginPath(); ctx.rect(el.x - hw, el.y - hh, el.w, el.h); ctx.clip()

          if (el.type === 'image') {
            ctx.drawImage(el.imagePath, el.x - hw, el.y - hh, el.w, el.h)
          } else if (el.type === 'text') {
            ctx.setFillStyle('#000000')
            ctx.setFontSize(el.fontSize)
            if (el.bold) ctx.setFontWeight('bold')
            const lines = wrapText(el.text, el.w - 8, el.fontSize)
            const lh = el.fontSize * 1.3
            const startY = el.y - hh + el.fontSize
            for (let i = 0; i < lines.length; i++) {
              if (startY + i * lh > el.y + hh + el.fontSize) break
              ctx.fillText(lines[i], el.x - hw + 4, startY + i * lh)
            }
          } else if (el.type === 'sticker') {
            if (el.stickerId && el.stickerId.startsWith('emoji_')) {
              const map = { emoji_smile:'😊',emoji_heart:'❤',emoji_star:'⭐',emoji_cat:'🐱',emoji_dog:'🐶',emoji_flower:'🌸',emoji_sun:'☀',emoji_moon:'🌙',emoji_tree:'🌲',emoji_gift:'🎁',emoji_crown:'👑',emoji_ribbon:'🎀' }
              ctx.setFontSize(el.h * 0.75)
              ctx.setTextAlign('center')
              ctx.fillText(map[el.stickerId] || '❤', el.x, el.y + el.h * 0.3)
              ctx.setTextAlign('left')
            } else {
              drawSticker(ctx, el.stickerId, el.x, el.y, el.w, el.h)
            }
          } else if (el.type === 'sketch') {
            ctx.setStrokeStyle('#000000')
            ctx.setLineWidth(el.lineWidth || 3)
            ctx.setLineCap('round')
            ctx.setLineJoin('round')
            const ox2 = el.x; const oy2 = el.y
            for (const stroke of (el.paths || [])) {
              if (stroke.length < 2) continue
              ctx.beginPath()
              ctx.moveTo(ox2 + stroke[0].x, oy2 + stroke[0].y)
              for (let i = 1; i < stroke.length; i++) ctx.lineTo(ox2 + stroke[i].x, oy2 + stroke[i].y)
              ctx.stroke()
            }
          }
          ctx.restore()
        }

        ctx.draw(false, () => {
          uni.canvasGetImageData({
            canvasId: 'render-canvas', x: 0, y: 0, width: CW, height: canvasHeight.value,
            success: (res) => {
              try {
                const d = printStore.state.darkness
                const c = Math.max(-100, Math.min(100, printStore.state.contrast))
                const factor = (259 * (c + 255)) / (255 * (259 - c))
                const gray = new Uint8ClampedArray(CW * canvasHeight.value)
                for (let i = 0; i < gray.length; i++) {
                  let v = Math.round(0.299*res.data[i*4] + 0.587*res.data[i*4+1] + 0.114*res.data[i*4+2])
                  v = factor * (v - 128) + 128  // contrast
                  v = v - d                        // darkness (subtract = more black)
                  gray[i] = Math.max(0, Math.min(255, Math.round(v)))
                }
                // Sharpen edges → Jarvis dither with adjustable params
                const sharp = sharpenImage(gray, CW, canvasHeight.value, sharpenStrength.value)
                resolve(jarvisDither(sharp, CW, canvasHeight.value, ditherThreshold.value))
              } catch (e) { reject(new Error(e.message)) }
            },
            fail: (err) => reject(new Error(err.errMsg || 'canvas读取失败'))
          })
        })
      })
    }

    function renderPreviewToCanvas(bitmap) {
      nextTick(() => {
        const ctx = uni.createCanvasContext('main-canvas')
        if (!ctx) return
        ctx.setFillStyle('#ffffff'); ctx.fillRect(0, 0, CW, canvasHeight.value)
        ctx.setFillStyle('#000000')
        for (let y = 0; y < canvasHeight.value; y++) {
          let rs = -1; const ro = y * 48
          for (let x = 0; x < CW; x++) {
            if (bitmap[ro + Math.floor(x/8)] & (1 << (7 - x%8))) { if (rs === -1) rs = x }
            else if (rs !== -1) { ctx.fillRect(rs, y, x - rs, 1); rs = -1 }
          }
          if (rs !== -1) ctx.fillRect(rs, y, CW - rs, 1)
        }
        ctx.draw()
      })
    }

    // ======= PRINT =======
    async function handlePrint() {
      if (!printStore.state.processedImageData || !previewMode.value) {
        uni.showLoading({ title: '渲染中...' })
        try {
          const bitmap = await renderToBitmap()
          printStore.setProcessedImage(bitmap)
          uni.hideLoading()
        } catch (e) {
          uni.hideLoading()
          uni.showToast({ title: '渲染失败', icon: 'none' })
          return
        }
      }
      printing.value = true
      await executePrint()
      printing.value = false
    }

    async function handleAbort() {
      abortPrint()
      printing.value = false
    }

    // When settings change in preview mode, re-render with new params
    let settingsTimer = null
    function onDarkness(v) {
      printStore.setDarkness(v)
      if (previewMode.value) scheduleRegen()
    }
    function onContrast(v) {
      printStore.setContrast(v)
      if (previewMode.value) scheduleRegen()
    }
    function onHeightChange(e) {
      canvasHeight.value = e.detail.value
      if (previewMode.value) {
        scheduleRegen()
      } else {
        nextTick(renderMainCanvas)
      }
    }
    function scheduleRegen() {
      if (settingsTimer) clearTimeout(settingsTimer)
      settingsTimer = setTimeout(async () => {
        try {
          const bitmap = await renderToBitmap()
          printStore.setProcessedImage(bitmap)
          await nextTick()
          renderPreviewToCanvas(bitmap)
        } catch (e) { /* ignore */ }
      }, 200)
    }

    printStore.loadSettings()
    renderMainCanvas()

    return {
      deviceStore, printStore, editor, previewMode, printing,
      progressPct, progressMsg, progressDetail,
      showAiPrompt, aiPromptText, aiGenerating, quickPrompts,
      closeAiModal, useQuickPrompt, handleAiGenerate, handleAiCancel,
      drawingMode, toggleDrawMode,
      showStickers, stickerCat, stickerCategories, currentStickers,
      showTextInput, textInputVal, selectedElement,
      quality, ditherThreshold, qualityPresets, setQuality, onDitherChange,
      elementLabel, confirmAddText, resizeSel, fillCanvas,
      onTouchStart, onTouchMove, onTouchEnd, onCanvasTap,
      openImagePicker, addStickerItem,
      switchToPreview, switchToEdit,
      canvasHeight, onHeightChange,
      onDarkness, onContrast,
      handlePrint, handleAbort
    }
  }
}
</script>

<style lang="scss" scoped>
.conn-warn { padding:$app-space-sm $app-space-md;font-size:$app-font-sm;color:$app-accent; }
.conn-ok { display:flex;align-items:center;padding:$app-space-sm $app-space-md;font-size:$app-font-sm;color:$app-text-secondary; }
.conn-dot { width:10rpx;height:10rpx;border-radius:50%;background:$app-success;margin-right:8rpx; }

.canvas-card { background:$app-bg-card;border-radius:$app-radius-md;padding:$app-space-md;margin-bottom:$app-space-md;box-shadow:$app-shadow-sm;text-align:center; }
.main-canvas { display:block;background:#fff;margin:0 auto;border-radius:$app-radius-sm;max-width:100%; }
.sel-info { text-align:center;margin-top:$app-space-sm;font-size:$app-font-xs;color:$app-primary; }
.empty-hint { text-align:center;margin-top:$app-space-md;font-size:$app-font-sm;color:$app-text-muted; }

.text-input-bar { display:flex;align-items:center;gap:$app-space-sm;padding:$app-space-md; }
.ti-field { flex:1;height:64rpx;font-size:$app-font-base;border:1rpx solid $app-border;border-radius:$app-radius-sm;padding:0 $app-space-sm;background:$app-bg; }
.ti-actions { display:flex;gap:$app-space-xs;flex-shrink:0; }
.sm-btn { height:56rpx;font-size:$app-font-sm;padding:0 $app-space-md; }
.cancel-btn { color:$app-text-muted;background:$app-bg; }

.toolbar { display:flex;gap:6rpx;margin-bottom:$app-space-md;justify-content:center;flex-wrap:wrap; }
.tbtn { display:flex;flex-direction:column;align-items:center;justify-content:center;width:100rpx;height:100rpx;font-size:20rpx;background:$app-bg-card;border-radius:$app-radius-md;box-shadow:$app-shadow-sm;padding:6rpx 2rpx;color:$app-text; }
.tbtn.disabled { opacity:0.3;pointer-events:none; }
.tbtn.active { background: $app-primary; color: #fff; }
.tbicon { font-size:32rpx;margin-bottom:2rpx; }
.tbtn.sm { width:60rpx;height:56rpx; }

.resize-bar { align-items:center;gap:12rpx; }
.resize-label { font-size:$app-font-xs;color:$app-text-muted; }
.resize-size { font-size:$app-font-sm;color:$app-text;font-weight:600;min-width:100rpx;text-align:center; }

.sticker-popup { position:fixed;bottom:0;left:0;right:0;z-index:50;max-height:55vh;overflow-y:auto;padding:$app-space-md;border-radius:$app-radius-lg $app-radius-lg 0 0; }
.sticker-tabs { display:flex;gap:8rpx;margin-bottom:$app-space-sm;flex-wrap:wrap; }
.sticker-tab { padding:8rpx 18rpx;font-size:$app-font-sm;background:$app-bg;border-radius:20rpx;&.active{background:$app-primary;color:#fff;} }
.sticker-grid { display:flex;flex-wrap:wrap;gap:10rpx; }
.sticker-item { width:calc(25% - 8rpx);display:flex;flex-direction:column;align-items:center;padding:12rpx 4rpx;background:$app-bg;border-radius:$app-radius-sm; }
.sticker-emoji { font-size:40rpx; }
.sticker-desc { font-size:18rpx;color:$app-text-muted;margin-top:2rpx; }

/* Canvas height card */
.canvas-height-card { padding: $app-space-sm $app-space-md; }
.ch-row { display:flex; align-items:center; gap: 16rpx; }
.ch-label { font-size: $app-font-sm; color: $app-text-secondary; flex-shrink: 0; }
.ch-val { font-size: $app-font-sm; font-weight: 600; color: $app-primary; min-width: 48rpx; text-align: center; }
.ch-slider { flex: 1; }

.preview-bar { display:flex;background:$app-bg;border-radius:$app-radius-sm;padding:4rpx;margin-bottom:$app-space-sm; }
.toggle-option { flex:1;text-align:center;padding:12rpx 0;font-size:$app-font-sm;color:$app-text-secondary;border-radius:$app-radius-sm - 2rpx;&.active{background:$app-bg-card;color:$app-primary;font-weight:600;box-shadow:$app-shadow-sm;} }
.quality-row { display:flex;align-items:center;margin-bottom:$app-space-md; }
.quality-label { font-size:$app-font-sm;color:$app-text-secondary;width:120rpx;flex-shrink:0; }
.quality-btns { display:flex;gap:8rpx;flex:1; }
.quality-btn { flex:1;text-align:center;padding:10rpx 0;font-size:$app-font-xs;background:$app-bg;border-radius:$app-radius-sm;&.active{background:$app-primary;color:#fff;font-weight:600;} }
.dither-row { display:flex;align-items:center;margin-bottom:$app-space-md; }
.dither-label { font-size:$app-font-sm;color:$app-text-secondary;width:140rpx;flex-shrink:0; }
.dither-slider { flex:1; }

.settings { margin-top:$app-space-sm; }

.error-card { display:flex;flex-direction:column;align-items:center;padding:$app-space-lg; }
.error-text { font-size:$app-font-base;color:$app-danger;text-align:center;margin-bottom:$app-space-md; }

/* AI modal overlay */
.ai-overlay {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5); z-index: 50;
  display: flex; align-items: center; justify-content: center;
  padding: $app-space-md;
}
.ai-modal {
  width: 100%; max-height: 70vh; overflow-y: auto;
  border-radius: $app-radius-lg;
  padding: $app-space-lg;
}
.ai-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: $app-space-md;
}
.ai-title { font-size: $app-font-lg; font-weight: 600; color: $app-text; }
.ai-close { font-size: 36rpx; color: $app-text-muted; padding: 8rpx; }
.ai-textarea {
  width: 100%; height: 80rpx;
  font-size: $app-font-base; padding: $app-space-sm;
  background: $app-bg; border-radius: $app-radius-sm;
  border: 1rpx solid $app-border;
}
.ai-count { text-align: right; font-size: $app-font-xs; color: $app-text-muted; margin-top: 4rpx; }
.ai-quick { margin: $app-space-md 0; }
.ai-quick-label { font-size: $app-font-sm; color: $app-text-secondary; margin-bottom: $app-space-sm; display: block; }
.ai-chips { display: flex; flex-wrap: wrap; gap: 10rpx; }
.ai-chip {
  padding: 10rpx 18rpx; font-size: $app-font-xs;
  background: $app-bg; border-radius: 24rpx;
  color: $app-primary; border: 1rpx solid $app-border-light;
  &.disabled { opacity: 0.5; pointer-events: none; }
}
.ai-actions { display: flex; flex-direction: column; gap: $app-space-sm; margin-top: $app-space-md; }
.ai-loading {
  display: flex; flex-direction: column; align-items: center;
  gap: $app-space-sm; padding: $app-space-lg 0;
}
.ai-spinner {
  width: 60rpx; height: 60rpx;
  border: 4rpx solid $app-bg;
  border-top-color: $app-primary;
  border-radius: 50%;
  animation: ai-spin 1s linear infinite;
}
@keyframes ai-spin { to { transform: rotate(360deg); } }
.ai-loading-text { font-size: $app-font-md; color: $app-text; font-weight: 500; }
.ai-loading-hint { font-size: $app-font-xs; color: $app-text-muted; }

/* Progress overlay */
.progress-overlay {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5); z-index: 100;
  display: flex; align-items: center; justify-content: center;
}
.progress-card {
  width: 500rpx; background: #fff; border-radius: $app-radius-lg;
  padding: $app-space-xl; text-align: center;
  display: flex; flex-direction: column; align-items: center; gap: $app-space-md;
}
.prog-title { font-size: $app-font-lg; font-weight: 600; color: $app-text; }
.prog-bar-wrap {
  width: 100%; height: 16rpx; background: $app-bg;
  border-radius: 8rpx; overflow: hidden;
}
.prog-bar-fill {
  height: 100%; background: linear-gradient(90deg, $app-primary, $app-primary-light);
  border-radius: 8rpx; transition: width 0.2s;
}
.prog-num { font-size: 48rpx; font-weight: 700; color: $app-primary; }
.prog-detail { font-size: $app-font-sm; color: $app-text-secondary; }

.print-action { position:fixed;bottom:0;left:0;right:0;padding:$app-space-md;padding-bottom:calc($app-space-md + env(safe-area-inset-bottom));background:linear-gradient(transparent,$app-bg 40%);z-index:10; }
.pbtn { width:100%;height:96rpx;font-size:$app-font-lg;border-radius:$app-radius-lg;box-shadow:$app-shadow-lg; }
/* Push content above the print button */
.page-container.has-print-btn { padding-bottom:200rpx; }
</style>
