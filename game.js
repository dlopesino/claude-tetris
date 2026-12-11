'use strict'

const COLS = 10
const ROWS = 20
const BLOCK = 30

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - azul pálido
  '#ffb74d', // L - orange
]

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
const playBtn = document.getElementById('play-btn')
const nameForm = document.getElementById('name-form')
const nameInput = document.getElementById('name-input')
const recordsBox = document.getElementById('records-box')
const recordsBody = document.getElementById('records-body')
const recordsStats = document.getElementById('records-stats')
const resetRecordsBtn = document.getElementById('reset-records-btn')

const RECORDS_KEY = 'tetris-records'
const MAX_RECORDS = 5
const skinSelect = document.getElementById('skin-select')
const pauseMenu = document.getElementById('pause-menu')
const pauseExtra = document.getElementById('pause-extra')
const resumeBtn = document.getElementById('resume-btn')
const controlsBtn = document.getElementById('controls-btn')
const controlsList = document.getElementById('controls-list')
const startLevelSelect = document.getElementById('start-level')

const MAX_START_LEVEL = 10
let startLevel = 1

let gridColor = '#22222e'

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
  animId,
  combo,
  bestCombo,
  pendingRecord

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

// ---- Récords (localStorage) ----
function loadRecords() {
  const empty = { top: [], bestCombo: 0, maxLines: 0 }
  try {
    const data = JSON.parse(localStorage.getItem(RECORDS_KEY))
    if (!data || !Array.isArray(data.top)) return empty
    return {
      top: data.top
        .filter((r) => r && Number.isFinite(r.puntos))
        .slice(0, MAX_RECORDS),
      bestCombo: Number(data.bestCombo) || 0,
      maxLines: Number(data.maxLines) || 0,
    }
  } catch (e) {
    return empty
  }
}

function saveRecords(data) {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(data))
  } catch (e) {
    // sin almacenamiento: el juego sigue funcionando
  }
}

function qualifies(points) {
  if (points <= 0) return false
  const top = loadRecords().top
  return top.length < MAX_RECORDS || points > top[top.length - 1].puntos
}

function renderRecords(highlight) {
  const data = loadRecords()
  recordsBody.textContent = ''
  if (!data.top.length) {
    const tr = recordsBody.insertRow()
    const td = tr.insertCell()
    td.colSpan = 6
    td.textContent = 'Aún no hay récords'
    td.style.textAlign = 'center'
  }
  data.top.forEach((r, i) => {
    const tr = recordsBody.insertRow()
    if (highlight && r.fecha === highlight.fecha && r.puntos === highlight.puntos)
      tr.className = 'current'
    const fecha = new Date(r.fecha)
    const cells = [
      i + 1,
      String(r.nombre ?? ''),
      Number(r.puntos).toLocaleString(),
      Number(r.lineas) || 0,
      Number(r.nivel) || 0,
      isNaN(fecha) ? '' : fecha.toLocaleDateString('es-ES'),
    ]
    cells.forEach((v) => {
      tr.insertCell().textContent = v
    })
  })
  recordsStats.textContent = `Mejor combo: ${data.bestCombo} · Máx. líneas: ${data.maxLines}`
  recordsBox.classList.remove('hidden')
}

function commitPending(rawName) {
  if (!pendingRecord) return null
  const entry = {
    nombre: (rawName || '').trim().slice(0, 12) || 'Anónimo',
    puntos: pendingRecord.puntos,
    lineas: pendingRecord.lineas,
    nivel: pendingRecord.nivel,
    fecha: new Date().toISOString(),
  }
  pendingRecord = null
  const data = loadRecords()
  data.top.push(entry)
  data.top.sort((a, b) => b.puntos - a.puntos)
  data.top = data.top.slice(0, MAX_RECORDS)
  saveRecords(data)
  nameForm.classList.add('hidden')
  return entry
}

function resetRecords() {
  if (!confirm('¿Borrar todos los récords?')) return
  try {
    localStorage.removeItem(RECORDS_KEY)
  } catch (e) {
    // ignorar
  }
  renderRecords()
}

function showStart() {
  overlayTitle.textContent = 'TETRIS'
  overlayScore.textContent = ''
  nameForm.classList.add('hidden')
  restartBtn.classList.add('hidden')
  playBtn.classList.remove('hidden')
  renderRecords()
  overlay.classList.remove('hidden')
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
    level = Math.max(startLevel, Math.floor(lines / 10) + 1)
    dropInterval = Math.max(100, 1000 - (level - 1) * 90)
    updateHUD()
  }
  return cleared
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
  if (clearLines()) {
    combo++
    if (combo > bestCombo) bestCombo = combo
  } else {
    combo = 0
  }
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

// ---- Skins ----
// Cada skin: { colors[], grid, bg, drawBlock(ctx,x,y,colorIndex,size,alpha) }
// grid/bg: null = usar el tema CSS; { dark, light } = color por tema.
function roundedRectPath(context, x, y, w, h, r) {
  context.beginPath()
  context.moveTo(x + r, y)
  context.arcTo(x + w, y, x + w, y + h, r)
  context.arcTo(x + w, y + h, x, y + h, r)
  context.arcTo(x, y + h, x, y, r)
  context.arcTo(x, y, x + w, y, r)
  context.closePath()
}

const SKINS = {
  retro: {
    label: 'Retro',
    colors: COLORS,
    grid: null,
    bg: null,
    drawBlock(context, x, y, colorIndex, size, alpha) {
      context.globalAlpha = alpha ?? 1
      context.fillStyle = this.colors[colorIndex]
      context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2)
      // highlight
      context.fillStyle = 'rgba(255,255,255,0.12)'
      context.fillRect(x * size + 1, y * size + 1, size - 2, 4)
      context.globalAlpha = 1
    },
  },
  neon: {
    label: 'Neon',
    colors: [
      null,
      '#00fff2',
      '#ffee00',
      '#d500f9',
      '#39ff14',
      '#ff1744',
      '#2979ff',
      '#ff9100',
    ],
    grid: { dark: '#1a1a24', light: '#1a1a24' },
    bg: { dark: '#05050a', light: '#05050a' },
    drawBlock(context, x, y, colorIndex, size, alpha) {
      const color = this.colors[colorIndex]
      context.save()
      context.globalAlpha = alpha ?? 1
      context.shadowColor = color
      context.shadowBlur = size * 0.5
      context.strokeStyle = color
      context.lineWidth = 2
      context.strokeRect(x * size + 3, y * size + 3, size - 6, size - 6)
      context.fillStyle = color
      context.globalAlpha = (alpha ?? 1) * 0.35
      context.fillRect(x * size + 3, y * size + 3, size - 6, size - 6)
      context.restore()
      // reset explícito por si el contexto quedó con sombra
      context.shadowBlur = 0
      context.shadowColor = 'transparent'
      context.globalAlpha = 1
    },
  },
  pastel: {
    label: 'Pastel',
    colors: [
      null,
      '#a8e6ef',
      '#fff3b0',
      '#d7b8f3',
      '#b9e8c0',
      '#f7b6b6',
      '#b5d3f7',
      '#fdd0a2',
    ],
    grid: { dark: '#2a2a3a', light: '#eceef4' },
    bg: { dark: '#232333', light: '#fdfbff' },
    drawBlock(context, x, y, colorIndex, size, alpha) {
      context.globalAlpha = alpha ?? 1
      context.fillStyle = this.colors[colorIndex]
      roundedRectPath(context, x * size + 2, y * size + 2, size - 4, size - 4, 7)
      context.fill()
      context.fillStyle = 'rgba(255,255,255,0.45)'
      roundedRectPath(context, x * size + 5, y * size + 5, size - 14, 4, 2)
      context.fill()
      context.globalAlpha = 1
    },
  },
  pixel: {
    label: 'Pixel art',
    colors: [
      null,
      '#2bb3c4',
      '#e6b800',
      '#9c3fb5',
      '#43a047',
      '#d32f2f',
      '#3f78d0',
      '#ef8a17',
    ],
    grid: null,
    bg: null,
    drawBlock(context, x, y, colorIndex, size, alpha) {
      const px = x * size
      const py = y * size
      const u = Math.max(2, Math.floor(size / 6)) // "píxel" de la textura
      context.globalAlpha = alpha ?? 1
      context.fillStyle = this.colors[colorIndex]
      context.fillRect(px + 1, py + 1, size - 2, size - 2)
      // textura: damero de píxeles claros y oscuros
      for (let i = 1; i * u < size - 2; i++) {
        for (let j = 1; j * u < size - 2; j++) {
          if ((i + j) % 2) continue
          context.fillStyle =
            (i + j) % 4 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)'
          context.fillRect(px + i * u, py + j * u, u, u)
        }
      }
      // bordes: luz arriba/izquierda, sombra abajo/derecha
      context.fillStyle = 'rgba(255,255,255,0.4)'
      context.fillRect(px + 1, py + 1, size - 2, u)
      context.fillRect(px + 1, py + 1, u, size - 2)
      context.fillStyle = 'rgba(0,0,0,0.4)'
      context.fillRect(px + 1, py + size - 1 - u, size - 2, u)
      context.fillRect(px + size - 1 - u, py + 1, u, size - 2)
      context.globalAlpha = 1
    },
  },
}

let currentSkin = 'retro'

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return
  SKINS[currentSkin].drawBlock(context, x, y, colorIndex, size, alpha)
}

function applySkin(name, persist) {
  if (!SKINS[name]) name = 'retro'
  currentSkin = name
  skinSelect.value = name
  if (persist) {
    try {
      localStorage.setItem('tetris-skin', name)
    } catch (e) {}
  }
  const skin = SKINS[name]
  const mode = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
  const cssGrid = getComputedStyle(document.documentElement)
    .getPropertyValue('--grid')
    .trim()
  gridColor = (skin.grid && skin.grid[mode]) || cssGrid || gridColor
  const bg = skin.bg ? skin.bg[mode] : ''
  canvas.style.background = bg
  nextCanvas.style.background = bg
  if (board) draw()
  if (next) drawNext()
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
  const data = loadRecords()
  if (bestCombo > data.bestCombo) data.bestCombo = bestCombo
  if (lines > data.maxLines) data.maxLines = lines
  saveRecords(data)
  pendingRecord = qualifies(score) ? { puntos: score, lineas: lines, nivel: level } : null
  pauseMenu.classList.add('hidden')
  pauseExtra.classList.add('hidden')
  playBtn.classList.add('hidden')
  restartBtn.classList.remove('hidden')
  renderRecords()
  if (pendingRecord) {
    nameForm.classList.remove('hidden')
    nameInput.value = ''
    if (!matchMedia('(pointer: coarse)').matches) nameInput.focus()
  } else {
    nameForm.classList.add('hidden')
  }
  overlay.classList.remove('hidden')
  draw()
}

function togglePause() {
  if (gameOver) return
  paused = !paused
  if (!paused) {
    overlay.classList.add('hidden')
    if (document.activeElement) document.activeElement.blur()
    dropAccum = 0
    lastTime = performance.now()
    loop(lastTime)
  } else {
    cancelAnimationFrame(animId)
    overlayTitle.textContent = 'PAUSA'
    overlayScore.textContent = ''
    recordsBox.classList.add('hidden')
    pauseMenu.classList.remove('hidden')
    pauseExtra.classList.remove('hidden')
    overlay.classList.remove('hidden')
    stopRepeat()
    resumeBtn.focus()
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
  level = startLevel
  paused = false
  gameOver = false
  combo = 0
  bestCombo = 0
  pendingRecord = null
  playBtn.classList.add('hidden')
  restartBtn.classList.remove('hidden')
  nameForm.classList.add('hidden')
  recordsBox.classList.add('hidden')
  overlayTitle.textContent = 'GAME OVER'
  dropInterval = Math.max(100, 1000 - (level - 1) * 90)
  dropAccum = 0
  lastTime = performance.now()
  next = randomPiece()
  spawn()
  updateHUD()
  overlay.classList.add('hidden')
  pauseMenu.classList.add('hidden')
  pauseExtra.classList.add('hidden')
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
  Escape: 'pause',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowDown: 'soft',
  ArrowUp: 'rotate',
  KeyX: 'rotate',
  Space: 'hard',
}

document.addEventListener('keydown', (e) => {
  // no mover piezas mientras se escribe el nombre
  if (e.target instanceof HTMLInputElement) return
  const action = KEY_ACTIONS[e.code]
  if (!action) return
  if (e.target === skinSelect) skinSelect.blur() // el select no debe robar las teclas
  // Esc dentro del selector solo cierra la lista
  if (e.code === 'Escape' && e.target === startLevelSelect) return
  // con el menú abierto, Espacio/Enter activan el botón enfocado
  if (paused || gameOver) {
    if (action === 'pause') handleAction(action)
    return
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

restartBtn.addEventListener('click', () => {
  commitPending('')
  restartBtn.blur()
  init()
})
playBtn.addEventListener('click', () => {
  playBtn.blur()
  init()
})
resetRecordsBtn.addEventListener('click', () => {
  resetRecordsBtn.blur()
  resetRecords()
})
nameForm.addEventListener('submit', (e) => {
  e.preventDefault()
  const entry = commitPending(nameInput.value)
  nameInput.blur()
  renderRecords(entry)
})

for (let i = 1; i <= MAX_START_LEVEL; i++) {
  startLevelSelect.add(new Option(i, i))
}
startLevelSelect.addEventListener('change', () => {
  startLevel = Number(startLevelSelect.value)
})

resumeBtn.addEventListener('click', () => {
  resumeBtn.blur()
  togglePause()
})

controlsBtn.addEventListener('click', () => {
  const hidden = controlsList.classList.toggle('hidden')
  controlsBtn.setAttribute('aria-expanded', String(!hidden))
  controlsBtn.textContent = hidden ? 'Ver controles' : 'Ocultar controles'
  controlsBtn.blur()
})

function applyTheme(theme) {
  if (theme === 'light') document.documentElement.dataset.theme = 'light'
  else delete document.documentElement.dataset.theme
  themeToggle.textContent = theme === 'light' ? '🌙 Modo oscuro' : '☀️ Modo claro'
  applySkin(currentSkin) // recalcula grid y fondo y redibuja
}

themeToggle.addEventListener('click', () => {
  const light = document.documentElement.dataset.theme !== 'light'
  applyTheme(light ? 'light' : 'dark')
  themeToggle.blur() // evita que Space reactive el botón
})

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value, true)
  skinSelect.blur() // evita que Space/flechas cambien la skin
})

let savedSkin = null
try {
  savedSkin = localStorage.getItem('tetris-skin')
} catch (e) {}
if (SKINS[savedSkin]) currentSkin = savedSkin

applyTheme('dark')

// pantalla de inicio: el juego no arranca hasta pulsar "Jugar"
board = createBoard()
paused = false
gameOver = true
combo = 0
bestCombo = 0
pendingRecord = null
draw()
showStart()
