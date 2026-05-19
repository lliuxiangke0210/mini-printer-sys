/**
 * Full print pipeline orchestration.
 *
 * Replaces the broken setInterval(40ms) approach in the original mini program
 * with sequential async writes, MTU negotiation, retry logic, and abort support.
 *
 * Flow:
 * 1. Validate connection and image data
 * 2. Negotiate MTU >= 52 bytes
 * 3. Send START packet
 * 4. Send 384 DATA packets (one per line), each await'd with retry
 * 5. Send END packet
 * 6. Track progress, save to history
 */

import { useDeviceStore } from '@/store/device'
import { usePrintStore } from '@/store/print'
import {
  negotiateMTU,
  writeWithRetry
} from '@/services/ble-adapter'
import {
  buildStartPacket,
  buildDataPacket,
  buildEndPacket
} from '@/services/ble-packets'
import { processImageForPrint } from '@/services/image-processor'
import {
  OWL_BLE_SERVICE_UUID,
  OWL_BLE_DATA_INPUT_UUID,
  NBYTES_PER_LINE,
  PRINT_STATE
} from '@/utils/constants'

export function usePrintPipeline() {
  const deviceStore = useDeviceStore()
  const printStore = usePrintStore()

  /**
   * Process the currently selected image with current darkness/contrast settings.
   * Call this when settings change to regenerate the bitmap.
   */
  async function reprocessImage() {
    if (!printStore.state.selectedImagePath) return

    printStore.state.printState = PRINT_STATE.PROCESSING

    try {
      const data = await processImageForPrint(
        printStore.state.selectedImagePath,
        {
          darkness: printStore.state.darkness,
          contrast: printStore.state.contrast
        }
      )
      printStore.setProcessedImage(data)
    } catch (err) {
      printStore.printError(err.message || '图片处理失败')
      throw err
    }
  }

  /**
   * Execute the full print: process image (if needed), then send to device.
   */
  async function executePrint() {
    // Validate device connection
    if (!deviceStore.isConnected()) {
      uni.showToast({ title: '请先连接打印机', icon: 'none', duration: 2000 })
      return
    }

    const device = deviceStore.state.connectedDevice
    const serviceId = deviceStore.state.connectedServiceId
    const charId = deviceStore.state.connectedCharId

    if (!device || !serviceId || !charId) {
      uni.showToast({ title: '设备信息不完整，请重新连接', icon: 'none', duration: 2000 })
      return
    }

    // Process image if not already processed
    if (!printStore.state.processedImageData) {
      try {
        await reprocessImage()
      } catch (err) {
        return // Error already handled by reprocessImage
      }
    }

    if (printStore.state.printState !== PRINT_STATE.READY) {
      uni.showToast({ title: '图片未就绪', icon: 'none', duration: 2000 })
      return
    }

    // START PRINTING
    printStore.startPrinting()
    const imageData = printStore.state.processedImageData
    const deviceId = device.deviceId
    const TOTAL = Math.floor(imageData.length / NBYTES_PER_LINE)  // Dynamic from bitmap
    printStore.state.printProgress = { sent: 0, total: TOTAL }

    try {
      // Step 1: Negotiate MTU (critical fix for original bug)
      // #ifdef MP-WEIXIN
      const mtu = await negotiateMTU(deviceId, 52)
      if (mtu < 52) {
        console.warn(`[Print] MTU=${mtu} < 52 required. Print may have issues.`)
        uni.showToast({
          title: `MTU协商值(${mtu})偏低，可能影响打印质量`,
          icon: 'none',
          duration: 3000
        })
      }
      // #endif

      // Send all DATA lines in concurrent chunks of 15.
      // Firmware buffers everything without printing until END arrives.
      const CHUNK = 15

      for (let line = 0; line < TOTAL; line += CHUNK) {
        if (printStore.isAborted()) {
          console.log('[Print] Aborted at line', line)
          try { await writeWithRetry(deviceId, serviceId, charId, buildEndPacket()) } catch (e) {}
          printStore.state.printState = PRINT_STATE.ABORTED
          return
        }

        const end = Math.min(line + CHUNK, TOTAL)
        const jobs = []
        for (let i = line; i < end; i++) {
          jobs.push(writeWithRetry(deviceId, serviceId, charId, buildDataPacket(imageData, i)))
        }
        await Promise.all(jobs)

        // Update progress every chunk
        printStore.updateProgress(Math.min(end, TOTAL))
      }

      // Send END: firmware wakes and prints ALL buffered data at once
      await writeWithRetry(deviceId, serviceId, charId, buildEndPacket())

      // Step 5: Done
      printStore.updateProgress(TOTAL)
      printStore.printDone()
      printStore.addToHistory({ status: 'success' })

      uni.showToast({
        title: '打印数据发送完成',
        icon: 'success',
        duration: 2000
      })

      // Haptic feedback
      // #ifdef MP-WEIXIN
      wx.vibrateShort({ type: 'medium' })
      // #endif

    } catch (err) {
      console.error('[Print] Failed:', err)
      printStore.printError(err.message)
      printStore.addToHistory({ status: 'failed', error: err.message })

      uni.showToast({
        title: err.message || '打印失败',
        icon: 'none',
        duration: 3000
      })
    }
  }

  /**
   * Abort the currently running print.
   */
  function abortPrint() {
    printStore.abortPrint()
    uni.showToast({
      title: '正在取消打印...',
      icon: 'none',
      duration: 1500
    })
  }

  return {
    reprocessImage,
    executePrint,
    abortPrint
  }
}
