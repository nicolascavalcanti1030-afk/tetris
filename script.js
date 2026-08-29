const canvas = document.getElementById('tetrisCanvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('nextCanvas');
const nextCtx = nextCanvas.getContext('2d');

const scoreElement = document.getElementById('score');
const linesElement = document.getElementById('lines');
const levelElement = document.getElementById('level');

const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;

ctx.scale(BLOCK_SIZE, BLOCK_SIZE);
nextCtx.scale(20, 20);

// Matrizes quadradas para rotação exata de 90°
const SHAPES = [
  [],
  [ // I
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ],
  [ // O
    [2, 2],
    [2, 2]
  ],
  [ // T
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0]
  ],
  [ // S
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0]
  ],
  [ // Z
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0]
  ],
  [ // J
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0]
  ],
  [ // L
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0]
  ]
];

const COLORS = [
  null,
  '#00f0ff', '#ffe600', '#a855f7', 
  '#22c55e', '#ef4444', '#3b82f6', '#f97316'
];

let arena = createMatrix(COLS, ROWS);
let player = { pos: { x: 0, y: 0 }, matrix: null, score: 0, lines: 0, level: 1 };
let nextPieceMatrix = null;
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;

function createMatrix(w, h) {
  const matrix = [];
  while (h--) matrix.push(new Array(w).fill(0));
  return matrix;
}

function createPiece(type) {
  return SHAPES[type].map(row => [...row]);
}

function playerReset() {
  if (!nextPieceMatrix) {
    nextPieceMatrix = createPiece(Math.floor(Math.random() * 7) + 1);
  }
  player.matrix = nextPieceMatrix;
  nextPieceMatrix = createPiece(Math.floor(Math.random() * 7) + 1);
  player.pos.y = 0;
  player.pos.x = Math.floor(COLS / 2) - Math.floor(player.matrix[0].length / 2);

  if (collide(arena, player)) {
    arena.forEach(row => row.fill(0));
    player.score = 0;
    player.lines = 0;
    player.level = 1;
    dropInterval = 1000;
    updateScore();
  }
  drawNextPiece();
}

function drawBlock(context, x, y, colorIndex) {
  const color = COLORS[colorIndex];
  context.fillStyle = color;
  context.fillRect(x, y, 1, 1);

  context.fillStyle = 'rgba(255, 255, 255, 0.3)';
  context.fillRect(x, y, 1, 0.1);
  context.fillRect(x, y, 0.1, 1);

  context.fillStyle = 'rgba(0, 0, 0, 0.3)';
  context.fillRect(x, y + 0.9, 1, 0.1);
  context.fillRect(x + 0.9, y, 0.1, 1);
}

function drawMatrix(matrix, offset, context = ctx) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        drawBlock(context, x + offset.x, y + offset.y, value);
      }
    });
  });
}

function draw() {
  ctx.clearRect(0, 0, COLS, ROWS);
  drawMatrix(arena, { x: 0, y: 0 });
  drawMatrix(player.matrix, player.pos);
}

function drawNextPiece() {
  nextCtx.clearRect(0, 0, 5, 5);
  if (nextPieceMatrix) {
    const offsetX = (5 - nextPieceMatrix[0].length) / 2;
    const offsetY = (5 - nextPieceMatrix.length) / 2;
    drawMatrix(nextPieceMatrix, { x: offsetX, y: offsetY }, nextCtx);
  }
}

function merge(arena, player) {
  player.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        arena[y + player.pos.y][x + player.pos.x] = value;
      }
    });
  });
}

function collide(arena, player) {
  const [m, o] = [player.matrix, player.pos];
  for (let y = 0; y < m.length; ++y) {
    for (let x = 0; x < m[y].length; ++x) {
      if (m[y][x] !== 0 && (arena[y + o.y] && arena[y + o.y][x + o.x]) !== 0) {
        return true;
      }
    }
  }
  return false;
}

function arenaSweep() {
  let rowCount = 0;
  outer: for (let y = arena.length - 1; y >= 0; --y) {
    for (let x = 0; x < arena[y].length; ++x) {
      if (arena[y][x] === 0) continue outer;
    }
    const row = arena.splice(y, 1)[0].fill(0);
    arena.unshift(row);
    ++y;
    rowCount++;
  }

  if (rowCount > 0) {
    const linePoints = [0, 40, 100, 300, 1200];
    player.score += linePoints[rowCount] * player.level;
    player.lines += rowCount;
    player.level = Math.floor(player.lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (player.level - 1) * 100);
    updateScore();
  }
}

function playerMove(dir) {
  player.pos.x += dir;
  if (collide(arena, player)) player.pos.x -= dir;
}

function playerDrop() {
  player.pos.y++;
  if (collide(arena, player)) {
    player.pos.y--;
    merge(arena, player);
    playerReset();
    arenaSweep();
  }
  dropCounter = 0;
}

function playerHardDrop() {
  while (!collide(arena, player)) {
    player.pos.y++;
  }
  player.pos.y--;
  merge(arena, player);
  playerReset();
  arenaSweep();
  dropCounter = 0;
}

// Rotação bidirecional (1 = horário, -1 = anti-horário)
function rotate(matrix, dir) {
  for (let y = 0; y < matrix.length; ++y) {
    for (let x = 0; x < y; ++x) {
      [matrix[x][y], matrix[y][x]] = [matrix[y][x], matrix[x][y]];
    }
  }
  if (dir > 0) {
    matrix.forEach(row => row.reverse());
  } else {
    matrix.reverse();
  }
}

function playerRotate(dir) {
  const pos = player.pos.x;
  let offset = 1;
  rotate(player.matrix, dir);
  while (collide(arena, player)) {
    player.pos.x += offset;
    offset = -(offset + (offset > 0 ? 1 : -1));
    if (offset > player.matrix[0].length) {
      rotate(player.matrix, -dir);
      player.pos.x = pos;
      return;
    }
  }
}

function updateScore() {
  scoreElement.innerText = player.score;
  linesElement.innerText = player.lines;
  levelElement.innerText = player.level;
}

//  CONTROLES DE TECLADO
document.addEventListener('keydown', event => {
  if (event.key === 'r' || event.key === 'R' || event.key === 'ArrowUp') {
    playerRotate(1);  // Girar no sentido horário
  } else if (event.key === 'q' || event.key === 'Q') {
    playerRotate(-1); // Girar no sentido anti-horário (Q)
  } else if (event.code === 'Space') {
    event.preventDefault();
    playerHardDrop();
  } else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
    playerDrop();
  } else if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
    playerMove(-1);
  } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
    playerMove(1);
  }
});

// TOUCH / CLIQUE (Suporta os 2 botões de virar)
const bindTouch = (id, action) => {
  const el = document.getElementById(id);
  if (!el) return;
  
  const handleAction = (e) => {
    e.preventDefault();
    action();
  };

  el.addEventListener('touchstart', handleAction, { passive: false });
  el.addEventListener('click', handleAction);
};

// Vincula o botão clássico (se ainda existir) ou os dois botões novos
bindTouch('btnRotate', () => playerRotate(1));
bindTouch('btnRotateRight', () => playerRotate(1));
bindTouch('btnRotateLeft', () => playerRotate(-1));

bindTouch('btnDrop', () => playerHardDrop());
bindTouch('btnLeft', () => playerMove(-1));
bindTouch('btnRight', () => playerMove(1));
bindTouch('btnDown', () => playerDrop());

// GESTOS DIRETO NA TELA
let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener('touchstart', e => {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: true });

canvas.addEventListener('touchend', e => {
  const touchEndX = e.changedTouches[0].clientX;
  const touchEndY = e.changedTouches[0].clientY;
  
  const diffX = touchEndX - touchStartX;
  const diffY = touchEndY - touchStartY;

  if (Math.abs(diffX) > Math.abs(diffY)) {
    if (Math.abs(diffX) > 30) {
      if (diffX > 0) playerMove(1);
      else playerMove(-1);
    }
  } else {
    if (Math.abs(diffY) > 30) {
      if (diffY > 0) playerDrop();
      else playerRotate(1);
    }
  }
}, { passive: true });

// LOOP
function update(time = 0) {
  const deltaTime = time - lastTime;
  lastTime = time;

  dropCounter += deltaTime;
  if (dropCounter > dropInterval) playerDrop();

  draw();
  requestAnimationFrame(update);
}

playerReset();
updateScore();
update();