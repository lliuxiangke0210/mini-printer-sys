/**
 * Image + Text composition renderer.
 * Renders image and text layers onto a 384x384 canvas, then dithers.
 */
import { PRINT_WIDTH, PRINT_HEIGHT } from '@/utils/constants'
import { floydSteinbergDither } from './dithering'

const COMP_CANVAS = 'comp-canvas'

/**
 * Render composition (image + optional text) to dithered bitmap.
 *
 * @param {object} opts
 * @param {string} opts.imagePath - Source image path
 * @param {number} opts.imgScale - Image scale (0.3-3)
 * @param {number} opts.imgX - Image X offset
 * @param {number} opts.imgY - Image Y offset
 * @param {string} opts.text - Text overlay content
 * @param {number} opts.textSize - Font size
 * @param {boolean} opts.textBold - Bold
 * @param {string} opts.textAlign - 'left'|'center'|'right'
 * @param {string} opts.textPos - 'top'|'middle'|'bottom'
 * @returns {Promise<Uint8Array>}
 */
export function renderComposition(opts = {}) {
  const {
    imagePath, imgScale = 1, imgX = 0, imgY = 0,
    text = '', textSize = 32, textBold = false,
    textAlign = 'left', textPos = 'bottom'
  } = opts

  return new Promise(async (resolve, reject) => {
    try {
      const ctx = uni.createCanvasContext(COMP_CANVAS)

      // White background
      ctx.setFillStyle('#ffffff')
      ctx.fillRect(0, 0, PRINT_WIDTH, PRINT_HEIGHT)

      // Step 1: Draw image if present
      if (imagePath) {
        const imgInfo = await getImageInfo(imagePath)
        const scale = Math.max(PRINT_WIDTH / imgInfo.width, PRINT_HEIGHT / imgInfo.height) * imgScale
        const drawW = imgInfo.width * scale
        const drawH = imgInfo.height * scale
        const x = (PRINT_WIDTH - drawW) / 2 + imgX
        const y = (PRINT_HEIGHT - drawH) / 2 + imgY
        ctx.drawImage(imagePath, x, y, drawW, drawH)
      }

      // Step 2: Draw text overlay
      if (text && text.trim()) {
        ctx.setFillStyle('#000000')
        ctx.setFontSize(textSize)
        if (textBold) ctx.setFontWeight('bold')

        const lines = wrapTextSimple(text, PRINT_WIDTH - 32, textSize)
        const lineH = textSize * 1.4
        const totalH = lines.length * lineH
        const marginX = 16

        let startY
        if (textPos === 'top') startY = 16 + textSize
        else if (textPos === 'middle') startY = (PRINT_HEIGHT - totalH) / 2 + textSize
        else startY = PRINT_HEIGHT - 16 - totalH + textSize

        for (let i = 0; i < lines.length; i++) {
          const y = startY + i * lineH
          if (y < textSize || y > PRINT_HEIGHT - 8) break
          let x = marginX
          if (textAlign === 'center') x = Math.max(marginX, (PRINT_WIDTH - textWidth(lines[i], textSize)) / 2)
          else if (textAlign === 'right') x = Math.max(marginX, PRINT_WIDTH - marginX - textWidth(lines[i], textSize))
          ctx.fillText(lines[i], x, y)
        }
      }

      // Step 3: Render and read pixels
      ctx.draw(false, () => {
        uni.canvasGetImageData({
          canvasId: COMP_CANVAS,
          x: 0, y: 0, width: PRINT_WIDTH, height: PRINT_HEIGHT,
          success: (res) => {
            try {
              const rgba = res.data
              const gray = new Uint8ClampedArray(PRINT_WIDTH * PRINT_HEIGHT)
              for (let i = 0; i < gray.length; i++) {
                gray[i] = Math.round(0.299 * rgba[i*4] + 0.587 * rgba[i*4+1] + 0.114 * rgba[i*4+2])
              }
              resolve(floydSteinbergDither(gray, PRINT_WIDTH, PRINT_HEIGHT))
            } catch (e) {
              reject(new Error(`合成失败: ${e.message}`))
            }
          },
          fail: (err) => reject(new Error(`Canvas读取失败: ${err.errMsg || err}`))
        })
      })
    } catch (err) { reject(err) }
  })
}

function getImageInfo(src) {
  return new Promise((resolve, reject) => {
    uni.getImageInfo({ src, success: (r) => resolve(r), fail: (e) => reject(e) })
  })
}

function wrapTextSimple(text, maxW, fs) {
  const lines = []
  for (const para of text.split('\n')) {
    if (!para) { lines.push(''); continue }
    let line = ''
    for (const ch of para) {
      const test = line + ch
      if (textWidth(test, fs) > maxW && line.length > 0) { lines.push(line); line = ch }
      else line = test
    }
    if (line) lines.push(line)
  }
  return lines
}

function textWidth(text, fs) {
  let w = 0
  for (const ch of text) w += /[一-鿿]/.test(ch) ? fs : fs * 0.55
  return w
}
