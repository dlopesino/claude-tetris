'use strict'

const COLS = 10
const ROWS = 20
const BLOCK = 30

// ---- Skins: paleta + función de dibujo por tema visual ----
function roundRectPath(context, x, y, w, h, r) {
  context.beginPath()
  context.moveTo(x + r, y)
  context.arcTo(x + w, y, x + w, y + h, r)
  context.arcTo(x + w, y + h, x, y + h, r)
  context.arcTo(x, y + h, x, y, r)
  context.arcTo(x, y, x + w, y, r)
  context.closePath()
}

function drawRetro(context, x, y, size, color) {
  context.fillStyle = color
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2)
  context.fillStyle = 'rgba(255,255,255,0.12)'
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4)
}

function drawNeon(context, x, y, size, color) {
  const px = x * size + 3
  const py = y * size + 3
  const s = size - 6
  context.shadowColor = color
  context.shadowBlur = 12
  context.fillStyle = 'rgba(0,0,0,0.85)'
  context.fillRect(px, py, s, s)
  context.strokeStyle = color
  context.lineWidth = 2
  context.strokeRect(px, py, s, s)
  context.shadowBlur = 0
  context.fillStyle = color
  context.globalAlpha *= 0.35
  context.fillRect(px + 3, py + 3, s - 6, s - 6)
}

function drawPastel(context, x, y, size, color) {
  const px = x * size + 2
  const py = y * size + 2
  const s = size - 4
  roundRectPath(context, px, py, s, s, size * 0.28)
  context.fillStyle = color
  context.fill()
  context.strokeStyle = 'rgba(255,255,255,0.7)'
  context.lineWidth = 2
  roundRectPath(context, px + 3, py + 3, s - 6, s * 0.4, size * 0.15)
  context.stroke()
}

function drawPixel(context, x, y, size, color) {
  const px = x * size
  const py = y * size
  const cell = Math.max(2, Math.round(size / 6))
  context.fillStyle = color
  context.fillRect(px + 1, py + 1, size - 2, size - 2)
  // textura: tablero de ajedrez sutil en tonos claro/oscuro
  const n = Math.floor((size - 2) / cell)
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if ((i + j) % 2) continue
      context.fillStyle = 'rgba(0,0,0,0.18)'
      context.fillRect(px + 1 + i * cell, py + 1 + j * cell, cell, cell)
    }
  }
  // bisel píxel
  context.fillStyle = 'rgba(255,255,255,0.55)'
  context.fillRect(px + 1, py + 1, size - 2, cell)
  context.fillRect(px + 1, py + 1, cell, size - 2)
  context.fillStyle = 'rgba(0,0,0,0.5)'
  context.fillRect(px + 1, py + size - 1 - cell, size - 2, cell)
  context.fillRect(px + size - 1 - cell, py + 1, cell, size - 2)
}

const SKINS = {
  retro: {
    name: 'Retro',
    colors: [null, '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#90caf9', '#ffb74d'],
    draw: drawRetro,
  },
  neon: {
    name: 'Neón',
    colors: [null, '#00fff2', '#fff200', '#d400ff', '#39ff14', '#ff073a', '#2d6bff', '#ff8c00'],
    draw: drawNeon,
    grid: '#1a1a24',
  },
  pastel: {
    name: 'Pastel',
    colors: [null, '#a8e6ef', '#fff1b8', '#d9b8f0', '#b8e6c1', '#f5b8b8', '#b8d4f5', '#fbd3a8'],
    draw: drawPastel,
  },
  pixel: {
    name: 'Pixel art',
    colors: [null, '#29b6f6', '#fdd835', '#ab47bc', '#66bb6a', '#ef5350', '#5c6bc0', '#ff9800'],
    draw: drawPixel,
  },
}
const SKIN_KEY = 'tetris-skin'
let currentSkin = 'retro'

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
let themeGridColor = gridColor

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

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return
  const skin = SKINS[currentSkin]
  context.save()
  context.globalAlpha = alpha ?? 1
  skin.draw(context, x, y, size, skin.colors[colorIndex])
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
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2)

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

function applyTheme(theme) {
  if (theme === 'light') document.documentElement.dataset.theme = 'light'
  else delete document.documentElement.dataset.theme
  themeGridColor =
    getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() ||
    themeGridColor
  gridColor = SKINS[currentSkin].grid || themeGridColor
  themeToggle.textContent = theme === 'light' ? '🌙 Modo oscuro' : '☀️ Modo claro'
  if (next) drawNext()
}

themeToggle.addEventListener('click', () => {
  const light = document.documentElement.dataset.theme !== 'light'
  applyTheme(light ? 'light' : 'dark')
  themeToggle.blur() // evita que Space reactive el botón
  if (paused || gameOver) draw()
})

function applySkin(name) {
  if (!SKINS[name]) name = 'retro'
  currentSkin = name
  document.documentElement.dataset.skin = name
  skinSelect.value = name
  gridColor = SKINS[name].grid || themeGridColor
  if (next) drawNext()
  if (board && (paused || gameOver)) draw()
}

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value)
  try {
    localStorage.setItem(SKIN_KEY, currentSkin)
  } catch (e) {}
  skinSelect.blur() // evita que Space reactive el selector
})

let savedSkin = null
try {
  savedSkin = localStorage.getItem(SKIN_KEY)
} catch (e) {}

skinSelect.innerHTML = Object.entries(SKINS)
  .map(([id, s]) => `<option value="${id}">${s.name}</option>`)
  .join('')

applyTheme('dark')
applySkin(savedSkin)

init()
