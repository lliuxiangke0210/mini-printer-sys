/**
 * AI Image Generation Service.
 * Uses Pollinations.ai free API — no API key required.
 */

import { AI_IMAGE_BASE_URL, AI_IMAGE_TIMEOUT } from '@/utils/constants'

/**
 * Generate an image from a text prompt via Pollinations.ai.
 *
 * @param {string} prompt - Text description of the desired image
 * @param {object} options
 * @param {number} options.width - Image width (default 384)
 * @param {number} options.height - Image height (default 384)
 * @param {function} options.onTask - Callback receiving the DownloadTask for abort
 * @returns {Promise<{path: string, width: number, height: number}>}
 */
export function generateAIImage(prompt, options = {}) {
  const { width = 384, height = 384, onTask } = options

  return new Promise((resolve, reject) => {
    if (!prompt || !prompt.trim()) {
      reject(new Error('请输入图片描述'))
      return
    }

    const encoded = encodeURIComponent(prompt.trim())
    const url = `${AI_IMAGE_BASE_URL}${encoded}?width=${width}&height=${height}&nologo=true`

    console.log('[AI] Generating:', prompt.substring(0, 50))

    const task = uni.downloadFile({
      url,
      timeout: AI_IMAGE_TIMEOUT,
      success: (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`服务器返回错误(${res.statusCode})，请重试`))
          return
        }
        // Verify the downloaded file is a valid image
        uni.getImageInfo({
          src: res.tempFilePath,
          success: (info) => {
            console.log('[AI] Generated:', info.width, 'x', info.height)
            resolve({ path: res.tempFilePath, width: info.width, height: info.height })
          },
          fail: () => {
            reject(new Error('生成的图片无效，请换个描述试试'))
          }
        })
      },
      fail: (err) => {
        const msg = (err.errMsg || '下载失败')
        if (msg.includes('timeout') || msg.includes('超时')) {
          reject(new Error('生成超时，请重试'))
        } else if (msg.includes('fail') && msg.includes('domain')) {
          reject(new Error('请配置服务器域名白名单'))
        } else {
          reject(new Error('网络连接失败，请检查网络'))
        }
      }
    })

    if (onTask) onTask(task)
  })
}
