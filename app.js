import config from './config.js'
import layout from './layout.js'

const canvas = document.querySelector('canvas')
const area = canvas.parentElement
const ctx = canvas.getContext('2d')
const words = layout.filter((_, i) => i < 57 || (i * 37 % 73) / 73 < config.density)
const clamp = x => Math.max(0, Math.min(1, x))
let tg, slots, start, frame, pausedAt

function resize() {
  const inset = side => (tg?.safeAreaInset?.[side] || 0) + (tg?.contentSafeAreaInset?.[side] || 0)
  const left = Math.max(0, inset('left') - area.offsetLeft)
  const top = Math.max(0, inset('top') - area.offsetTop)
  const width = area.clientWidth - left - Math.max(0, inset('right') - (innerWidth - area.offsetLeft - area.clientWidth))
  const height = area.clientHeight - top - Math.max(0, inset('bottom') - (innerHeight - area.offsetTop - area.clientHeight))
  const size = Math.max(1, Math.min(width, height * 720 / 580) * clamp(config.scale))
  const ratio = Math.min(devicePixelRatio || 1, navigator.hardwareConcurrency <= 4 ? 2 : 3)
  canvas.width = Math.min(1920, Math.ceil(size * ratio))
  canvas.height = Math.ceil(canvas.width * 580 / 720)
  canvas.style.width = size + 'px'
  canvas.style.height = size * 580 / 720 + 'px'
  canvas.style.left = left + (width - size) / 2 + 'px'
  canvas.style.top = top + (height - size * 580 / 720) / 2 + 'px'
  const unit = canvas.width / 720
  ctx.scale(unit, unit)
  ctx.font = 'bold 100px Arial, sans-serif'
  slots = words.map(([row, x, w, key]) => {
    const text = config.phrases[key] || ''
    const m = ctx.measureText(text)
    const ink = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
    const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
    const sx = Math.min(w / ink, config.fontSize / 85)
    const sy = Math.min(19 / h, config.fontSize / 90, Math.max(config.fontSize / 130, sx))
    return {text, x, y: 15 + row * 25, w, sx, sy,
      dx: m.actualBoundingBoxLeft - ink / 2, dy: m.actualBoundingBoxAscent - h / 2}
  })
}

function connect() {
  const app = window.Telegram?.WebApp
  if (!app || app.platform === 'unknown' || tg) return
  tg = app
  for (const event of ['viewportChanged','safeAreaChanged','contentSafeAreaChanged','fullscreenChanged'])
    tg.onEvent(event, resize)
  if (tg.isVersionAtLeast('6.1')) tg.setBackgroundColor('#000000')
  if (tg.isVersionAtLeast('6.9')) tg.setHeaderColor('#000000')
  if (tg.isVersionAtLeast('7.10')) tg.setBottomBarColor('#000000')
  tg.ready()
  tg.expand()
  const param = tg.initDataUnsafe.start_param || new URLSearchParams(location.search).get('tgWebAppStartParam')
  const share = /^share_([A-Za-z0-9_-]{1,256})$/.exec(param)
  if (share && tg.isVersionAtLeast('8.0')) {
    const button = tg.MainButton
    button.setText('Выбрать чат').show()
    button.onClick(() => {
      button.disable()
      tg.shareMessage(share[1], sent => {
        button.enable()
        if (sent) tg.close()
      })
    })
  } else if (tg.isVersionAtLeast('8.0') && !tg.isFullscreen) tg.requestFullscreen()
  resize()
}
resize()
new ResizeObserver(resize).observe(area)
window.addEventListener('resize', resize)
document.querySelector('script[async]').addEventListener('load', connect)
connect()

function draw(slot, alpha, light) {
  if (slot.alpha === alpha && slot.light === light) return
  slot.alpha = alpha
  slot.light = light
  const {x,y,w,sx,sy,dx,dy,text} = slot
  ctx.clearRect(x-w/2-2, y-12, w+4, 24)
  if (!alpha || !text) return
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(sx,sy)
  ctx.globalAlpha = alpha
  ctx.fillStyle = config.red
  ctx.fillText(text,dx,dy)
  if (light) {
    ctx.globalAlpha = alpha * light
    ctx.fillStyle = config.flash
    ctx.fillText(text,dx,dy)
  }
  ctx.restore()
}

function animate(now) {
  start ??= now
  const t = (now - start) / 1000 % (config.formation + 2.6)
  const step = config.formation / slots.length
  const pulse = (t - config.formation - 0.5) * config.flashHz
  canvas.style.opacity = clamp((config.formation + 2.55 - t) / 0.8)
  for (let i = 0; i < slots.length; i++) {
    const age = t - i * step
    const wave = clamp(1 - Math.abs(age / step - 4) / 3.5)
    const blink = pulse >= 0 && Math.floor(pulse) * 47 % slots.length === i
      ? Math.sin(Math.PI * (pulse % 1)) : 0
    draw(slots[i], clamp(age / (step * 2)), Math.max(wave, blink))
  }
  frame = requestAnimationFrame(animate)
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pausedAt = performance.now()
    cancelAnimationFrame(frame)
  } else {
    if (start != null && pausedAt != null) start += performance.now() - pausedAt
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(animate)
  }
})
frame = requestAnimationFrame(animate)
