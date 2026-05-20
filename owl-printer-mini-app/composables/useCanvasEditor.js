/**
 * Canvas editor composable.
 * Manages elements (image/text/sticker) on a 384x384 print canvas.
 * Supports: add, select, drag, resize, delete, reorder.
 */
import { reactive, ref } from 'vue'

let nextId = 1
function genId() { return 'el_' + (nextId++) }

const CANVAS_W = 384  // Print head width (fixed hardware limit)
const CANVAS_H = 600  // Canvas height (can be any length since roll paper)

export function useCanvasEditor() {
  const elements = reactive([])
  const selectedId = ref(null)

  // ---- Selection ----
  function selectElement(id) {
    selectedId.value = id
  }

  function deselectAll() {
    selectedId.value = null
  }

  function getSelected() {
    const id = selectedId.value
    if (!id) return null
    // Manual loop to avoid reactive array .find() edge case
    for (let i = 0; i < elements.length; i++) {
      const e = elements[i]
      if (e && e.id === id) return e
    }
    return null
  }

  // Offset counter to avoid stacking all elements at center
  let addOffset = 0

  // ---- Element CRUD ----
  function addImage(path, w = 200, h = 200) {
    const off = (addOffset++ % 5) * 25
    const el = {
      id: genId(), type: 'image',
      x: CANVAS_W / 2 + off, y: CANVAS_H / 2 + off,
      w, h, imagePath: path
    }
    elements.push(el)
    selectedId.value = el.id
  }

  function addText(text = '文字', fontSize = 32, bold = false) {
    const lineH = fontSize * 1.4
    let totalW = 0
    for (const ch of text) totalW += /[^\x00-\x7f]/.test(ch) ? fontSize : fontSize * 0.55
    const estLines = Math.max(1, Math.ceil(totalW / 340))
    const w = Math.max(180, Math.min(370, totalW / estLines + 20))
    const h = Math.max(100, lineH * estLines + 24)
    const off = (addOffset++ % 5) * 25
    const el = {
      id: genId(), type: 'text',
      x: CANVAS_W / 2 + off, y: CANVAS_H / 2 + off,
      w, h, text, fontSize, bold
    }
    elements.push(el)
    selectedId.value = el.id
  }

  function addSticker(stickerId) {
    const size = stickerId && stickerId.startsWith('emoji_') ? 100 : 120
    const off = (addOffset++ % 5) * 25
    const el = {
      id: genId(), type: 'sticker',
      x: CANVAS_W / 2 + off, y: CANVAS_H / 2 + off,
      w: size, h: size, stickerId
    }
    elements.push(el)
    selectedId.value = el.id
  }

  function addSketch(paths, lineWidth = 3) {
    if (!paths || paths.length === 0) return
    // Calculate bounding box from all path points (absolute coords)
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const stroke of paths) {
      for (const pt of stroke) {
        if (pt.x < minX) minX = pt.x
        if (pt.y < minY) minY = pt.y
        if (pt.x > maxX) maxX = pt.x
        if (pt.y > maxY) maxY = pt.y
      }
    }
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const w = Math.max(40, maxX - minX + lineWidth * 2)
    const h = Math.max(40, maxY - minY + lineWidth * 2)
    // Convert absolute path coords to relative (offset by element center)
    const relPaths = paths.map(stroke =>
      stroke.map(pt => ({ x: pt.x - cx, y: pt.y - cy }))
    )
    const el = {
      id: genId(), type: 'sketch',
      x: cx, y: cy, w, h,
      paths: relPaths, lineWidth
    }
    elements.push(el)
    selectedId.value = el.id
  }

  function removeElement(id) {
    const idx = elements.findIndex(e => e.id === id)
    if (idx !== -1) elements.splice(idx, 1)
    if (selectedId.value === id) selectedId.value = null
  }

  function removeSelected() {
    if (selectedId.value) removeElement(selectedId.value)
  }

  // ---- Transform ----
  function moveElement(id, dx, dy) {
    const el = elements.find(e => e.id === id)
    if (!el) return
    el.x += dx
    el.y += dy
  }

  function resizeElement(id, dw, dh) {
    const el = elements.find(e => e.id === id)
    if (!el) return
    el.w = Math.max(20, Math.min(CANVAS_W, el.w + dw))
    el.h = Math.max(20, Math.min(CANVAS_H, el.h + dh))
  }

  function moveUp(id) {
    const idx = elements.findIndex(e => e.id === id)
    if (idx < elements.length - 1) {
      const tmp = elements[idx]
      elements.splice(idx, 1)
      elements.splice(idx + 1, 0, tmp)
    }
  }

  function moveDown(id) {
    const idx = elements.findIndex(e => e.id === id)
    if (idx > 0) {
      const tmp = elements[idx]
      elements.splice(idx, 1)
      elements.splice(idx - 1, 0, tmp)
    }
  }

  function clearAll() {
    elements.length = 0
    selectedId.value = null
  }

  // ---- Hit test (find element at a point) ----
  function hitTest(px, py) {
    // Collect all matching elements, prefer smallest one at top layer
    let best = null
    let bestArea = Infinity
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i]
      const halfW = el.w / 2
      const halfH = el.h / 2
      if (px >= el.x - halfW && px <= el.x + halfW &&
          py >= el.y - halfH && py <= el.y + halfH) {
        const area = el.w * el.h
        // Prefer significantly smaller elements (sticker vs full-canvas image)
        if (best === null || area < bestArea * 0.7 || (i === elements.length - 1 && area < bestArea)) {
          best = el
          bestArea = area
        }
      }
    }
    return best
  }

  // ---- Canvas touch handlers ----
  let dragMode = null   // 'move' | 'resize'
  let dragStart = null
  let resizeCorner = null  // Which corner: 'tl'|'tr'|'bl'|'br'

  // Check if point is near a corner handle (within 20px)
  function hitHandle(px, py, el) {
    const hw = el.w / 2, hh = el.h / 2
    const hs = 20  // Handle hit radius
    const corners = [
      { id: 'tl', x: el.x - hw, y: el.y - hh },
      { id: 'tr', x: el.x + hw, y: el.y - hh },
      { id: 'bl', x: el.x - hw, y: el.y + hh },
      { id: 'br', x: el.x + hw, y: el.y + hh },
    ]
    for (const c of corners) {
      if (Math.abs(px - c.x) < hs && Math.abs(py - c.y) < hs) return c.id
    }
    return null
  }

  function toCanvasCoords(clientX, clientY, canvasRect, canvasHeight = CANVAS_H) {
    if (!canvasRect || !canvasRect.width) return { x: CANVAS_W / 2, y: canvasHeight / 2 }
    const scaleX = CANVAS_W / canvasRect.width
    const scaleY = canvasHeight / (canvasRect.height || canvasHeight)
    return {
      x: Math.max(0, Math.min(CANVAS_W, (clientX - canvasRect.left) * scaleX)),
      y: Math.max(0, Math.min(canvasHeight, (clientY - canvasRect.top) * scaleY))
    }
  }

  function onTouchStart(clientX, clientY, canvasRect, canvasHeight) {
    const pt = toCanvasCoords(clientX, clientY, canvasRect, canvasHeight)

    // First check: is there a selected element with a handle hit?
    const sel = getSelected()
    if (sel) {
      const corner = hitHandle(pt.x, pt.y, sel)
      if (corner) {
        dragMode = 'resize'
        resizeCorner = corner
        dragStart = { x: pt.x, y: pt.y, elX: sel.x, elY: sel.y, w: sel.w, h: sel.h }
        // Snapshot original paths for sketch elements (avoid cumulative scaling)
        if (sel.type === 'sketch' && sel.paths) {
          dragStart.origPaths = sel.paths.map(stroke =>
            stroke.map(pt => ({ x: pt.x, y: pt.y }))
          )
        }
        return
      }
    }

    // Second: hit test for all elements
    const hit = hitTest(pt.x, pt.y)

    if (hit) {
      selectElement(hit.id)
      dragMode = 'move'
      dragStart = { x: pt.x, y: pt.y, elX: hit.x, elY: hit.y }
    } else {
      deselectAll()
      dragMode = null
    }
  }

  function onTouchMove(clientX, clientY, canvasRect, canvasHeight = CANVAS_H) {
    if (dragMode === 'resize' && dragStart) {
      const pt = toCanvasCoords(clientX, clientY, canvasRect, canvasHeight)
      const el = getSelected()
      if (!el) return
      const dx = pt.x - dragStart.x
      const dy = pt.y - dragStart.y
      const maxH = canvasHeight

      if (resizeCorner === 'br') {
        el.w = Math.max(20, Math.min(CANVAS_W, dragStart.w + dx * 2))
        el.h = Math.max(20, Math.min(maxH, dragStart.h + dy * 2))
      } else if (resizeCorner === 'tr') {
        el.w = Math.max(20, Math.min(CANVAS_W, dragStart.w + dx * 2))
        el.h = Math.max(20, Math.min(maxH, dragStart.h - dy * 2))
        el.y = dragStart.elY + dy
      } else if (resizeCorner === 'bl') {
        el.w = Math.max(20, Math.min(CANVAS_W, dragStart.w - dx * 2))
        el.h = Math.max(20, Math.min(maxH, dragStart.h + dy * 2))
        el.x = dragStart.elX + dx
      } else if (resizeCorner === 'tl') {
        el.w = Math.max(20, Math.min(CANVAS_W, dragStart.w - dx * 2))
        el.h = Math.max(20, Math.min(maxH, dragStart.h - dy * 2))
        el.x = dragStart.elX + dx
        el.y = dragStart.elY + dy
      }
      // Scale sketch paths from original snapshot (not cumulatively)
      if (el.type === 'sketch' && dragStart.origPaths && dragStart.w > 0 && dragStart.h > 0) {
        const sx = el.w / dragStart.w
        const sy = el.h / dragStart.h
        el.paths = dragStart.origPaths.map(stroke =>
          stroke.map(pt => ({ x: pt.x * sx, y: pt.y * sy }))
        )
      }
      return
    }

    if (dragMode === 'move') {
      const pt = toCanvasCoords(clientX, clientY, canvasRect, canvasHeight)
      const el = elements.find(e => e.id === selectedId.value)
      if (!el || !dragStart) return
      el.x = dragStart.elX + (pt.x - dragStart.x)
      el.y = dragStart.elY + (pt.y - dragStart.y)
    }
  }

  function onTouchEnd() {
    dragMode = null
    dragStart = null
    resizeCorner = null
  }

  return {
    elements, selectedId, CANVAS_W, CANVAS_H,
    selectElement, deselectAll, getSelected,
    addImage, addText, addSticker, addSketch,
    removeElement, removeSelected, clearAll,
    moveUp, moveDown, hitTest,
    onTouchStart, onTouchMove, onTouchEnd
  }
}
