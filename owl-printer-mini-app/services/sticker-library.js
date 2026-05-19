/**
 * Built-in sticker library for the canvas editor.
 * Stickers are rendered via canvas drawing commands (black shapes on white).
 */

const SIZE = 80

/**
 * Render a sticker to a canvas context at given position/size.
 * @param {CanvasContext} ctx
 * @param {string} stickerId
 * @param {number} x - center X
 * @param {number} y - center Y
 * @param {number} w - width
 * @param {number} h - height
 */
export function drawSticker(ctx, stickerId, x, y, w, h) {
  const cx = x
  const cy = y
  const r = Math.min(w, h) / 2

  ctx.save()
  ctx.setFillStyle('#000000')
  ctx.setStrokeStyle('#000000')
  ctx.setLineWidth(2)

  switch (stickerId) {
    case 'heart':
      ctx.translate(cx - r * 0.9, cy - r * 0.4)
      ctx.scale(r / 40, r / 40)
      drawHeartPath(ctx); ctx.fill()
      break
    case 'star':
      ctx.translate(cx, cy)
      ctx.scale(r / 50, r / 50)
      drawStarPath(ctx); ctx.fill()
      break
    case 'arrow':
      ctx.translate(cx, cy)
      ctx.rotate(0)
      ctx.beginPath()
      ctx.moveTo(-w/2, -h/4); ctx.lineTo(w/4, -h/4)
      ctx.lineTo(w/4, -h/2); ctx.lineTo(w/2, 0)
      ctx.lineTo(w/4, h/2); ctx.lineTo(w/4, h/4)
      ctx.lineTo(-w/2, h/4); ctx.closePath()
      ctx.fill()
      break
    case 'circle':
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2); ctx.fill()
      break
    case 'rect':
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h)
      break
    case 'frame':
      ctx.setLineWidth(4)
      ctx.strokeRect(cx - w/2 + 4, cy - h/2 + 4, w - 8, h - 8)
      break
    case 'line_h':
      ctx.setLineWidth(4)
      ctx.beginPath(); ctx.moveTo(cx - w/2, cy); ctx.lineTo(cx + w/2, cy); ctx.stroke()
      break
    case 'banner':
      ctx.fillRect(cx - w/2, cy - h/4, w, h/2)
      ctx.setFillStyle('#ffffff')
      ctx.setFontSize(14)
      ctx.setTextAlign('center')
      ctx.fillText('OWL', cx, cy + 5)
      ctx.setTextAlign('left')
      break
    case 'corner_tl':
      ctx.setLineWidth(3)
      ctx.beginPath(); ctx.moveTo(cx - w/2, cy + h/2); ctx.lineTo(cx - w/2, cy - h/2 + 10)
      ctx.lineTo(cx - w/2, cy - h/2); ctx.lineTo(cx - w/2 + 10, cy - h/2); ctx.stroke()
      break
    case 'corner_tr':
      ctx.setLineWidth(3)
      ctx.beginPath(); ctx.moveTo(cx + w/2, cy + h/2); ctx.lineTo(cx + w/2, cy - h/2 + 10)
      ctx.lineTo(cx + w/2, cy - h/2); ctx.lineTo(cx + w/2 - 10, cy - h/2); ctx.stroke()
      break
    case 'corner_bl':
      ctx.setLineWidth(3)
      ctx.beginPath(); ctx.moveTo(cx - w/2, cy - h/2); ctx.lineTo(cx - w/2, cy + h/2 - 10)
      ctx.lineTo(cx - w/2, cy + h/2); ctx.lineTo(cx - w/2 + 10, cy + h/2); ctx.stroke()
      break
    case 'corner_br':
      ctx.setLineWidth(3)
      ctx.beginPath(); ctx.moveTo(cx + w/2, cy - h/2); ctx.lineTo(cx + w/2, cy + h/2 - 10)
      ctx.lineTo(cx + w/2, cy + h/2); ctx.lineTo(cx + w/2 - 10, cy + h/2); ctx.stroke()
      break
    case 'dot_grid':
      ctx.setFillStyle('#000000')
      for (let dx = -w/2; dx <= w/2; dx += 10) {
        for (let dy = -h/2; dy <= h/2; dy += 10) {
          ctx.fillRect(cx + dx - 1, cy + dy - 1, 2, 2)
        }
      }
      break
  }

  ctx.restore()
}

function drawHeartPath(ctx) {
  ctx.beginPath()
  ctx.moveTo(0, 15)
  ctx.bezierCurveTo(0, 0, -20, -20, -20, -35)
  ctx.bezierCurveTo(-20, -55, 0, -75, 0, -75)
  ctx.bezierCurveTo(0, -75, 20, -55, 20, -35)
  ctx.bezierCurveTo(20, -20, 0, 0, 0, 15)
}

function drawStarPath(ctx) {
  const spikes = 5, outerR = 50, innerR = 20
  let rot = Math.PI / 2 * 3, step = Math.PI / spikes
  ctx.beginPath()
  ctx.moveTo(0, -outerR)
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(Math.cos(rot) * outerR, Math.sin(rot) * outerR)
    rot += step
    ctx.lineTo(Math.cos(rot) * innerR, Math.sin(rot) * innerR)
    rot += step
  }
  ctx.closePath()
}

/**
 * Sticker categories for the picker UI.
 */
export const stickerCategories = [
  {
    name: '形状',
    items: [
      { id: 'circle', label: '●', desc: '圆形' },
      { id: 'rect', label: '■', desc: '矩形' },
      { id: 'frame', label: '▣', desc: '边框' },
      { id: 'line_h', label: '—', desc: '横线' },
      { id: 'dot_grid', label: '⊡', desc: '点阵' },
    ]
  },
  {
    name: '装饰',
    items: [
      { id: 'heart', label: '♥', desc: '爱心' },
      { id: 'star', label: '★', desc: '星形' },
      { id: 'arrow', label: '➤', desc: '箭头' },
      { id: 'banner', label: 'OWL', desc: '标签' },
    ]
  },
  {
    name: '边角',
    items: [
      { id: 'corner_tl', label: '◸', desc: '左上角' },
      { id: 'corner_tr', label: '◹', desc: '右上角' },
      { id: 'corner_bl', label: '◿', desc: '左下角' },
      { id: 'corner_br', label: '◺', desc: '右下角' },
    ]
  },
  {
    name: '表情',
    items: [
      { id: 'emoji_smile', emoji: '😊', desc: '微笑' },
      { id: 'emoji_heart', emoji: '❤', desc: '红心' },
      { id: 'emoji_star', emoji: '⭐', desc: '星星' },
      { id: 'emoji_cat', emoji: '🐱', desc: '猫咪' },
      { id: 'emoji_dog', emoji: '🐶', desc: '小狗' },
      { id: 'emoji_flower', emoji: '🌸', desc: '花朵' },
      { id: 'emoji_sun', emoji: '☀', desc: '太阳' },
      { id: 'emoji_moon', emoji: '🌙', desc: '月亮' },
      { id: 'emoji_tree', emoji: '🌲', desc: '树' },
      { id: 'emoji_gift', emoji: '🎁', desc: '礼物' },
      { id: 'emoji_crown', emoji: '👑', desc: '皇冠' },
      { id: 'emoji_ribbon', emoji: '🎀', desc: '蝴蝶结' },
    ]
  }
]
