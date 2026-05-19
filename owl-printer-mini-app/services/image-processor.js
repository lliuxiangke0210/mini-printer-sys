/**
 * Complete image processing pipeline for the OWL thermal printer.
 *
 * Pipeline:
 * 1. Load image onto canvas at print resolution (384x384)
 * 2. Fit-cover scaling (center-crop to fill, no letterboxing)
 * 3. RGBA -> Grayscale with ITU-R BT.601 luminance weights
 * 4. Optional contrast + darkness adjustment
 * 5. Floyd-Steinberg error diffusion dithering
 * 6. Pack into printer bitmap (384 rows x 48 bytes/row = 18432 bytes)
 */

import { PRINT_WIDTH, PRINT_HEIGHT, NBYTES_PER_LINE } from '@/utils/constants'
import { floydSteinbergDither } from './dithering'

/**
 * Get image info (dimensions).
 */
function getImageInfo(src) {
  return new Promise((resolve, reject) => {
    uni.getImageInfo({
      src,
      success: (res) => resolve({ width: res.width, height: res.height }),
      fail: (err) => reject(new Error(`获取图片信息失败: ${err.errMsg || err}`))
    })
  })
}

/**
 * Process image for printing.
 *
 * @param {string} imagePath - Local image file path
 * @param {object} options
 * @param {number} options.darkness - Darkness adjustment (-100 to 100, default 0)
 * @param {number} options.contrast - Contrast adjustment (-100 to 100, default 0)
 * @returns {Promise<Uint8ClampedArray>} - 18432-byte printer bitmap
 */
export function processImageForPrint(imagePath, options = {}) {
  const { darkness = 0, contrast = 0 } = options

  return new Promise(async (resolve, reject) => {
    try {
      // Step 1: Get source image dimensions
      const imgInfo = await getImageInfo(imagePath)
      const imgWidth = imgInfo.width
      const imgHeight = imgInfo.height

      // Step 2: Use offscreen canvas at full 384x384 print resolution
      // #ifdef MP-WEIXIN
      const canvasId = 'print-canvas'
      const ctx = uni.createCanvasContext(canvasId)
      // #endif

      // #ifdef APP-PLUS
      const canvasId = 'print-canvas'
      const ctx = uni.createCanvasContext(canvasId)
      // #endif

      // Step 3: Calculate fit-cover placement
      // Fill the 384x384 area, crop excess (no letterboxing)
      const scale = Math.max(PRINT_WIDTH / imgWidth, PRINT_HEIGHT / imgHeight)
      const drawW = imgWidth * scale
      const drawH = imgHeight * scale
      const offsetX = (PRINT_WIDTH - drawW) / 2
      const offsetY = (PRINT_HEIGHT - drawH) / 2

      // Step 4: Draw image onto 384x384 canvas
      ctx.clearRect(0, 0, PRINT_WIDTH, PRINT_HEIGHT)
      ctx.drawImage(imagePath, offsetX, offsetY, drawW, drawH)

      // Step 5: Force canvas render, then read pixels
      // Use a safety timeout in case the canvas draw callback never fires
      let drawFired = false
      const drawTimeout = setTimeout(() => {
        if (!drawFired) {
          drawFired = true
          reject(new Error('Canvas渲染超时，请重试'))
        }
      }, 5000)

      ctx.draw(false, () => {
        if (drawFired) return
        drawFired = true
        clearTimeout(drawTimeout)

        uni.canvasGetImageData({
          canvasId,
          x: 0,
          y: 0,
          width: PRINT_WIDTH,
          height: PRINT_HEIGHT,
          success: (res) => {
            try {
              const rgbaData = res.data // Uint8ClampedArray, RGBA, length = 384*384*4

              // Step 6: RGBA -> Grayscale with adjustments
              const totalPixels = PRINT_WIDTH * PRINT_HEIGHT
              const grayPixels = new Uint8ClampedArray(totalPixels)

              // Contrast factor: standard formula
              const c = Math.max(-100, Math.min(100, contrast))
              const factor = (259 * (c + 255)) / (255 * (259 - c))

              for (let i = 0; i < totalPixels; i++) {
                const baseIdx = i * 4
                const r = rgbaData[baseIdx]
                const g = rgbaData[baseIdx + 1]
                const b = rgbaData[baseIdx + 2]

                // ITU-R BT.601 luminance (perceptual weights)
                let gray = 0.299 * r + 0.587 * g + 0.114 * b

                // Apply contrast
                gray = factor * (gray - 128) + 128

                // Apply darkness (additive offset after contrast)
                gray = gray + darkness

                // Clamp to 0-255
                gray = Math.max(0, Math.min(255, Math.round(gray)))
                grayPixels[i] = gray
              }

              // Step 7: Floyd-Steinberg dithering -> packed bitmap
              const bitmap = floydSteinbergDither(grayPixels, PRINT_WIDTH, PRINT_HEIGHT)

              resolve(bitmap)

            } catch (err) {
              reject(new Error(`图片处理失败: ${err.message}`))
            }
          },
          fail: (err) => {
            reject(new Error(`Canvas读取失败: ${err.errMsg || err}`))
          }
        })
      })

    } catch (err) {
      reject(err)
    }
  })
}

/**
 * Generate a simulated dithered preview image.
 * Returns a data URL showing what the print will look like.
 * This renders the bitmap as a visual representation for the preview component.
 *
 * @param {Uint8ClampedArray} bitmap - Packed printer bitmap
 * @returns {string} - Base64 data URL of the preview image
 */
export function generatePreviewDataUrl(bitmap) {
  // Create a visual representation: each bit = 1 pixel (white or black)
  // Since we can't easily create a real image without canvas in all contexts,
  // we return a simple flag that tells the preview component to render pixel-by-pixel
  return null
}

/**
 * Validate bitmap dimensions match expected output.
 */
export function validateBitmap(bitmap) {
  const expectedSize = PRINT_HEIGHT * NBYTES_PER_LINE
  if (!bitmap || bitmap.length !== expectedSize) {
    throw new Error(`位图大小不正确: 期望 ${expectedSize}, 实际 ${bitmap?.length || 0}`)
  }
  return true
}
