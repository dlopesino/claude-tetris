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
const pauseMenu = document.getElementById('pause-menu')
const controlsView = document.getElementById('controls-view')
const resumeBtn = document.getElementById('resume-btn')
const pauseRestartBtn = document.getElementById('pause-restart-btn')
const controlsBtn = document.getElementById('controls-btn')
const controlsBackBtn = document.getElementById('controls-back-btn')
const startLevelSelect = document.getElementById('start-level')

const MAX_START_LEVEL = 15
const RESUME_GUARD_MS = 250
let startLevel = 1
let inputLockedUntil = 0
const overlayRecord = document.getElementById('overlay-record')
const nameForm = document.getElementById('name-form')
const nameInput = document.getElementById('name-input')
const recordsBox = document.getElementById('records')
const recordsBody = document.getElementById('records-body')
const resetRecordsBtn = document.getElementById('reset-records')
const panelList = document.getElementById('panel-records-list')
const panelStats = document.getElementById('panel-records-stats')

const RECORDS_KEY = 'tetris-records'
const TOP_SIZE = 5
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
  animId,
  started = false,
  combo,
  bestCombo,
  bestClear,
  pending

function speedForLevel(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90)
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
    combo++
    bestCombo = Math.max(bestCombo, combo)
    bestClear = Math.max(bestClear, cleared)
    lines += cleared
    score += (LINE_SCORES[cleared] || 0) * level
    level = startLevel + Math.floor(lines / 10)
    dropInterval = speedForLevel(level)
    updateHUD()
  } else {
    combo = 0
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

// ---- Records (localStorage) ----
function loadRecords() {
  const empty = { top: [], bestCombo: 0, maxLines: 0 }
  try {
    const data = JSON.parse(localStorage.getItem(RECORDS_KEY))
    if (!data || !Array.isArray(data.top)) return empty
    return {
      top: data.top.slice(0, TOP_SIZE),
      bestCombo: Number(data.bestCombo) || 0,
      maxLines: Number(data.maxLines) || 0,
    }
  } catch (err) {
    return empty
  }
}

function saveRecords(rec) {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(rec))
  } catch (err) {
    // almacenamiento no disponible: los records no persisten
  }
}

// posición (0-based) que ocuparía la puntuación en el top, o -1 si no entra
function recordPosition(rec, s) {
  if (s <= 0) return -1
  let pos = rec.top.findIndex((e) => s > e.score)
  if (pos === -1) pos = rec.top.length
  return pos < TOP_SIZE ? pos : -1
}

function fillList(listEl, rows) {
  listEl.textContent = ''
  for (let i = 0; i < rows.length; i++) {
    const e = rows[i]
    const li = document.createElement('li')
    li.className = 'pos-' + (i + 1) + (e.mine ? ' highlight' : '')
    const rank = document.createElement('span')
    rank.className = 'rank'
    rank.textContent = String(i + 1)
    const name = document.createElement('span')
    name.className = 'name'
    name.textContent = e.mine ? e.name || 'Tú' : String(e.name)
    const pts = document.createElement('span')
    pts.className = 'pts'
    pts.textContent = (Number(e.score) || 0).toLocaleString()
    li.appendChild(rank)
    li.appendChild(name)
    li.appendChild(pts)
    listEl.appendChild(li)
  }
  if (!rows.length) {
    const li = document.createElement('li')
    li.className = 'empty'
    li.textContent = 'Sin records todavía'
    listEl.appendChild(li)
  }
}

function renderTable(highlightIdx) {
  const rec = loadRecords()
  recordsBody.textContent = ''
  if (!rec.top.length) {
    const tr = document.createElement('tr')
    const td = document.createElement('td')
    td.colSpan = 6
    td.className = 'empty'
    td.textContent = 'Sin records todavía'
    tr.appendChild(td)
    recordsBody.appendChild(tr)
    return
  }
  for (let i = 0; i < rec.top.length; i++) {
    const e = rec.top[i]
    const cells = [
      String(i + 1),
      String(e.name),
      (Number(e.score) || 0).toLocaleString(),
      String(Number(e.lines) || 0),
      (Number(e.best) || 0) + 'L',
      (Number(e.combo) || 0) + 'x',
    ]
    const tr = document.createElement('tr')
    if (i === highlightIdx) tr.className = 'highlight'
    const cls = ['rank', 'name', 'pts', '', '', '']
    for (let k = 0; k < cells.length; k++) {
      const td = document.createElement('td')
      if (cls[k]) td.className = cls[k]
      td.textContent = cells[k]
      tr.appendChild(td)
    }
    recordsBody.appendChild(tr)
  }
}

function renderRecords() {
  try {
    const rec = loadRecords()
    const rows = []
    for (let i = 0; i < rec.top.length; i++)
      rows.push({ name: rec.top[i].name, score: rec.top[i].score })
    fillList(panelList, rows)
    panelStats.textContent = 'Mejor combo: ' + rec.bestCombo + '\nLíneas máx.: ' + rec.maxLines
  } catch (err) {
    // nunca romper el juego por los records; mostrar el error en pantalla
    panelStats.textContent = 'Error records: ' + err.message
  }
}

function commitPending() {
  if (!pending) return
  const rec = loadRecords()
  const name = nameInput.value.trim() || 'Anónimo'
  rec.top.splice(pending.pos, 0, {
    name,
    score: pending.score,
    lines: pending.lines,
    best: pending.best,
    combo: pending.combo,
  })
  rec.top = rec.top.slice(0, TOP_SIZE)
  saveRecords(rec)
  const idx = pending.pos
  pending = null
  nameForm.classList.add('hidden')
  recordsBox.classList.remove('hidden')
  renderTable(idx)
  renderRecords()
}

function showOverlay(opts) {
  overlayTitle.textContent = opts.title
  overlayScore.textContent = opts.scoreText || ''
  overlayRecord.classList.add('hidden')
  nameForm.classList.add('hidden')
  recordsBox.classList.add('hidden')
  resetRecordsBtn.classList.toggle('hidden', !opts.showRecords)
  overlay.classList.remove('hidden')
}

function endGame() {
  gameOver = true
  cancelAnimationFrame(animId)

  // actualizar máximos de líneas y combo
  const rec = loadRecords()
  rec.bestCombo = Math.max(rec.bestCombo, bestCombo)
  rec.maxLines = Math.max(rec.maxLines, lines)
  saveRecords(rec)

  const pos = recordPosition(rec, score)
  pending = pos >= 0 ? { pos, score, lines, best: bestClear, combo: bestCombo } : null
  showOverlay({
    title: 'GAME OVER',
    scoreText:
      score.toLocaleString() + ' pts · ' + lines + ' líneas · mejor ' + bestClear +
      'L · combo ' + bestCombo + 'x',
    showRecords: true,
  })
  overlayTitle.classList.add('danger')
  restartBtn.textContent = 'Reiniciar'
  restartBtn.hidden = false
  pauseMenu.hidden = true
  controlsView.hidden = true
  if (pending) {
    // nuevo récord: pedir nombre; la tabla se muestra al guardar
    overlayRecord.classList.remove('hidden')
    nameForm.classList.remove('hidden')
    nameInput.value = ''
    nameInput.focus()
  } else {
    renderTable(-1)
    recordsBox.classList.remove('hidden')
  }
  renderRecords()
  draw()
}

function showControls(show) {
  controlsView.hidden = !show
  pauseMenu.hidden = show
  overlayTitle.textContent = show ? 'CONTROLES' : 'PAUSA'
  ;(show ? controlsBackBtn : resumeBtn).focus()
}

function pauseGame() {
  paused = true
  cancelAnimationFrame(animId)
  stopRepeat()
  overlayTitle.classList.remove('danger')
  overlayTitle.textContent = 'PAUSA'
  overlayScore.textContent = ''
  restartBtn.hidden = true
  recordsBox.classList.add('hidden')
  resetRecordsBtn.classList.add('hidden')
  overlayRecord.classList.add('hidden')
  nameForm.classList.add('hidden')
  controlsView.hidden = true
  pauseMenu.hidden = false
  setStartLevel(startLevel)
  overlay.classList.remove('hidden')
  resumeBtn.focus()
}

function resumeGame() {
  paused = false
  overlay.classList.add('hidden')
  if (document.activeElement) document.activeElement.blur()
  // ignora inputs un instante para evitar movimientos accidentales al volver
  inputLockedUntil = performance.now() + RESUME_GUARD_MS
  lastTime = performance.now()
  loop(lastTime)
}

function togglePause() {
  if (gameOver || !started) return
  if (paused) resumeGame()
  else pauseGame()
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
  started = true
  combo = 0
  bestCombo = 0
  bestClear = 0
  pending = null
  board = createBoard()
  score = 0
  lines = 0
  level = startLevel
  paused = false
  gameOver = false
  dropInterval = speedForLevel(level)
  restartBtn.hidden = false
  pauseMenu.hidden = true
  controlsView.hidden = true
  inputLockedUntil = 0
  dropAccum = 0
  lastTime = performance.now()
  next = randomPiece()
  spawn()
  updateHUD()
  overlay.classList.add('hidden')
  cancelAnimationFrame(animId)
  animId = requestAnimationFrame(loop)
  renderRecords()
}

function handleAction(action) {
  if (action === 'pause') {
    togglePause()
    return
  }
  if (!started || paused || gameOver || performance.now() < inputLockedUntil) return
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
  if (e.target instanceof HTMLInputElement) return
  if (e.code === 'Escape') {
    if (paused && !controlsView.hidden) showControls(false)
    else togglePause()
    return
  }
  const action = KEY_ACTIONS[e.code]
  if (!action) return
  // con el menú abierto las teclas de juego no hacen nada (el menú conserva su comportamiento nativo)
  if (paused || gameOver) {
    if (action === 'pause' && paused) togglePause()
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
  commitPending()
  init()
})

nameForm.addEventListener('submit', (e) => {
  e.preventDefault()
  commitPending()
  restartBtn.focus()
})

resetRecordsBtn.addEventListener('click', () => {
  if (!confirm('¿Borrar todos los records?')) return
  try {
    localStorage.removeItem(RECORDS_KEY)
  } catch (err) {}
  renderRecords()
  if (!recordsBox.classList.contains('hidden')) renderTable(-1)
  resetRecordsBtn.blur()
})

pauseRestartBtn.addEventListener('click', () => {
  commitPending()
  init()
})
resumeBtn.addEventListener('click', resumeGame)
controlsBtn.addEventListener('click', () => showControls(true))
controlsBackBtn.addEventListener('click', () => showControls(false))

function setStartLevel(n) {
  startLevel = Math.min(MAX_START_LEVEL, Math.max(1, n))
  startLevelSelect.textContent = startLevel
}
document.getElementById('level-down').addEventListener('click', () => setStartLevel(startLevel - 1))
document.getElementById('level-up').addEventListener('click', () => setStartLevel(startLevel + 1))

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
