'use strict'

const COLS = 10
const ROWS = 20
const BLOCK = 30

const PIECES = [
  null,
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
]

const LINE_SCORES = [0, 100, 300, 500, 800]

// ---- Skins ----
// Cada skin define su paleta (índices 1–7: I, O, T, S, Z, J, L) y cómo pintar
// un bloque y su pieza fantasma en el cuadrado (x, y, size) en píxeles.
// El estado del canvas lo restaura drawBlock.
function roundedRect(context, x, y, w, h, radius) {
  context.beginPath()
  context.moveTo(x + radius, y)
  context.arcTo(x + w, y, x + w, y + h, radius)
  context.arcTo(x + w, y + h, x, y + h, radius)
  context.arcTo(x, y + h, x, y, radius)
  context.arcTo(x, y, x + w, y, radius)
  context.closePath()
}

function drawRetroBlock(context, x, y, size, color) {
  context.fillStyle = color
  context.fillRect(x + 1, y + 1, size - 2, size - 2)
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)'
  context.fillRect(x + 1, y + 1, size - 2, 4)
}

function drawNeonBlock(context, x, y, size, color) {
  context.shadowColor = color
  context.shadowBlur = 14
  context.strokeStyle = color
  context.lineWidth = 2
  context.strokeRect(x + 3, y + 3, size - 6, size - 6)
  context.shadowBlur = 0
  context.globalAlpha *= 0.35
  context.fillStyle = color
  context.fillRect(x + 4, y + 4, size - 8, size - 8)
}

function drawNeonGhost(context, x, y, size, color) {
  context.globalAlpha = 0.8
  context.shadowColor = color
  context.shadowBlur = 6
  context.strokeStyle = color
  context.lineWidth = 1
  context.strokeRect(x + 3.5, y + 3.5, size - 7, size - 7)
}

function drawPastelBlock(context, x, y, size, color) {
  roundedRect(context, x + 1.5, y + 1.5, size - 3, size - 3, size * 0.28)
  context.fillStyle = color
  context.fill()
  context.strokeStyle = 'rgba(90,60,100,0.18)'
  context.lineWidth = 1
  context.stroke()
  roundedRect(context, x + 5, y + 4, size - 10, size * 0.22, size * 0.11)
  context.fillStyle = 'rgba(255,255,255,0.45)'
  context.fill()
}

function drawPastelGhost(context, x, y, size, color) {
  roundedRect(context, x + 2.5, y + 2.5, size - 5, size - 5, size * 0.25)
  context.globalAlpha = 0.3
  context.fillStyle = color
  context.fill()
  context.globalAlpha = 1
  context.strokeStyle = color
  context.lineWidth = 2
  context.stroke()
  context.strokeStyle = 'rgba(90,60,100,0.25)'
  context.stroke()
}

// Textura 7×7 sobre el bloque: l = luz, d = sombra, . = color base
const PIXEL_TEXTURE = [
  'llllll.',
  'l.....d',
  'l.ll..d',
  'l.l...d',
  'l...d.d',
  'l..dd.d',
  '.dddddd',
]
const PIXEL_SHADES = { l: 'rgba(255,255,255,0.45)', d: 'rgba(0,0,0,0.32)' }

function drawPixelBlock(context, x, y, size, color) {
  const unit = (size - 2) / PIXEL_TEXTURE.length
  context.fillStyle = color
  context.fillRect(x + 1, y + 1, size - 2, size - 2)
  PIXEL_TEXTURE.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const shade = PIXEL_SHADES[row[c]]
      if (!shade) continue
      context.fillStyle = shade
      context.fillRect(x + 1 + c * unit, y + 1 + r * unit, unit, unit)
    }
  })
}

// fantasma por defecto: el propio bloque semitransparente
function translucentGhost(block, alpha = 0.2) {
  return (context, x, y, size, color) => {
    context.globalAlpha = alpha
    block(context, x, y, size, color)
  }
}

const SKINS = {
  retro: {
    colors: [null, '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#90caf9', '#ffb74d'],
    block: drawRetroBlock,
    ghost: translucentGhost(drawRetroBlock),
  },
  neon: {
    colors: [null, '#00f6ff', '#fff200', '#d94cff', '#39ff14', '#ff2d55', '#3d7bff', '#ff9500'],
    block: drawNeonBlock,
    ghost: drawNeonGhost,
  },
  pastel: {
    colors: [null, '#a8e6e8', '#fde9a6', '#d9bdf0', '#bfe8bd', '#f7b7b7', '#b9d3f7', '#fcd0a8'],
    block: drawPastelBlock,
    ghost: drawPastelGhost,
  },
  pixel: {
    colors: [null, '#29adff', '#ffcd1f', '#a0459b', '#00b543', '#e8384f', '#5a6ee0', '#f77f00'],
    block: drawPixelBlock,
    ghost: translucentGhost(drawPixelBlock, 0.3),
  },
}

const DEFAULT_SKIN = 'retro'
const SKIN_STORAGE_KEY = 'tetris-skin'

const canvas = document.getElementById('board')
const ctx = canvas.getContext('2d')
const nextCanvas = document.getElementById('next-canvas')
const nextCtx = nextCanvas.getContext('2d')
const scoreEl = document.getElementById('score')
const linesEl = document.getElementById('lines')
const levelEl = document.getElementById('level')
const overlay = document.getElementById('overlay')
const overlayTitle = document.getElementById('overlay-title')
const overlayScore = document.getElementById('overlay-score')
const restartBtn = document.getElementById('restart-btn')
const themeToggle = document.getElementById('theme-toggle')
const skinSelect = document.getElementById('skin-select')

let gridColor = '#22222e'
let skin = SKINS[DEFAULT_SKIN]

let board,
  current,
  next,
  score,
  lines,
  level,
  paused,
  gameOver,
  lastTime,
  dropAccum,
  dropInterval,
  animId

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0))
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1
  const shape = PIECES[type].map((row) => [...row])
  return {
    type,
    shape,
    x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
    y: 0,
  }
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue
      const nx = ox + c
      const ny = oy + r
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true
      if (ny >= 0 && board[ny][nx]) return true
    }
  }
  return false
}

function rotateCW(shape) {
  const rows = shape.length,
    cols = shape[0].length
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0))
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c]
  return result
}

function tryRotate() {
  const rotated = rotateCW(current.shape)
  const kicks = [0, -1, 1, -2, 2]
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated
      current.x += kick
      return
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c]
}

function clearLines() {
  let cleared = 0
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every((v) => v !== 0)) {
      board.splice(r, 1)
      board.unshift(new Array(COLS).fill(0))
      cleared++
      r++
    }
  }
  if (cleared) {
    lines += cleared
    score += (LINE_SCORES[cleared] || 0) * level
    level = Math.floor(lines / 10) + 1
    dropInterval = Math.max(100, 1000 - (level - 1) * 90)
    updateHUD()
  }
}

function ghostY() {
  let gy = current.y
  while (!collide(current.shape, current.x, gy + 1)) gy++
  return gy
}

function hardDrop() {
  const gy = ghostY()
  score += (gy - current.y) * 2
  current.y = gy
  lockPiece()
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++
    score += 1
    updateHUD()
  } else {
    lockPiece()
  }
}

function lockPiece() {
  merge()
  clearLines()
  spawn()
}

function spawn() {
  current = next
  next = randomPiece()
  if (collide(current.shape, current.x, current.y)) {
    endGame()
  }
  drawNext()
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString()
  linesEl.textContent = lines
  levelEl.textContent = level
}

function drawBlock(context, x, y, colorIndex, size, ghost = false) {
  if (!colorIndex) return
  const paint = ghost ? skin.ghost : skin.block
  context.save() // evita que alpha, sombra, etc. se filtren a otros dibujos
  paint(context, x * size, y * size, size, skin.colors[colorIndex])
  context.restore()
}

function drawGrid() {
  ctx.strokeStyle = gridColor
  ctx.lineWidth = 0.5
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath()
    ctx.moveTo(c * BLOCK, 0)
    ctx.lineTo(c * BLOCK, ROWS * BLOCK)
    ctx.stroke()
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath()
    ctx.moveTo(0, r * BLOCK)
    ctx.lineTo(COLS * BLOCK, r * BLOCK)
    ctx.stroke()
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  drawGrid()

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) drawBlock(ctx, c, r, board[r][c], BLOCK)

  // tras Game Over solo se muestra el tablero (la pieza nueva colisiona)
  if (gameOver) return

  // ghost
  const gy = ghostY()
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, true)

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK)
}

function drawNext() {
  const NB = 30
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height)
  const shape = next.shape
  const offX = Math.floor((4 - shape[0].length) / 2)
  const offY = Math.floor((4 - shape.length) / 2)
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB)
}

function endGame() {
  gameOver = true
  cancelAnimationFrame(animId)
  overlayTitle.textContent = 'GAME OVER'
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`
  overlay.classList.remove('hidden')
  draw()
}

function togglePause() {
  if (gameOver) return
  paused = !paused
  if (!paused) {
    overlay.classList.add('hidden')
    lastTime = performance.now()
    loop(lastTime)
  } else {
    cancelAnimationFrame(animId)
    overlayTitle.textContent = 'PAUSA'
    overlayScore.textContent = ''
    overlay.classList.remove('hidden')
  }
}

function loop(ts) {
  const dt = ts - lastTime
  lastTime = ts
  dropAccum += dt
  if (dropAccum >= dropInterval) {
    dropAccum = 0
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++
    } else {
      lockPiece()
      // Game Over: no re-armar el loop (endGame ya dibujó el frame final)
      if (gameOver) return
    }
  }
  draw()
  animId = requestAnimationFrame(loop)
}

function init() {
  board = createBoard()
  score = 0
  lines = 0
  level = 1
  paused = false
  gameOver = false
  dropInterval = 1000
  dropAccum = 0
  lastTime = performance.now()
  next = randomPiece()
  spawn()
  updateHUD()
  overlay.classList.add('hidden')
  cancelAnimationFrame(animId)
  animId = requestAnimationFrame(loop)
}

function handleAction(action) {
  if (action === 'pause') {
    togglePause()
    return
  }
  if (paused || gameOver) return
  switch (action) {
    case 'left':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--
      break
    case 'right':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++
      break
    case 'soft':
      softDrop()
      break
    case 'rotate':
      tryRotate()
      break
    case 'hard':
      hardDrop()
      break
  }
  updateHUD()
}

const KEY_ACTIONS = {
  KeyP: 'pause',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowDown: 'soft',
  ArrowUp: 'rotate',
  KeyX: 'rotate',
  Space: 'hard',
}

document.addEventListener('keydown', (e) => {
  const action = KEY_ACTIONS[e.code]
  if (!action) return
  if (e.target === skinSelect) {
    // las teclas del juego no deben cambiar de skin
    e.preventDefault()
    skinSelect.blur()
  }
  if (e.code === 'Space') e.preventDefault()
  handleAction(action)
})

// ---- Controles táctiles (mobile) ----
const REPEAT_ACTIONS = new Set(['left', 'right', 'soft'])
let repeatDelay, repeatTimer

function stopRepeat() {
  clearTimeout(repeatDelay)
  clearInterval(repeatTimer)
}

document.querySelectorAll('.touch-controls [data-action]').forEach((btn) => {
  const action = btn.dataset.action
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    stopRepeat()
    handleAction(action)
    if (REPEAT_ACTIONS.has(action)) {
      repeatDelay = setTimeout(() => {
        repeatTimer = setInterval(() => handleAction(action), 90)
      }, 250)
    }
  })
  ;['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
    btn.addEventListener(ev, stopRepeat)
  )
})

restartBtn.addEventListener('click', init)

// Relee los colores CSS y repinta ambos canvas (también en pausa o Game Over)
function refreshCanvases() {
  gridColor =
    getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() ||
    gridColor
  if (!board) return // aún no ha empezado la partida
  draw()
  drawNext()
}

function applyTheme(theme) {
  if (theme === 'light') document.documentElement.dataset.theme = 'light'
  else delete document.documentElement.dataset.theme
  themeToggle.textContent = theme === 'light' ? '🌙 Modo oscuro' : '☀️ Modo claro'
  refreshCanvases()
}

themeToggle.addEventListener('click', () => {
  const light = document.documentElement.dataset.theme !== 'light'
  applyTheme(light ? 'light' : 'dark')
  themeToggle.blur() // evita que Space reactive el botón
})

// localStorage puede no estar disponible (modo privado, cookies bloqueadas…)
function loadSkin() {
  try {
    return localStorage.getItem(SKIN_STORAGE_KEY)
  } catch {
    return null
  }
}

function saveSkin(name) {
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, name)
  } catch {
    // sin almacenamiento la preferencia solo dura esta sesión
  }
}

function applySkin(name) {
  const valid = Object.prototype.hasOwnProperty.call(SKINS, name) ? name : DEFAULT_SKIN
  skin = SKINS[valid]
  document.documentElement.dataset.skin = valid
  skinSelect.value = valid
  refreshCanvases()
}

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value)
  saveSkin(skinSelect.value)
  skinSelect.blur() // devuelve el teclado al juego
})

applyTheme('dark')
applySkin(loadSkin())

init()
