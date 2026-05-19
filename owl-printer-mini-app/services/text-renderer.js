/**
 * Text-to-bitmap renderer for OWL thermal printer.
 * Renders styled text onto a 384-wide canvas, then applies dithering.
 */
import { PRINT_WIDTH, PRINT_HEIGHT } from '@/utils/constants'
import { floydSteinbergDither } from './dithering'

const CANVAS_ID = 'editor-canvas-full'

/**
 * Render text to a dithered printer bitmap.
 *
 * @param {string} text - The text to render
 * @param {object} style - Text styling options
 * @param {number} style.fontSize - Font size in px (default 32)
 * @param {boolean} style.bold - Bold (default false)
 * @param {string} style.align - 'left' | 'center' | 'right' (default 'left')
 * @param {number} style.lineHeight - Line height multiplier (default 1.5)
 * @param {number} style.marginX - Horizontal margin in px (default 16)
 * @param {number} style.marginY - Vertical margin in px (default 16)
 * @returns {Promise<Uint8Array>} - 18432-byte printer bitmap
 */
export function renderTextToBitmap(text, style = {}) {
  const {
    fontSize = 32,
    bold = false,
    align = 'left',
    lineHeight = 1.5,
    marginX = 16,
    marginY = 16
  } = style

  return new Promise((resolve, reject) => {
    if (!text || text.trim().length === 0) {
      reject(new Error('请输入文字内容'))
      return
    }

    const ctx = uni.createCanvasContext(CANVAS_ID)

    // White background
    ctx.setFillStyle('#ffffff')
    ctx.fillRect(0, 0, PRINT_WIDTH, PRINT_HEIGHT)

    // Text styling
    ctx.setFillStyle('#000000')
    ctx.setFontSize(fontSize)
    if (bold) {
      ctx.setFontWeight('bold')
    }

    // Calculate text wrapping
    const maxWidth = PRINT_WIDTH - marginX * 2
    const lines = wrapText(ctx, text, maxWidth, fontSize)

    // Calculate starting Y position
    const lineHeightPx = fontSize * lineHeight
    let startY = marginY + fontSize

    // Right-align: draw each line at x = PRINT_WIDTH - marginX
    // Center-align: draw each line centered
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const y = startY + i * lineHeightPx

      if (y > PRINT_HEIGHT - marginY) break // Stop if exceeds canvas

      let x = marginX
      if (align === 'center') {
        const textWidth = measureTextWidth(ctx, line, fontSize)
        x = Math.max(marginX, (PRINT_WIDTH - textWidth) / 2)
      } else if (align === 'right') {
        const textWidth = measureTextWidth(ctx, line, fontSize)
        x = Math.max(marginX, PRINT_WIDTH - marginX - textWidth)
      }

      ctx.fillText(line, x, y)
    }

    ctx.draw(false, () => {
      uni.canvasGetImageData({
        canvasId: CANVAS_ID,
        x: 0, y: 0,
        width: PRINT_WIDTH,
        height: PRINT_HEIGHT,
        success: (res) => {
          try {
            const rgbaData = res.data
            const totalPixels = PRINT_WIDTH * PRINT_HEIGHT
            const grayPixels = new Uint8ClampedArray(totalPixels)

            for (let i = 0; i < totalPixels; i++) {
              const r = rgbaData[i * 4]
              const g = rgbaData[i * 4 + 1]
              const b = rgbaData[i * 4 + 2]
              grayPixels[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b)
            }

            const bitmap = floydSteinbergDither(grayPixels, PRINT_WIDTH, PRINT_HEIGHT)
            resolve(bitmap)
          } catch (err) {
            reject(new Error(`文字渲染失败: ${err.message}`))
          }
        },
        fail: (err) => reject(new Error(`Canvas读取失败: ${err.errMsg || err}`))
      })
    })
  })
}

function wrapText(ctx, text, maxWidth, fontSize) {
  const lines = []
  const paragraphs = text.split('\n')

  for (const paragraph of paragraphs) {
    if (paragraph.length === 0) {
      lines.push('')
      continue
    }

    let currentLine = ''
    for (let i = 0; i < paragraph.length; i++) {
      const char = paragraph[i]
      const testLine = currentLine + char
      const testWidth = measureTextWidth(ctx, testLine, fontSize)

      if (testWidth > maxWidth && currentLine.length > 0) {
        lines.push(currentLine)
        currentLine = char
      } else {
        currentLine = testLine
      }
    }
    if (currentLine.length > 0) {
      lines.push(currentLine)
    }
  }
  return lines
}

function measureTextWidth(ctx, text, fontSize) {
  if (!text || text.length === 0) return 0
  // Approximate: CJK characters ~= fontSize, Latin ~= fontSize * 0.55
  let width = 0
  for (const char of text) {
    if (/[一-鿿　-〿＀-￯]/.test(char)) {
      width += fontSize
    } else {
      width += fontSize * 0.55
    }
  }
  return width
}
