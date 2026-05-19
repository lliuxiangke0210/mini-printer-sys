/**
 * Dithering algorithms for OWL thermal printer.
 * All functions accept optional threshold (100-150, default 128).
 * Lower threshold = more black dots = darker print.
 */

import { NBYTES_PER_LINE } from '@/utils/constants'

/**
 * Unsharp mask edge sharpening.
 */
export function sharpenImage(grayPixels, width, height, strength = 5) {
  const result = new Uint8ClampedArray(grayPixels.length)
  const c = strength
  const n = -Math.round((c - 1) / 4)
  const kernel = [0, n, 0, n, c, n, 0, n, 0]

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let sum = 0
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          sum += grayPixels[(y + ky) * width + (x + kx)] * kernel[(ky + 1) * 3 + (kx + 1)]
        }
      }
      result[y * width + x] = Math.max(0, Math.min(255, sum))
    }
  }
  for (let y = 0; y < height; y++) {
    result[y * width] = grayPixels[y * width]
    result[y * width + width - 1] = grayPixels[y * width + width - 1]
  }
  for (let x = 0; x < width; x++) {
    result[x] = grayPixels[x]
    result[(height - 1) * width + x] = grayPixels[(height - 1) * width + x]
  }
  return result
}

/**
 * Floyd-Steinberg error diffusion (4 neighbors).
 */
export function floydSteinbergDither(grayPixels, width, height, threshold = 128) {
  const buffer = new Float32Array(grayPixels)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      const oldPixel = buffer[idx]
      const newPixel = oldPixel < threshold ? 0 : 255
      buffer[idx] = newPixel
      const error = oldPixel - newPixel
      if (error === 0) continue
      if (x + 1 < width) buffer[idx + 1] += error * 7 / 16
      if (y + 1 < height) {
        if (x - 1 >= 0) buffer[idx + width - 1] += error * 3 / 16
        buffer[idx + width] += error * 5 / 16
        if (x + 1 < width) buffer[idx + width + 1] += error * 1 / 16
      }
    }
  }
  return packBitmap(buffer, width, height)
}

/**
 * Atkinson dithering (6 neighbors, sharp contrast).
 */
export function atkinsonDither(grayPixels, width, height, threshold = 128) {
  const buffer = new Float32Array(grayPixels)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      const oldPixel = buffer[idx]
      const newPixel = oldPixel < threshold ? 0 : 255
      buffer[idx] = newPixel
      const error = (oldPixel - newPixel) / 8
      if (error === 0) continue
      if (x + 1 < width) buffer[idx + 1] += error
      if (x + 2 < width) buffer[idx + 2] += error
      if (y + 1 < height) {
        if (x - 1 >= 0) buffer[idx + width - 1] += error
        buffer[idx + width] += error
        if (x + 1 < width) buffer[idx + width + 1] += error
      }
      if (y + 2 < height) buffer[idx + width * 2] += error
    }
  }
  return packBitmap(buffer, width, height)
}

/**
 * Jarvis-Judice-Ninke dithering (12 neighbors, smoothest).
 */
export function jarvisDither(grayPixels, width, height, threshold = 128) {
  const buffer = new Float32Array(grayPixels)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      const oldPixel = buffer[idx]
      const newPixel = oldPixel < threshold ? 0 : 255
      buffer[idx] = newPixel
      const error = oldPixel - newPixel
      if (error === 0) continue
      const e = error / 48
      if (x + 1 < width) buffer[idx + 1] += e * 7
      if (x + 2 < width) buffer[idx + 2] += e * 5
      if (y + 1 < height) {
        if (x - 2 >= 0) buffer[idx + width - 2] += e * 3
        if (x - 1 >= 0) buffer[idx + width - 1] += e * 5
        buffer[idx + width] += e * 7
        if (x + 1 < width) buffer[idx + width + 1] += e * 5
        if (x + 2 < width) buffer[idx + width + 2] += e * 3
      }
      if (y + 2 < height) {
        if (x - 2 >= 0) buffer[idx + width * 2 - 2] += e * 1
        if (x - 1 >= 0) buffer[idx + width * 2 - 1] += e * 3
        buffer[idx + width * 2] += e * 5
        if (x + 1 < width) buffer[idx + width * 2 + 1] += e * 3
        if (x + 2 < width) buffer[idx + width * 2 + 2] += e * 1
      }
    }
  }
  return packBitmap(buffer, width, height)
}

function packBitmap(buffer, width, height) {
  const bytesPerLine = Math.ceil(width / 8)
  const bitmap = new Uint8Array(bytesPerLine * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (buffer[y * width + x] < 128) {
        const bi = y * bytesPerLine + Math.floor(x / 8)
        const bit = 7 - (x % 8)
        bitmap[bi] |= (1 << bit)
      }
    }
  }
  return bitmap
}
