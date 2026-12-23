/**
 * Caissa Main Application Controller
 */
import { ChessGame, START_FEN, sqToIdx } from './chess-core.js';
import { BoardUI, getPieceSvg } from './board-ui.js';
import { EngineManager } from './engine-manager.js';
import { CLASSIFICATIONS, cpToWinProb, formatEval, renderEvalGraph, runFullGameReview } from './analysis.js';
import { sound } from './sound.js';

const PARTIAL_KEY = 'caissa_partial_game';
const SAVED_KEY = 'caissa_saved_games';

const engine = new EngineManager();
let game = new ChessGame(START_FEN);
let startFen = START_FEN;
let viewPly = 0;
let mode = 'play'; // 'play' | 'analyze' | 'games' | 'editor'
let playerSide = 'w';
let selectedSidePref = 'w';
let elo = 1500;
let baseTimeSec = 600;
let incSec = 0;
let clocks = { w: 600, b: 600 };
let clockTimer = null;
let gameActive = false;
let showBestArrow = true;
let showEvalBar = true;
let reviewData = null;
let activeFilter = null; // e.g. 'brilliant' | 'blunder' | null
let retryState = null; // { ply, bestUci }
let editorPiece = 'P';
let deferredInstallPrompt = null;

const boardEl = document.getElementById('board-container');
const boardUI = new BoardUI(boardEl, {
  onMove: (move) => handleUserMove(move),
  onSquareClick: (sq) => handleCustomSquareClick(sq)
});

// --- Initialization ---
async function init() {
  registerServiceWorker();
  bindNavigation();
  bindBoardControls();
  bindPlayControls();
  bindAnalyzeControls();
  bindGamesControls();
  bindEditorControls();
  bindModals();
  bindKeyboard();

  // Restore last partial game if present, without auto-starting clocks/engine
  restorePartialGame();
  renderSavedGames();

  setEngineStatus('busy', 'Loading Engine...');
  const res = await engine.init({ source: 'builtin' });
  setEngineStatus(res.ok ? 'ready' : 'error', res.name || 'Engine');

  renderAll();
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    document.getElementById('btn-install-pwa').classList.remove('hidden');
  });
  document.getElementById('btn-install-pwa').onclick = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    document.getElementById('btn-install-pwa').classList.add('hidden');
  };
}

function setEngineStatus(state, label) {
  const dot = document.getElementById('engine-dot');
  const lbl = document.getElementById('engine-label');
  dot.className = 'status-dot' + (state === 'busy' ? ' busy' : state === 'error' ? ' error' : '');
  lbl.textContent = label.length > 18 ? label.slice(0, 18) + '…' : label;
  const anaName = document.getElementById('analysis-engine-name');
  if (anaName) anaName.textContent = label;
}

// --- Persistence: Partial & Completed Games ---
function savePartialGame() {
  if (game.history.length === 0 || game.status().over) return;
  const data = {
    startFen,
    moves: game.history.map((h) => h.uci),
    playerSide,
    elo,
    baseTimeSec,
    incSec,
    clocks
  };
  localStorage.setItem(PARTIAL_KEY, JSON.stringify(data));
}

function restorePartialGame() {
  try {
    const raw = localStorage.getItem(PARTIAL_KEY);
    if (!raw) {
      boardUI.interactive = false;
      document.getElementById('play-status-badge').textContent = 'Click Start Game';
      return;
    }
    const data = JSON.parse(raw);
    startFen = data.startFen || START_FEN;
    game = new ChessGame(startFen);
    for (const uci of data.moves || []) game.makeMove(uci);
    viewPly = game.history.length;
    playerSide = data.playerSide || 'w';
    elo = data.elo || 1500;
    baseTimeSec = data.baseTimeSec ?? 600;
    incSec = data.incSec ?? 0;
    clocks = data.clocks || { w: baseTimeSec, b: baseTimeSec };
    boardUI.flipped = playerSide === 'b';
    boardUI.interactive = false;
    gameActive = false;
    document.getElementById('elo-slider').value = String(elo);
    document.getElementById('elo-display').textContent = `${elo} Elo`;
    document.getElementById('btn-new-game').textContent = 'Resume / New';
    document.getElementById('play-status-badge').textContent = 'Partial Game Loaded';
  } catch {
    boardUI.interactive = false;
  }
}

function getSavedGames() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveCompletedGame(st) {
  localStorage.removeItem(PARTIAL_KEY);
  const games = getSavedGames();
  const op = game.getOpening();
  games.unshift({
    id: Date.now(),
    date: new Date().toLocaleDateString(),
    result: st.result,
    reason: st.reason,
    opening: `${op.eco} ${op.name}`,
    movesCount: Math.ceil(game.history.length / 2),
    pgn: game.toPgn({
      White: playerSide === 'w' ? 'You' : engine.engineName,
      Black: playerSide === 'b' ? 'You' : engine.engineName,
      Result: st.result
    })
  });
  localStorage.setItem(SAVED_KEY, JSON.stringify(games.slice(0, 50)));
  renderSavedGames();
}

function renderSavedGames() {
  const listEl = document.getElementById('saved-games-list');
  const games = getSavedGames();
  if (games.length === 0) {
    listEl.innerHTML = '<div class="pv-empty">No completed games saved yet. Finish a game to save it automatically.</div>';
    return;
  }
  listEl.innerHTML = '';
  for (const g of games) {
    const item = document.createElement('div');
    item.className = 'saved-game-item';
    item.innerHTML = `
      <div class="sg-meta">
        <span class="sg-title">${g.opening}</span>
        <span class="sg-sub">${g.date} · ${g.movesCount} moves · ${g.reason}</span>
      </div>
      <span class="sg-result">${g.result}</span>
    `;
    item.onclick = () => {
      const loaded = new ChessGame();
      loaded.loadPgn(g.pgn);
      game = loaded;
      startFen = START_FEN;
      viewPly = game.history.length;
      reviewData = null;
      activeFilter = null;
      switchMode('analyze');
    };
    listEl.appendChild(item);
  }
}

// --- Navigation & Themes ---
function bindNavigation() {
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.onclick = () => switchMode(btn.dataset.mode);
  });

  document.querySelectorAll('.m-tab').forEach((tab) => {
    tab.onclick = () => {
      document.querySelectorAll('.m-tab').forEach((t) => t.classList.remove('active'));
      document.querySelectorAll('.panel-section').forEach((p) => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(tab.dataset.panel).classList.add('active');
    };
  });

  document.getElementById('btn-theme').onclick = () => {
    const html = document.documentElement;
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    document.getElementById('icon-sun').classList.toggle('hidden', next === 'light');
    document.getElementById('icon-moon').classList.toggle('hidden', next === 'dark');
  };

  document.getElementById('btn-sound').onclick = () => {
    sound.enabled = !sound.enabled;
    document.getElementById('icon-sound-on').classList.toggle('hidden', !sound.enabled);
    document.getElementById('icon-sound-off').classList.toggle('hidden', sound.enabled);
  };

  document.querySelectorAll('.swatch').forEach((sw) => {
    sw.onclick = () => {
      document.querySelectorAll('.swatch').forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
      document.documentElement.setAttribute('data-board', sw.dataset.board);
    };
  });
}

function switchMode(nextMode) {
  mode = nextMode;
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  document.querySelectorAll('.mode-view').forEach((v) => v.classList.add('hidden'));
  document.getElementById(`view-${mode}`).classList.remove('hidden');

  engine.stop();
  boardUI.clearArrows();
  boardUI.badge = null;
  retryState = null;
  document.getElementById('retry-feedback')?.classList.add('hidden');

  if (mode === 'play') {
    boardUI.interactive = gameActive;
    renderAll();
  } else if (mode === 'analyze') {
    boardUI.interactive = true;
    renderAll();
    triggerLiveAnalysis();
  } else if (mode === 'games') {
    boardUI.interactive = false;
    renderSavedGames();
    renderAll();
  } else if (mode === 'editor') {
    boardUI.interactive = false;
    syncEditorFen();
    boardUI.setGame(game);
  }
}

// --- Game & Move Handling ---
function getGameAtPly(ply) {
  const g = new ChessGame(startFen);
  for (let i = 0; i < ply && i < game.history.length; i++) {
    g.makeMove(game.history[i].uci);
  }
  return g;
}

function handleUserMove(move) {
  if (mode === 'play') {
    if (!gameActive || game.turn !== playerSide) return;
    if (viewPly !== game.history.length) viewPly = game.history.length;
    const rec = game.makeMove(move);
    if (!rec) return;
    viewPly = game.history.length;
    if (baseTimeSec > 0) clocks[playerSide] += incSec;
    playMoveSound(rec);
    savePartialGame();
    renderAll();

    const st = game.status();
    if (st.over) endGame(st);
    else requestEngineMove();
  } else if (mode === 'analyze') {
    // Handle "Retry Move" mode
    if (retryState) {
      const temp = getGameAtPly(retryState.ply - 1);
      const rec = temp.makeMove(move);
      if (!rec) return;
      const fb = document.getElementById('retry-feedback');
      fb.classList.remove('hidden');
      if (rec.uci === retryState.bestUci) {
        fb.textContent = `✓ Great! ${rec.san} was the engine's best move!`;
        fb.style.color = 'var(--accent)';
        sound.playSuccess();
        retryState = null;
      } else {
        fb.textContent = `✕ ${rec.san} is not the best move — try again!`;
        fb.style.color = 'var(--danger)';
        sound.playError();
        boardUI.setGame(getGameAtPly(viewPly));
      }
      return;
    }

    if (viewPly < game.history.length) {
      const prefix = game.history.slice(0, viewPly);
      game = new ChessGame(startFen);
      for (const h of prefix) game.makeMove(h.uci);
      reviewData = null;
      activeFilter = null;
    }
    const rec = game.makeMove(move);
    if (!rec) return;
    viewPly = game.history.length;
    playMoveSound(rec);
    renderAll();
    triggerLiveAnalysis();
  }
}

function playMoveSound(rec) {
  if (game.inCheck()) sound.playCheck();
  else if (rec.castle) sound.playCastle();
  else if (rec.captured) sound.playCapture();
  else sound.playMove();
}

async function requestEngineMove() {
  if (!gameActive || mode !== 'play') return;
  document.getElementById('play-status-badge').textContent = 'Thinking…';
  setEngineStatus('busy', engine.engineName);

  const fen = game.fen();
  const res = await engine.getBestMove(fen, { elo, movetime: 550, depth: 6 });

  setEngineStatus('ready', engine.engineName);
  if (!gameActive || mode !== 'play' || game.fen() !== fen) return;

  if (res.bestmove) {
    const rec = game.makeMove(res.bestmove);
    if (rec) {
      const opp = playerSide === 'w' ? 'b' : 'w';
      if (baseTimeSec > 0) clocks[opp] += incSec;
      viewPly = game.history.length;
      playMoveSound(rec);
      savePartialGame();
      renderAll();
      const st = game.status();
      if (st.over) endGame(st);
      else document.getElementById('play-status-badge').textContent = 'Your Turn';
    }
  }
}

function startOrResumeGame(forceNew = true) {
  clearInterval(clockTimer);
  if (forceNew) {
    startFen = START_FEN;
    game = new ChessGame(START_FEN);
    viewPly = 0;
    reviewData = null;
    activeFilter = null;
    document.getElementById('review-summary').classList.add('hidden');
    localStorage.removeItem(PARTIAL_KEY);

    playerSide = selectedSidePref === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : selectedSidePref;
    boardUI.flipped = playerSide === 'b';
    boardUI.lastMove = null;
    boardUI.clearArrows();
    boardUI.badge = null;
    clocks = { w: baseTimeSec, b: baseTimeSec };
  }

  gameActive = true;
  boardUI.interactive = true;
  document.getElementById('btn-new-game').textContent = 'New Game';
  document.getElementById('play-status-badge').textContent = game.turn === playerSide ? 'Your Turn' : 'Engine Turn';

  if (baseTimeSec > 0) {
    clockTimer = setInterval(tickClock, 1000);
  }

  renderAll();
  if (game.turn !== playerSide) {
    requestEngineMove();
  }
}

function tickClock() {
  if (!gameActive || mode !== 'play' || baseTimeSec === 0) return;
  const turn = game.turn;
  clocks[turn] = Math.max(0, clocks[turn] - 1);
  updateClockDisplay();
  if (clocks[turn] === 0) {
    endGame({
      over: true,
      result: turn === 'w' ? '0 - 1' : '1 - 0',
      winner: turn === 'w' ? 'b' : 'w',
      reason: 'Time Out'
    });
  }
}

function endGame(st) {
  gameActive = false;
  boardUI.interactive = false;
  clearInterval(clockTimer);
  sound.playGameEnd();
  saveCompletedGame(st);
  document.getElementById('play-status-badge').textContent = st.reason;
  document.getElementById('gameover-result').textContent = st.result;
  const winnerText =
    st.winner === 'draw' ? `Draw by ${st.reason}` : `${st.winner === 'w' ? 'White' : 'Black'} wins by ${st.reason}`;
  document.getElementById('gameover-reason').textContent = winnerText;
  document.getElementById('gameover-modal').classList.remove('hidden');
}

// --- Rendering ---
function renderAll() {
  const displayGame = getGameAtPly(viewPly);
  const lastRec = viewPly > 0 ? game.history[viewPly - 1] : null;
  boardUI.lastMove = lastRec ? { from: lastRec.from, to: lastRec.to } : null;

  if (reviewData && viewPly > 0 && reviewData.moveReviews[viewPly - 1]) {
    const rev = reviewData.moveReviews[viewPly - 1];
    const cls = CLASSIFICATIONS[rev.type];
    boardUI.badge = { sq: lastRec.to, symbol: cls.symbol, color: cls.color };
  } else {
    boardUI.badge = null;
  }

  boardUI.setGame(displayGame);
  renderPlayerBars(displayGame);
  renderMoveList();
  renderOpening();
  updateClockDisplay();

  if (reviewData) {
    renderEvalGraph(document.getElementById('eval-graph-svg'), reviewData.evals, viewPly, (ply) => jumpToPly(ply));
    const ev = reviewData.evals[viewPly];
    if (ev) updateEvalBar(ev.cp, ev.mate);
  }
}

function renderPlayerBars(displayGame) {
  const mat = displayGame.getCapturedAndMaterial();
  const topColor = boardUI.flipped ? 'w' : 'b';
  const botColor = boardUI.flipped ? 'b' : 'w';

  document.getElementById('top-avatar').textContent = topColor.toUpperCase();
  document.getElementById('bottom-avatar').textContent = botColor.toUpperCase();

  if (mode === 'play') {
    document.getElementById('top-player-name').textContent =
      topColor === playerSide ? 'You' : `${engine.engineName} (${elo})`;
    document.getElementById('bottom-player-name').textContent =
      botColor === playerSide ? 'You' : `${engine.engineName} (${elo})`;
  } else {
    document.getElementById('top-player-name').textContent = topColor === 'w' ? 'White' : 'Black';
    document.getElementById('bottom-player-name').textContent = botColor === 'w' ? 'White' : 'Black';
  }

  const symMap = { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' };
  const formatCap = (list, adv) => list.map((p) => symMap[p] || '').join('') + (adv > 0 ? ` +${adv}` : '');

  document.getElementById('top-captured').textContent =
    topColor === 'w'
      ? formatCap(mat.capturedByWhite, mat.whiteAdv)
      : formatCap(mat.capturedByBlack, -mat.whiteAdv);
  document.getElementById('bottom-captured').textContent =
    botColor === 'w'
      ? formatCap(mat.capturedByWhite, mat.whiteAdv)
      : formatCap(mat.capturedByBlack, -mat.whiteAdv);
}

function updateClockDisplay() {
  const fmt = (sec) => {
    if (baseTimeSec === 0) return '∞';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };
  const topColor = boardUI.flipped ? 'w' : 'b';
  const botColor = boardUI.flipped ? 'b' : 'w';
  const topEl = document.getElementById('top-clock');
  const botEl = document.getElementById('bottom-clock');

  topEl.textContent = fmt(clocks[topColor]);
  botEl.textContent = fmt(clocks[botColor]);
  topEl.classList.toggle('active', gameActive && game.turn === topColor && baseTimeSec > 0);
  botEl.classList.toggle('active', gameActive && game.turn === botColor && baseTimeSec > 0);
}

function renderMoveList() {
  const listEl = document.getElementById('move-list');
  listEl.innerHTML = '';

  const filterChip = document.getElementById('active-filter-chip');
  if (activeFilter && CLASSIFICATIONS[activeFilter]) {
    filterChip.textContent = `Filter: ${CLASSIFICATIONS[activeFilter].label} ✕`;
    filterChip.classList.remove('hidden');
  } else {
    filterChip.classList.add('hidden');
  }

  for (let i = 0; i < game.history.length; i += 2) {
    const numEl = document.createElement('div');
    numEl.className = 'move-num';
    numEl.textContent = `${Math.floor(i / 2) + 1}.`;
    listEl.appendChild(numEl);

    for (let j = 0; j < 2; j++) {
      const ply = i + j + 1;
      const cell = document.createElement('div');
      cell.className = 'move-cell' + (viewPly === ply ? ' active' : '');
      const rec = game.history[i + j];
      if (rec) {
        const span = document.createElement('span');
        span.textContent = rec.san;
        cell.appendChild(span);

        if (reviewData && reviewData.moveReviews[i + j]) {
          const rev = reviewData.moveReviews[i + j];
          if (activeFilter) {
            cell.classList.add(rev.type === activeFilter ? 'filtered-match' : 'filtered-dim');
          }
          if (['brilliant', 'great', 'best', 'inaccuracy', 'mistake', 'blunder'].includes(rev.type)) {
            const cls = CLASSIFICATIONS[rev.type];
            const tag = document.createElement('span');
            tag.className = 'cls-tag';
            tag.style.background = cls.color;
            tag.textContent = cls.symbol;
            cell.appendChild(tag);
          }
        }
        cell.onclick = () => jumpToPly(ply);
      }
      listEl.appendChild(cell);
    }
  }
  const activeCell = listEl.querySelector('.move-cell.active');
  if (activeCell) activeCell.scrollIntoView({ block: 'nearest' });
}

function renderOpening() {
  const temp = getGameAtPly(viewPly);
  const op = temp.getOpening();
  document.getElementById('eco-code').textContent = op.eco;
  document.getElementById('opening-name').textContent = op.name;
}

function updateEvalBar(cp, mate = null) {
  const wp = cpToWinProb(cp, mate);
  const fill = document.getElementById('eval-bar-fill');
  const txt = document.getElementById('eval-score-text');
  fill.style.height = `${wp}%`;
  fill.style.width = `${wp}%`;
  txt.textContent = formatEval(cp, mate);
}

function jumpToPly(ply) {
  viewPly = Math.max(0, Math.min(game.history.length, ply));
  retryState = null;
  document.getElementById('retry-feedback')?.classList.add('hidden');
  renderAll();
  if (mode === 'analyze') triggerLiveAnalysis();
}

// --- Live Analysis (X Lines) ---
function triggerLiveAnalysis() {
  if (mode !== 'analyze') return;
  const enabled = document.getElementById('toggle-live-engine').checked;
  if (!enabled) {
    engine.stop();
    boardUI.setSystemArrows([]);
    return;
  }

  const numLines = parseInt(document.getElementById('analyze-lines-select').value, 10) || 3;
  engine.multiPv = numLines;

  const displayGame = getGameAtPly(viewPly);
  const fen = displayGame.fen();
  const sign = displayGame.turn === 'w' ? 1 : -1;

  engine.analyze(fen, { depth: engine.depth, multipv: numLines }, (lines) => {
    if (mode !== 'analyze' || getGameAtPly(viewPly).fen() !== fen) return;
    if (lines.length === 0) return;

    const top = lines[0];
    const knps = top.nps ? `${Math.round(top.nps / 1000)} kn/s` : '0 kn/s';
    document.getElementById('analysis-depth').textContent = `Depth ${top.depth} · ${knps}`;

    const cpW = top.cp !== null ? top.cp * sign : 0;
    const mateW = top.mate !== null ? top.mate * sign : null;
    updateEvalBar(cpW, mateW);

    if (showBestArrow && top.pv[0]) {
      const from = sqToIdx(top.pv[0].slice(0, 2));
      const to = sqToIdx(top.pv[0].slice(2, 4));
      boardUI.setSystemArrows([{ from, to, color: '#3b82f6' }]);
    } else {
      boardUI.setSystemArrows([]);
    }

    const pvList = document.getElementById('pv-list');
    pvList.innerHTML = '';
    for (const line of lines.slice(0, numLines)) {
      const row = document.createElement('div');
      row.className = 'pv-row';
      const lCpW = line.cp !== null ? line.cp * sign : 0;
      const lMateW = line.mate !== null ? line.mate * sign : null;
      const scoreEl = document.createElement('span');
      scoreEl.className = 'pv-score';
      scoreEl.textContent = formatEval(lCpW, lMateW);

      const movesEl = document.createElement('span');
      movesEl.className = 'pv-moves';
      const temp = new ChessGame(fen);
      const sans = [];
      for (const uci of line.pv.slice(0, 8)) {
        const r = temp.makeMove(uci);
        if (!r) break;
        sans.push(r.san);
      }
      movesEl.textContent = sans.join(' ');
      row.append(scoreEl, movesEl);
      row.onclick = () => {
        if (line.pv[0]) handleUserMove(line.pv[0]);
      };
      pvList.appendChild(row);
    }
  });
}

// --- Control Bindings ---
function bindBoardControls() {
  document.getElementById('btn-first').onclick = () => jumpToPly(0);
  document.getElementById('btn-prev').onclick = () => jumpToPly(viewPly - 1);
  document.getElementById('btn-next').onclick = () => jumpToPly(viewPly + 1);
  document.getElementById('btn-last').onclick = () => jumpToPly(game.history.length);
  document.getElementById('btn-flip').onclick = () => {
    boardUI.flipped = !boardUI.flipped;
    renderAll();
  };
  document.getElementById('btn-takeback').onclick = () => {
    if (mode === 'play' && gameActive) {
      if (game.history.length >= 2) { game.undo(); game.undo(); }
      else game.undo();
      viewPly = game.history.length;
      savePartialGame();
      renderAll();
    } else if (mode === 'analyze' && game.history.length > 0) {
      game.undo();
      viewPly = game.history.length;
      renderAll();
      triggerLiveAnalysis();
    }
  };
  document.getElementById('btn-hint').onclick = async () => {
    const res = await engine.evaluateOnce(getGameAtPly(viewPly).fen(), { depth: 7, movetime: 400, multipv: 1 });
    if (res.bestmove) {
      const from = sqToIdx(res.bestmove.slice(0, 2));
      const to = sqToIdx(res.bestmove.slice(2, 4));
      boardUI.setSystemArrows([{ from, to, color: '#f59e0b' }]);
    }
  };

  document.getElementById('san-form').onsubmit = (e) => {
    e.preventDefault();
    const input = document.getElementById('san-input');
    const txt = input.value.trim();
    if (!txt) return;
    const g = getGameAtPly(viewPly);
    const testMove = g.makeMove(txt);
    if (testMove) {
      input.value = '';
      handleUserMove({ from: testMove.from, to: testMove.to, promotion: testMove.promotion });
    } else {
      sound.playError();
    }
  };
}

function bindPlayControls() {
  document.querySelectorAll('#side-selector .seg-btn').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('#side-selector .seg-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      selectedSidePref = b.dataset.side;
    };
  });

  document.querySelectorAll('#time-selector .chip-btn').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('#time-selector .chip-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      const [base, inc] = b.dataset.time.split('|').map(Number);
      baseTimeSec = base;
      incSec = inc;
    };
  });

  const eloSlider = document.getElementById('elo-slider');
  eloSlider.oninput = () => {
    elo = parseInt(eloSlider.value, 10);
    document.getElementById('elo-display').textContent = `${elo} Elo`;
  };

  document.getElementById('btn-new-game').onclick = () => {
    if (!gameActive && game.history.length > 0 && !game.status().over) {
      startOrResumeGame(false);
    } else {
      startOrResumeGame(true);
    }
  };

  document.getElementById('btn-flip-play').onclick = () => {
    boardUI.flipped = !boardUI.flipped;
    renderAll();
  };

  document.getElementById('btn-resign').onclick = () => {
    if (!gameActive) return;
    endGame({
      over: true,
      result: playerSide === 'w' ? '0 - 1' : '1 - 0',
      winner: playerSide === 'w' ? 'b' : 'w',
      reason: 'Resignation'
    });
  };
  document.getElementById('btn-draw').onclick = () => {
    if (!gameActive) return;
    endGame({ over: true, result: '1/2 - 1/2', winner: 'draw', reason: 'Agreement' });
  };
}

function bindAnalyzeControls() {
  document.getElementById('toggle-live-engine').onchange = () => triggerLiveAnalysis();
  document.getElementById('analyze-lines-select').onchange = () => triggerLiveAnalysis();

  document.getElementById('btn-toggle-evalbar').onclick = (e) => {
    showEvalBar = !showEvalBar;
    e.target.classList.toggle('active', showEvalBar);
    document.getElementById('eval-bar-wrap').classList.toggle('hidden', !showEvalBar);
  };

  document.getElementById('btn-toggle-arrows').onclick = (e) => {
    showBestArrow = !showBestArrow;
    e.target.classList.toggle('active', showBestArrow);
    triggerLiveAnalysis();
  };

  document.getElementById('btn-show-threat').onclick = async () => {
    const g = getGameAtPly(viewPly);
    const parts = g.fen().split(' ');
    parts[1] = parts[1] === 'w' ? 'b' : 'w';
    parts[3] = '-';
    const threatFen = parts.join(' ');
    const res = await engine.evaluateOnce(threatFen, { depth: 7, movetime: 400, multipv: 1 });
    if (res.bestmove) {
      const from = sqToIdx(res.bestmove.slice(0, 2));
      const to = sqToIdx(res.bestmove.slice(2, 4));
      boardUI.setSystemArrows([{ from, to, color: '#ef4444' }]);
    }
  };

  document.getElementById('active-filter-chip').onclick = () => {
    activeFilter = null;
    renderReviewPills();
    renderMoveList();
  };

  document.getElementById('btn-run-review').onclick = async () => {
    if (game.history.length === 0) return;
    const progWrap = document.getElementById('review-progress-wrap');
    const progFill = document.getElementById('review-progress-fill');
    const progText = document.getElementById('review-progress-text');
    progWrap.classList.remove('hidden');

    reviewData = await runFullGameReview(game.history, startFen, engine, (done, total) => {
      const pct = total ? Math.round((done / total) * 100) : 0;
      progFill.style.width = `${pct}%`;
      progText.textContent = `Analyzing ${done}/${total}...`;
    });

    progWrap.classList.add('hidden');
    document.getElementById('review-summary').classList.remove('hidden');
    document.getElementById('acc-white').textContent = `${reviewData.whiteAccuracy}%`;
    document.getElementById('acc-black').textContent = `${reviewData.blackAccuracy}%`;
    document.getElementById('acpl-white').textContent = `ACPL ${reviewData.whiteAcpl}`;
    document.getElementById('acpl-black').textContent = `ACPL ${reviewData.blackAcpl}`;

    renderReviewPills();
    renderAll();
  };

  document.getElementById('btn-next-mistake').onclick = () => {
    if (!reviewData) return;
    const bad = new Set(['inaccuracy', 'mistake', 'blunder', 'miss']);
    const next = reviewData.moveReviews.find((r) => r.ply > viewPly && bad.has(r.type))
      || reviewData.moveReviews.find((r) => bad.has(r.type));
    if (next) jumpToPly(next.ply);
  };

  document.getElementById('btn-retry-mistake').onclick = () => {
    if (!reviewData || viewPly === 0) return;
    const rev = reviewData.moveReviews[viewPly - 1];
    if (!rev || !rev.bestUci) return;
    retryState = { ply: viewPly, bestUci: rev.bestUci };
    viewPly = viewPly - 1;
    renderAll();
    const fb = document.getElementById('retry-feedback');
    fb.classList.remove('hidden');
    fb.style.color = 'var(--text-secondary)';
    fb.textContent = 'Find a better move on the board!';
  };

  document.getElementById('btn-play-from-here').onclick = () => {
    const g = getGameAtPly(viewPly);
    startFen = g.fen();
    game = new ChessGame(startFen);
    viewPly = 0;
    reviewData = null;
    playerSide = game.turn;
    boardUI.flipped = playerSide === 'b';
    switchMode('play');
    startOrResumeGame(false);
  };
}

function renderReviewPills() {
  if (!reviewData) return;
  const countsEl = document.getElementById('classification-counts');
  countsEl.innerHTML = '';
  for (const [k, meta] of Object.entries(CLASSIFICATIONS)) {
    const n = reviewData.counts[k];
    if (!n) continue;
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'class-pill' + (activeFilter === k ? ' active' : '');
    pill.style.borderLeft = `3px solid ${meta.color}`;
    pill.textContent = `${meta.symbol} ${meta.label}: ${n}`;
    pill.onclick = () => {
      if (activeFilter === k) {
        activeFilter = null;
      } else {
        activeFilter = k;
        const match = reviewData.moveReviews.find((r) => r.ply > viewPly && r.type === k)
          || reviewData.moveReviews.find((r) => r.type === k);
        if (match) jumpToPly(match.ply);
      }
      renderReviewPills();
      renderMoveList();
    };
    countsEl.appendChild(pill);
  }
}

function bindGamesControls() {
  document.getElementById('btn-clear-games').onclick = () => {
    localStorage.removeItem(SAVED_KEY);
    renderSavedGames();
  };
  document.getElementById('btn-games-import').onclick = () => {
    document.getElementById('btn-open-pgn').click();
  };
  document.getElementById('btn-games-export').onclick = () => {
    navigator.clipboard?.writeText(game.toPgn());
  };
}

function bindEditorControls() {
  const pal = document.getElementById('editor-palette');
  const pieces = ['K', 'Q', 'R', 'B', 'N', 'P', null, 'k', 'q', 'r', 'b', 'n', 'p'];
  pal.innerHTML = '';
  for (const p of pieces) {
    const btn = document.createElement('button');
    btn.className = 'pal-btn' + (p === editorPiece ? ' active' : '');
    btn.innerHTML = p ? getPieceSvg(p) : '🗑';
    btn.title = p ? p : 'Erase Square';
    btn.onclick = () => {
      pal.querySelectorAll('.pal-btn').forEach((x) => x.classList.remove('active'));
      btn.classList.add('active');
      editorPiece = p;
    };
    pal.appendChild(btn);
  }

  document.querySelectorAll('#editor-turn .seg-btn').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('#editor-turn .seg-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      game.turn = b.dataset.turn;
      syncEditorFen();
    };
  });

  ['K', 'Q', 'k', 'q'].forEach((flag) => {
    document.getElementById(`ed-${flag}`).onchange = (e) => {
      game.castling[flag] = e.target.checked;
      syncEditorFen();
    };
  });

  document.getElementById('btn-editor-clear').onclick = () => {
    game = new ChessGame('8/8/8/8/8/8/8/8 w - - 0 1');
    syncEditorFen();
    boardUI.setGame(game);
  };

  document.getElementById('btn-editor-startpos').onclick = () => {
    game = new ChessGame(START_FEN);
    syncEditorFen();
    boardUI.setGame(game);
  };

  document.getElementById('btn-editor-analyze').onclick = () => {
    try {
      const fen = document.getElementById('editor-fen-input').value.trim();
      game = new ChessGame(fen);
      startFen = fen;
      viewPly = 0;
      reviewData = null;
      switchMode('analyze');
    } catch {
      sound.playError();
    }
  };
}

function syncEditorFen() {
  document.getElementById('editor-fen-input').value = game.fen();
}

function handleCustomSquareClick(sq) {
  if (mode === 'editor') {
    game.board[sq] = editorPiece;
    syncEditorFen();
    boardUI.render();
    return true;
  }
  return false;
}

// --- Modals (Engine Manager, Lichess/Chess.com/PGN Import, Game Over) ---
function bindModals() {
  document.querySelectorAll('.modal-close').forEach((btn) => {
    btn.onclick = () => document.getElementById(btn.dataset.close).classList.add('hidden');
  });

  document.getElementById('btn-engine-status').onclick = () => {
    document.getElementById('engine-modal').classList.remove('hidden');
  };

  const srcSelect = document.getElementById('engine-source-select');
  let importedBlobUrl = '';
  srcSelect.onchange = () => {
    document.getElementById('engine-import-group').classList.toggle('hidden', srcSelect.value !== 'import-file');
    document.getElementById('engine-ws-group').classList.toggle('hidden', srcSelect.value !== 'websocket');
    document.getElementById('engine-url-group').classList.toggle('hidden', srcSelect.value !== 'custom-url');
  };

  document.getElementById('engine-file-input').onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (importedBlobUrl) URL.revokeObjectURL(importedBlobUrl);
      importedBlobUrl = URL.createObjectURL(file);
      document.getElementById('engine-test-status').textContent = `Selected: ${file.name} — click Connect & Apply`;
    }
  };

  document.getElementById('btn-apply-engine').onclick = async () => {
    const statusEl = document.getElementById('engine-test-status');
    statusEl.textContent = 'Connecting...';
    const mpv = parseInt(document.getElementById('engine-multipv').value, 10) || 3;
    document.getElementById('analyze-lines-select').value = String(mpv);
    const res = await engine.init({
      source: srcSelect.value,
      wsUrl: document.getElementById('engine-ws-url').value.trim(),
      customUrl: document.getElementById('engine-custom-url').value.trim(),
      importedBlobUrl,
      depth: parseInt(document.getElementById('engine-depth').value, 10) || 14,
      multiPv: mpv
    });
    if (res.ok) {
      statusEl.textContent = `Connected: ${res.name}`;
      setEngineStatus('ready', res.name);
      document.getElementById('engine-modal').classList.add('hidden');
      if (mode === 'analyze') triggerLiveAnalysis();
    } else {
      statusEl.textContent = `Error: ${res.error} (using ${res.name})`;
      setEngineStatus('ready', res.name);
    }
  };

  document.getElementById('btn-open-pgn').onclick = () => {
    document.getElementById('modal-fen-input').value = getGameAtPly(viewPly).fen();
    document.getElementById('modal-pgn-input').value = game.toPgn();
    document.getElementById('import-status').textContent = '';
    document.getElementById('pgn-modal').classList.remove('hidden');
  };

  // Lichess Direct Game Fetch
  document.getElementById('btn-fetch-lichess').onclick = async () => {
    const raw = document.getElementById('lichess-url-input').value.trim();
    const status = document.getElementById('import-status');
    const match = raw.match(/(?:lichess\.org\/)?([a-zA-Z0-9]{8})/);
    if (!match) { status.textContent = 'Invalid Lichess game URL or ID'; return; }
    status.textContent = 'Fetching from Lichess...';
    try {
      const res = await fetch(`https://lichess.org/game/export/${match[1]}?evals=false&clocks=false`, {
        headers: { Accept: 'application/x-chess-pgn' }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const pgn = await res.text();
      document.getElementById('modal-pgn-input').value = pgn;
      status.textContent = 'Loaded Lichess PGN — click Load PGN!';
    } catch (err) {
      status.textContent = `Lichess fetch failed: ${err.message}`;
    }
  };

  // Chess.com Recent Games Fetch
  document.getElementById('btn-fetch-chesscom').onclick = async () => {
    const user = document.getElementById('chesscom-user-input').value.trim().toLowerCase();
    const status = document.getElementById('import-status');
    const list = document.getElementById('chesscom-games-list');
    if (!user) return;
    status.textContent = 'Fetching Chess.com archives...';
    list.classList.add('hidden');
    try {
      const archRes = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/archives`);
      if (!archRes.ok) throw new Error(`User not found (${archRes.status})`);
      const { archives } = await archRes.json();
      if (!archives || archives.length === 0) throw new Error('No games found');
      const latestRes = await fetch(archives[archives.length - 1]);
      const { games } = await latestRes.json();
      const recent = (games || []).slice(-10).reverse();
      list.innerHTML = '';
      for (const cg of recent) {
        const item = document.createElement('div');
        item.className = 'saved-game-item';
        item.innerHTML = `
          <div class="sg-meta">
            <span class="sg-title">${cg.white.username} vs ${cg.black.username}</span>
            <span class="sg-sub">${cg.time_class} · ${cg.rules}</span>
          </div>
          <span class="sg-result">Load</span>
        `;
        item.onclick = () => {
          document.getElementById('modal-pgn-input').value = cg.pgn || '';
          status.textContent = 'Selected game — click Load PGN!';
        };
        list.appendChild(item);
      }
      list.classList.remove('hidden');
      status.textContent = `Found ${recent.length} recent games`;
    } catch (err) {
      status.textContent = `Chess.com fetch failed: ${err.message}`;
    }
  };

  document.getElementById('btn-load-fen').onclick = () => {
    try {
      const fen = document.getElementById('modal-fen-input').value.trim();
      game = new ChessGame(fen);
      startFen = fen;
      viewPly = 0;
      reviewData = null;
      activeFilter = null;
      document.getElementById('pgn-modal').classList.add('hidden');
      switchMode('analyze');
    } catch {
      sound.playError();
    }
  };

  document.getElementById('pgn-file-input').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const text = await file.text();
    document.getElementById('modal-pgn-input').value = text;
    document.getElementById('import-status').textContent = `Loaded ${file.name} — opening in Analyze...`;
    document.getElementById('btn-load-pgn').click();
  };

  document.getElementById('btn-load-pgn').onclick = () => {
    try {
      const pgn = document.getElementById('modal-pgn-input').value.trim();
      const loaded = new ChessGame();
      loaded.loadPgn(pgn);
      game = loaded;
      startFen = START_FEN;
      viewPly = game.history.length;
      reviewData = null;
      activeFilter = null;
      document.getElementById('pgn-modal').classList.add('hidden');
      switchMode('analyze');
    } catch {
      sound.playError();
    }
  };

  document.getElementById('btn-copy-pgn').onclick = () => {
    navigator.clipboard?.writeText(document.getElementById('modal-pgn-input').value);
  };

  document.getElementById('btn-gameover-new').onclick = () => {
    document.getElementById('gameover-modal').classList.add('hidden');
    startOrResumeGame(true);
  };

  document.getElementById('btn-gameover-review').onclick = () => {
    document.getElementById('gameover-modal').classList.add('hidden');
    switchMode('analyze');
    document.getElementById('btn-run-review').click();
  };
}

function bindKeyboard() {
  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    if (e.key === 'ArrowLeft') jumpToPly(viewPly - 1);
    else if (e.key === 'ArrowRight') jumpToPly(viewPly + 1);
    else if (e.key === 'Home') jumpToPly(0);
    else if (e.key === 'End') jumpToPly(game.history.length);
    else if (e.key.toLowerCase() === 'f') {
      boardUI.flipped = !boardUI.flipped;
      renderAll();
    }
  });
}

init();
