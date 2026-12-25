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

const RECORDS_KEY = 'tetris-records'
const MAX_RECORDS = 5
const MAX_NAME = 12
const DEFAULT_NAME = 'Anónimo'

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
const pauseMenu = document.getElementById('pause-menu')
const resumeBtn = document.getElementById('resume-btn')
const pauseRestartBtn = document.getElementById('pause-restart-btn')
const controlsBtn = document.getElementById('controls-btn')
const controlsList = document.getElementById('controls-list')
const levelDecBtn = document.getElementById('level-dec')
const levelIncBtn = document.getElementById('level-inc')
const startLevelEl = document.getElementById('start-level')
const themeToggle = document.getElementById('theme-toggle')
const recordForm = document.getElementById('record-form')
const recordMsg = document.getElementById('record-msg')
const recordName = document.getElementById('record-name')
const recordsSection = document.getElementById('records')
const recordsBody = document.getElementById('records-body')
const recordsStats = document.getElementById('records-stats')
const resetRecordsBtn = document.getElementById('reset-records-btn')

let gridColor = '#22222e'

const MAX_START_LEVEL = 15
let startLevel = 1

function intervalForLevel(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90)
}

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
  started = false,
  combo,
  maxCombo,
  pendingScore = null, // puntuación de la partida terminada aún sin guardar
  savedEntry = null

// ---- Records (localStorage) ----
let storageOk = true
let records = emptyRecords()

function emptyRecords() {
  return { top: [], bestCombo: 0, maxLines: 0 }
}

function toCount(value) {
  return Number.isSafeInteger(value) && value > 0 ? value : 0
}

function cleanName(name) {
  return Array.from(name.trim()).slice(0, MAX_NAME).join('') || DEFAULT_NAME
}

function sanitizeRecords(data) {
  const top = Array.isArray(data?.top) ? data.top : []
  return {
    top: top
      .filter((e) => typeof e?.name === 'string' && toCount(e.score))
      .map((e) => ({ name: cleanName(e.name), score: e.score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RECORDS),
    bestCombo: toCount(data?.bestCombo),
    maxLines: toCount(data?.maxLines),
  }
}

// relee siempre antes de escribir, por si hay otra pestaña abierta
function loadRecords() {
  if (!storageOk) return records
  let raw
  try {
    raw = localStorage.getItem(RECORDS_KEY)
  } catch {
    storageOk = false
    return records
  }
  try {
    records = sanitizeRecords(JSON.parse(raw))
  } catch {
    records = emptyRecords() // datos corruptos
  }
  return records
}

function saveRecords() {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records))
  } catch {
    storageOk = false // a partir de aquí solo en memoria
  }
}

function updateBests() {
  if (maxCombo <= records.bestCombo && lines <= records.maxLines) return
  loadRecords()
  records.bestCombo = Math.max(records.bestCombo, maxCombo)
  records.maxLines = Math.max(records.maxLines, lines)
  saveRecords()
}

// posición (0-4) que ocuparía la puntuación, o -1 si no entra en el top
function rankFor(value) {
  if (!value) return -1
  const i = records.top.findIndex((e) => value > e.score)
  if (i !== -1) return i
  return records.top.length < MAX_RECORDS ? records.top.length : -1
}

function renderRecords() {
  const rank = rankFor(pendingScore)
  const rows = records.top.slice()
  if (rank !== -1) rows.splice(rank, 0, { name: '¿Tú?', score: pendingScore })
  // tras guardar (o releer de localStorage) se localiza la fila por valor
  const savedRank = savedEntry
    ? rows.findIndex(
        (e) => e.name === savedEntry.name && e.score === savedEntry.score
      )
    : -1
  const highlight = rank !== -1 ? rank : savedRank

  recordsBody.replaceChildren(
    ...rows.slice(0, MAX_RECORDS).map((entry, i) => {
      const tr = document.createElement('tr')
      if (i === highlight) tr.className = 'current'
      for (const text of [`${i + 1}.`, entry.name, entry.score.toLocaleString()]) {
        const td = document.createElement('td')
        td.textContent = text
        tr.append(td)
      }
      return tr
    })
  )
  if (!rows.length) {
    const td = document.createElement('td')
    td.textContent = 'Sin records todavía'
    recordsBody.insertRow().append(td)
  }

  recordsStats.textContent = `Mejor combo: ${records.bestCombo} · Máx. líneas: ${records.maxLines}`
  recordForm.hidden = rank === -1
  if (rank !== -1) recordMsg.textContent = `¡Entras en el top 5! Puesto ${rank + 1}`
}

function saveScore(e) {
  e.preventDefault()
  if (pendingScore === null) return // no guardar dos veces la misma partida
  loadRecords()
  const rank = rankFor(pendingScore)
  if (rank !== -1) {
    savedEntry = { name: cleanName(recordName.value), score: pendingScore }
    records.top.splice(rank, 0, savedEntry)
    records.top.length = Math.min(records.top.length, MAX_RECORDS)
    saveRecords()
  }
  pendingScore = null
  recordName.blur()
  renderRecords()
}

function resetRecords() {
  if (!confirm('¿Borrar todos los records?')) return
  records = emptyRecords()
  savedEntry = null
  saveRecords()
  renderRecords()
}

// mode: 'start' | 'over' (la pausa usa su propio menú)
function showOverlay(mode, title, text) {
  overlay.dataset.mode = mode
  overlayTitle.textContent = title
  overlayScore.textContent = text
  restartBtn.textContent = mode === 'start' ? 'Jugar' : 'Reiniciar'
  renderRecords()
  overlay.classList.remove('hidden')
  overlay.scrollTop = 0
}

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
    level = startLevel + Math.floor(lines / 10)
    dropInterval = intervalForLevel(level)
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
  // combo: piezas consecutivas que limpian al menos una línea
  combo = clearLines() ? combo + 1 : 0
  maxCombo = Math.max(maxCombo, combo)
  updateBests()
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
  const color = COLORS[colorIndex]
  context.globalAlpha = alpha ?? 1
  context.fillStyle = color
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2)
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)'
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4)
  context.globalAlpha = 1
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

  // antes de empezar y tras Game Over solo se muestra el tablero
  if (!started || gameOver) return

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
  pendingScore = score
  recordName.value = ''
  loadRecords()
  showOverlay(
    'over',
    'GAME OVER',
    `Puntuación: ${score.toLocaleString()}\nLíneas: ${lines} · Combo máx.: ${maxCombo}`
  )
  // sin autofocus en táctil: abriría el teclado y taparía la tabla
  if (!recordForm.hidden && matchMedia('(pointer: fine)').matches)
    recordName.focus()
  draw()
}

function togglePause() {
  if (!started || gameOver) return
  paused = !paused
  stopRepeat()
  if (!paused) {
    pauseMenu.classList.add('hidden')
    if (pauseMenu.contains(document.activeElement)) document.activeElement.blur()
    lastTime = performance.now()
    loop(lastTime)
  } else {
    cancelAnimationFrame(animId)
    setControlsOpen(false)
    pauseMenu.classList.remove('hidden')
    resumeBtn.focus()
  }
}

function setControlsOpen(open) {
  controlsList.classList.toggle('hidden', !open)
  controlsBtn.setAttribute('aria-expanded', String(open))
  controlsBtn.textContent = open ? 'Ocultar controles' : 'Ver controles'
}

function setStartLevel(n) {
  startLevel = Math.min(MAX_START_LEVEL, Math.max(1, n))
  startLevelEl.textContent = startLevel
  levelDecBtn.disabled = startLevel <= 1
  levelIncBtn.disabled = startLevel >= MAX_START_LEVEL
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
  dropInterval = intervalForLevel(level)
  started = true
  combo = 0
  maxCombo = 0
  pendingScore = null
  savedEntry = null
  dropAccum = 0
  lastTime = performance.now()
  next = randomPiece()
  spawn()
  updateHUD()
  overlay.classList.add('hidden')
  pauseMenu.classList.add('hidden')
  if (document.activeElement && document.activeElement !== document.body) {
    document.activeElement.blur()
  }
  stopRepeat()
  cancelAnimationFrame(animId)
  animId = requestAnimationFrame(loop)
}

function handleAction(action) {
  if (action === 'pause') {
    togglePause()
    return
  }
  if (!started || paused || gameOver) return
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

function menuKeydown(e) {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    e.preventDefault()
    togglePause()
    return
  }
  const items = [...pauseMenu.querySelectorAll('button:not(:disabled)')].filter(
    (b) => b.offsetParent !== null
  )
  const i = items.indexOf(document.activeElement)
  if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
    e.preventDefault()
    const step = e.code === 'ArrowDown' ? 1 : -1
    items[(i + step + items.length) % items.length]?.focus()
  } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    const inLevel = document.activeElement?.closest('.level-stepper')
    if (inLevel) {
      e.preventDefault()
      setStartLevel(startLevel + (e.code === 'ArrowRight' ? 1 : -1))
    }
  }
  // Enter / Space activan el botón enfocado (comportamiento nativo)
}

document.addEventListener('keydown', (e) => {
  // escribiendo el nombre las teclas no son controles
  if (e.target instanceof HTMLInputElement) return
  if (paused) {
    // Menú abierto: ninguna tecla de juego llega a la partida
    menuKeydown(e)
    return
  }
  // fuera de la partida las teclas no son controles
  if (!started || gameOver) return
  if (e.code === 'Escape') {
    handleAction('pause')
    return
  }
  const action = KEY_ACTIONS[e.code]
  if (!action) return
  if (e.code === 'Space') e.preventDefault()
  handleAction(action)
})

resumeBtn.addEventListener('click', togglePause)
pauseRestartBtn.addEventListener('click', init)
controlsBtn.addEventListener('click', () => setControlsOpen(controlsList.classList.contains('hidden')))
levelDecBtn.addEventListener('click', () => setStartLevel(startLevel - 1))
levelIncBtn.addEventListener('click', () => setStartLevel(startLevel + 1))
setStartLevel(1)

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
recordForm.addEventListener('submit', saveScore)
resetRecordsBtn.addEventListener('click', resetRecords)

function applyTheme(theme) {
  if (theme === 'light') document.documentElement.dataset.theme = 'light'
  else delete document.documentElement.dataset.theme
  gridColor =
    getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() ||
    gridColor
  themeToggle.textContent = theme === 'light' ? '🌙 Modo oscuro' : '☀️ Modo claro'
  if (next) drawNext()
}

themeToggle.addEventListener('click', () => {
  const light = document.documentElement.dataset.theme !== 'light'
  applyTheme(light ? 'light' : 'dark')
  themeToggle.blur() // evita que Space reactive el botón
  if (!started || paused || gameOver) draw()
})

applyTheme('dark')

// pantalla de inicio
board = createBoard()
draw()
loadRecords()
showOverlay('start', 'RECORDS', '')
restartBtn.focus()
