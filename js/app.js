/**
 * Caissa Main Application Controller
 */
import { ChessGame, START_FEN, idxToSq, pieceColor, sqToIdx } from './chess-core.js';
import { BoardUI, getPieceSvg } from './board-ui.js';
import { EngineManager } from './engine-manager.js';
import { CLASSIFICATIONS, cpToWinProb, formatEval, renderEvalGraph, runFullGameReview } from './analysis.js';
import { BlindfoldTrainer } from './blindfold.js';
import { sound } from './sound.js';

const engine = new EngineManager();
let game = new ChessGame(START_FEN);
let startFen = START_FEN;
let viewPly = 0; // 0..game.history.length
let mode = 'play'; // 'play' | 'analyze' | 'blindfold' | 'editor'
let playerSide = 'w';
let selectedSidePref = 'w';
let elo = 1500;
let baseTimeSec = 600;
let incSec = 0;
let clocks = { w: 600, b: 600 };
let clockTimer = null;
let gameActive = false;
let showBestArrow = true;
let reviewData = null;
let editorPiece = 'P';
let deferredInstallPrompt = null;

const boardEl = document.getElementById('board-container');
const boardUI = new BoardUI(boardEl, {
  onMove: (move) => handleUserMove(move),
  onSquareClick: (sq) => handleCustomSquareClick(sq)
});

const blindfoldTrainer = new BlindfoldTrainer(boardUI);

// --- Initialization ---
async function init() {
  registerServiceWorker();
  bindNavigation();
  bindBoardControls();
  bindPlayControls();
  bindAnalyzeControls();
  bindBlindfoldControls();
  bindEditorControls();
  bindModals();
  bindKeyboard();

  setEngineStatus('busy', 'Loading Engine...');
  const res = await engine.init({ source: 'builtin' });
  setEngineStatus(res.ok ? 'ready' : 'error', res.name || 'Engine');

  setupNewGame();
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

  if (mode === 'play') {
    boardUI.interactive = true;
    boardUI.blindfoldMode = document.getElementById('play-blindfold-select').value;
    updateNoBoardOverlay();
    renderAll();
  } else if (mode === 'analyze') {
    boardUI.interactive = true;
    boardUI.blindfoldMode = 'normal';
    document.getElementById('noboard-overlay').classList.add('hidden');
    renderAll();
    triggerLiveAnalysis();
  } else if (mode === 'blindfold') {
    boardUI.interactive = false;
    boardUI.blindfoldMode = document.getElementById('bf-visibility-select').value;
    document.getElementById('noboard-overlay').classList.add('hidden');
    blindfoldTrainer.startDrill(blindfoldTrainer.drill);
  } else if (mode === 'editor') {
    boardUI.interactive = false;
    boardUI.blindfoldMode = 'normal';
    document.getElementById('noboard-overlay').classList.add('hidden');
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
    if (viewPly !== game.history.length) {
      viewPly = game.history.length;
    }
    const rec = game.makeMove(move);
    if (!rec) return;
    viewPly = game.history.length;
    if (baseTimeSec > 0) clocks[playerSide] += incSec;
    playMoveSound(rec);
    renderAll();

    const st = game.status();
    if (st.over) {
      endGame(st);
    } else {
      requestEngineMove();
    }
  } else if (mode === 'analyze') {
    if (viewPly < game.history.length) {
      // Truncate forward history if branching
      const prefix = game.history.slice(0, viewPly);
      game = new ChessGame(startFen);
      for (const h of prefix) game.makeMove(h.uci);
      reviewData = null;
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
      renderAll();
      const st = game.status();
      if (st.over) endGame(st);
      else document.getElementById('play-status-badge').textContent = 'Your Turn';
    }
  }
}

function setupNewGame() {
  clearInterval(clockTimer);
  startFen = START_FEN;
  game = new ChessGame(START_FEN);
  viewPly = 0;
  reviewData = null;
  document.getElementById('review-summary').classList.add('hidden');

  if (selectedSidePref === 'random') {
    playerSide = Math.random() < 0.5 ? 'w' : 'b';
  } else {
    playerSide = selectedSidePref;
  }

  boardUI.flipped = playerSide === 'b';
  boardUI.playerColor = playerSide;
  boardUI.lastMove = null;
  boardUI.clearArrows();
  boardUI.badge = null;

  clocks = { w: baseTimeSec, b: baseTimeSec };
  gameActive = true;
  document.getElementById('play-status-badge').textContent = playerSide === 'w' ? 'Your Turn' : 'Engine Turn';

  if (baseTimeSec > 0) {
    clockTimer = setInterval(tickClock, 1000);
  }

  renderAll();
  if (playerSide === 'b') {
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
  clearInterval(clockTimer);
  sound.playGameEnd();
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

  // Show review badge on board if available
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
  renderOpening(displayGame);
  updateClockDisplay();
  updateNoBoardOverlay(lastRec, displayGame);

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

function renderOpening(displayGame) {
  const temp = new ChessGame(startFen);
  for (let i = 0; i < viewPly && i < game.history.length; i++) {
    temp.makeMove(game.history[i].uci);
  }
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

function updateNoBoardOverlay(lastRec, displayGame) {
  const overlay = document.getElementById('noboard-overlay');
  const sel = document.getElementById('play-blindfold-select').value;
  if (mode === 'play' && sel === 'noboard') {
    overlay.classList.remove('hidden');
    document.getElementById('noboard-last-move').textContent = lastRec ? lastRec.san : 'Game Start';
    document.getElementById('noboard-turn').textContent =
      (displayGame || game).turn === 'w' ? 'White to move' : 'Black to move';
  } else {
    overlay.classList.add('hidden');
  }
}

function jumpToPly(ply) {
  viewPly = Math.max(0, Math.min(game.history.length, ply));
  renderAll();
  if (mode === 'analyze') triggerLiveAnalysis();
}

// --- Live Analysis ---
function triggerLiveAnalysis() {
  if (mode !== 'analyze') return;
  const enabled = document.getElementById('toggle-live-engine').checked;
  if (!enabled) {
    engine.stop();
    boardUI.setSystemArrows([]);
    return;
  }

  const displayGame = getGameAtPly(viewPly);
  const fen = displayGame.fen();
  const sign = displayGame.turn === 'w' ? 1 : -1;

  engine.analyze(fen, { depth: engine.depth, multipv: engine.multiPv }, (lines) => {
    if (mode !== 'analyze' || getGameAtPly(viewPly).fen() !== fen) return;
    if (lines.length === 0) return;

    const top = lines[0];
    document.getElementById('analysis-depth').textContent = `Depth ${top.depth}`;
    const cpW = top.cp !== null ? top.cp * sign : 0;
    const mateW = top.mate !== null ? top.mate * sign : null;
    updateEvalBar(cpW, mateW);

    // Draw best-move arrow
    if (showBestArrow && top.pv[0]) {
      const from = sqToIdx(top.pv[0].slice(0, 2));
      const to = sqToIdx(top.pv[0].slice(2, 4));
      boardUI.setSystemArrows([{ from, to, color: '#3b82f6' }]);
    } else {
      boardUI.setSystemArrows([]);
    }

    // Render PV lines in SAN
    const pvList = document.getElementById('pv-list');
    pvList.innerHTML = '';
    for (const line of lines) {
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
      for (const uci of line.pv.slice(0, 7)) {
        const r = temp.makeMove(uci);
        if (!r) break;
        sans.push(r.san);
      }
      movesEl.textContent = sans.join(' ');
      row.append(scoreEl, movesEl);
      row.onclick = () => {
        if (line.pv[0]) {
          const r = game.makeMove(line.pv[0]);
          if (r) {
            viewPly = game.history.length;
            playMoveSound(r);
            renderAll();
            triggerLiveAnalysis();
          }
        }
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

  // SAN Input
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

  // Voice Move Input (Web Speech API)
  const voiceBtn = document.getElementById('btn-voice-move');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    voiceBtn.title = 'Voice input not supported in this browser';
  }
  voiceBtn.onclick = () => {
    if (!SR) return;
    const rec = new SR();
    rec.lang = 'en-US';
    rec.interimResults = false;
    voiceBtn.style.color = 'var(--accent)';
    rec.onresult = (e) => {
      const spoken = e.results[0][0].transcript
        .toLowerCase()
        .replace(/knight/g, 'N')
        .replace(/bishop/g, 'B')
        .replace(/rook/g, 'R')
        .replace(/queen/g, 'Q')
        .replace(/king/g, 'K')
        .replace(/takes/g, 'x')
        .replace(/castle kingside|short castle/g, 'O-O')
        .replace(/castle queenside|long castle/g, 'O-O-O')
        .replace(/\s+/g, '');
      document.getElementById('san-input').value = spoken;
      document.getElementById('san-form').requestSubmit();
    };
    rec.onend = () => { voiceBtn.style.color = ''; };
    rec.start();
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

  document.getElementById('play-blindfold-select').onchange = (e) => {
    boardUI.blindfoldMode = e.target.value;
    updateNoBoardOverlay();
    boardUI.render();
  };

  document.getElementById('btn-new-game').onclick = () => setupNewGame();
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
  document.getElementById('btn-toggle-arrows').onclick = (e) => {
    showBestArrow = !showBestArrow;
    e.target.textContent = `Best Arrow: ${showBestArrow ? 'On' : 'Off'}`;
    triggerLiveAnalysis();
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

    const countsEl = document.getElementById('classification-counts');
    countsEl.innerHTML = '';
    for (const [k, meta] of Object.entries(CLASSIFICATIONS)) {
      const n = reviewData.counts[k];
      if (!n) continue;
      const pill = document.createElement('span');
      pill.className = 'class-pill';
      pill.style.borderLeft = `3px solid ${meta.color}`;
      pill.textContent = `${meta.symbol} ${meta.label}: ${n}`;
      countsEl.appendChild(pill);
    }

    renderAll();
  };
}

function bindBlindfoldControls() {
  document.querySelectorAll('.drill-btn').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('.drill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      blindfoldTrainer.startDrill(btn.dataset.drill);
    };
  });

  document.getElementById('bf-visibility-select').onchange = (e) => {
    boardUI.blindfoldMode = e.target.value;
    boardUI.render();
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
  if (mode === 'blindfold') {
    return blindfoldTrainer.handleBoardClick(sq);
  }
  if (mode === 'editor') {
    game.board[sq] = editorPiece;
    syncEditorFen();
    boardUI.render();
    return true;
  }
  return false;
}

// --- Modals (Engine Manager, PGN/FEN, Game Over) ---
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
    const res = await engine.init({
      source: srcSelect.value,
      wsUrl: document.getElementById('engine-ws-url').value.trim(),
      customUrl: document.getElementById('engine-custom-url').value.trim(),
      importedBlobUrl,
      depth: parseInt(document.getElementById('engine-depth').value, 10) || 14,
      multiPv: parseInt(document.getElementById('engine-multipv').value, 10) || 3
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
    document.getElementById('pgn-modal').classList.remove('hidden');
  };

  document.getElementById('btn-load-fen').onclick = () => {
    try {
      const fen = document.getElementById('modal-fen-input').value.trim();
      game = new ChessGame(fen);
      startFen = fen;
      viewPly = 0;
      reviewData = null;
      document.getElementById('pgn-modal').classList.add('hidden');
      renderAll();
      triggerLiveAnalysis();
    } catch {
      sound.playError();
    }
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
      document.getElementById('pgn-modal').classList.add('hidden');
      renderAll();
      triggerLiveAnalysis();
    } catch {
      sound.playError();
    }
  };

  document.getElementById('btn-copy-pgn').onclick = () => {
    navigator.clipboard?.writeText(document.getElementById('modal-pgn-input').value);
  };

  document.getElementById('btn-gameover-new').onclick = () => {
    document.getElementById('gameover-modal').classList.add('hidden');
    setupNewGame();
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
