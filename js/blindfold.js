/**
 * Caissa Blindfold Training Suite
 * 6 Drills: Coordinates, Square Color, Knight Pathfinding, Lines & Diagonals, Position Memory, Blindfold Tactics
 */
import { ChessGame, idxToSq, isLightSquare, sqToIdx } from './chess-core.js';
import { sound } from './sound.js';

const BLINDFOLD_TACTICS = [
  {
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    desc: 'White: Kg1, Rd1, pawns f2,g2,h2 | Black: Kg8, pawns f7,g7,h7',
    prompt: 'White to move — Find Mate in 1',
    solutions: ['Rd8#', 'Rd8']
  },
  {
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    desc: 'Scholar’s Mate setup: White Qh5, Bc4 | Black Nc6, Nf6, pawns e5, f7',
    prompt: 'White to move — Find Mate in 1',
    solutions: ['Qxf7#', 'Qxf7']
  },
  {
    fen: '5rk1/5Npp/8/8/8/8/8/4R1K1 w - - 0 1',
    desc: 'White: Kg1, Re1, Nf7 | Black: Kg8, Rf8, pawns g7, h7',
    prompt: 'White to move — Find the winning smothered/back-rank tactic',
    solutions: ['Nh6+', 'Nh6', 'Re8']
  },
  {
    fen: '6k1/3Q1ppp/8/8/8/8/6PP/6K1 w - - 0 1',
    desc: 'White: Kg1, Qd7, pawns g2,h2 | Black: Kg8, pawns f7,g7,h7',
    prompt: 'White to move — Find Mate in 1',
    solutions: ['Qd8#', 'Qd8', 'Qe8#', 'Qe8']
  }
];

function knightDistance(a, b) {
  if (a === b) return 0;
  const visited = new Set([a]);
  const queue = [[a, 0]];
  const offsets = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  while (queue.length > 0) {
    const [sq, d] = queue.shift();
    const r = Math.floor(sq / 8), f = sq % 8;
    for (const [dr, df] of offsets) {
      const nr = r + dr, nf = f + df;
      if (nr < 0 || nr >= 8 || nf < 0 || nf >= 8) continue;
      const nsq = nr * 8 + nf;
      if (nsq === b) return d + 1;
      if (!visited.has(nsq)) {
        visited.add(nsq);
        queue.push([nsq, d + 1]);
      }
    }
  }
  return -1;
}

export class BlindfoldTrainer {
  constructor(boardUI, { onBoardUpdate } = {}) {
    this.boardUI = boardUI;
    this.onBoardUpdate = onBoardUpdate;
    this.drill = 'coords';
    this.streak = 0;
    this.score = 0;
    this.attempts = 0;
    this.correct = 0;
    this.best = parseInt(localStorage.getItem('caissa_bf_best') || '0', 10);
    this.target = null;
    this.memoryGame = null;
    this.memoryTimer = null;
  }

  startDrill(drillName) {
    this.drill = drillName;
    clearTimeout(this.memoryTimer);
    this.nextQuestion();
  }

  _randSq() {
    return Math.floor(Math.random() * 64);
  }

  nextQuestion() {
    const promptEl = document.getElementById('bf-prompt');
    const subEl = document.getElementById('bf-subprompt');
    const ctrlEl = document.getElementById('bf-controls');
    const fbEl = document.getElementById('bf-feedback');
    fbEl.textContent = '';
    fbEl.className = 'bf-feedback';
    ctrlEl.innerHTML = '';

    if (this.drill === 'coords') {
      const sq = this._randSq();
      this.target = { sq };
      this.boardUI.setGame(new ChessGame('8/8/8/8/8/8/8/8 w - - 0 1'));
      promptEl.textContent = 'Click the target square on the board';
      subEl.textContent = idxToSq(sq);
    } else if (this.drill === 'colors') {
      const sq = this._randSq();
      this.target = { sq, light: isLightSquare(sq) };
      this.boardUI.setGame(new ChessGame('8/8/8/8/8/8/8/8 w - - 0 1'));
      promptEl.textContent = 'Is this square Light or Dark?';
      subEl.textContent = idxToSq(sq);
      this._addChoiceButtons(ctrlEl, [
        { label: 'Light Square', val: true },
        { label: 'Dark Square', val: false }
      ], (val) => this._grade(val === this.target.light, idxToSq(sq) + (this.target.light ? ' is Light' : ' is Dark')));
    } else if (this.drill === 'knight') {
      const a = this._randSq();
      let b = this._randSq();
      while (b === a) b = this._randSq();
      const dist = knightDistance(a, b);
      this.target = { a, b, dist };
      const g = new ChessGame('8/8/8/8/8/8/8/8 w - - 0 1');
      g.board[a] = 'N';
      this.boardUI.setGame(g);
      promptEl.textContent = 'Minimum knight moves from ' + idxToSq(a) + ' to ' + idxToSq(b) + '?';
      subEl.textContent = `${idxToSq(a)} → ${idxToSq(b)}`;
      this._addChoiceButtons(ctrlEl, [1, 2, 3, 4, 5].map((n) => ({ label: `${n}`, val: n })), (val) => {
        this._grade(val === dist, `Shortest knight path is ${dist} moves`);
      });
    } else if (this.drill === 'diagonal') {
      const a = this._randSq();
      let b = this._randSq();
      while (b === a) b = this._randSq();
      const ar = Math.floor(a / 8), af = a % 8;
      const br = Math.floor(b / 8), bf = b % 8;
      let rel = 'none';
      if (ar === br) rel = 'rank';
      else if (af === bf) rel = 'file';
      else if (Math.abs(ar - br) === Math.abs(af - bf)) rel = 'diag';
      this.target = { a, b, rel };
      this.boardUI.setGame(new ChessGame('8/8/8/8/8/8/8/8 w - - 0 1'));
      promptEl.textContent = 'How are these two squares aligned?';
      subEl.textContent = `${idxToSq(a)} & ${idxToSq(b)}`;
      this._addChoiceButtons(ctrlEl, [
        { label: 'Diagonal', val: 'diag' },
        { label: 'Same Rank', val: 'rank' },
        { label: 'Same File', val: 'file' },
        { label: 'None', val: 'none' }
      ], (val) => this._grade(val === rel, `${idxToSq(a)} & ${idxToSq(b)}: ${rel}`));
    } else if (this.drill === 'memory') {
      const g = new ChessGame('8/8/8/8/8/8/8/8 w - - 0 1');
      const pool = ['K', 'Q', 'R', 'k', 'r', 'n'];
      const placed = [];
      for (const p of pool) {
        let sq = this._randSq();
        while (g.board[sq]) sq = this._randSq();
        g.board[sq] = p;
        placed.push({ sq, p });
      }
      this.target = { placed, guessed: new Set(), phase: 'memorize' };
      this.boardUI.setGame(g);
      promptEl.textContent = 'Memorize all piece squares (4 seconds)...';
      subEl.textContent = 'Study Board';
      this.memoryTimer = setTimeout(() => {
        this.target.phase = 'recall';
        this.boardUI.setGame(new ChessGame('8/8/8/8/8/8/8/8 w - - 0 1'));
        promptEl.textContent = 'Click all 6 squares that had pieces!';
        subEl.textContent = `0 / ${placed.length} found`;
      }, 4000);
    } else if (this.drill === 'tactics') {
      const puzzle = BLINDFOLD_TACTICS[Math.floor(Math.random() * BLINDFOLD_TACTICS.length)];
      this.target = puzzle;
      const g = new ChessGame(puzzle.fen);
      this.boardUI.blindfoldMode = 'full';
      this.boardUI.setGame(g);
      promptEl.textContent = puzzle.prompt;
      subEl.textContent = puzzle.desc;
      const input = document.createElement('input');
      input.className = 'san-input';
      input.placeholder = 'Type SAN (e.g. Rd8#)';
      const btn = document.createElement('button');
      btn.className = 'btn-primary';
      btn.textContent = 'Submit';
      const check = () => {
        const val = input.value.trim().replace(/[+#!?]+$/g, '');
        const ok = puzzle.solutions.some((s) => s.replace(/[+#!?]+$/g, '') === val);
        this._grade(ok, `Solution: ${puzzle.solutions[0]}`);
      };
      btn.onclick = check;
      input.onkeydown = (e) => { if (e.key === 'Enter') check(); };
      ctrlEl.append(input, btn);
    }
    this._updateStats();
  }

  _addChoiceButtons(container, items, onPick) {
    for (const item of items) {
      const btn = document.createElement('button');
      btn.className = 'btn-secondary';
      btn.textContent = item.label;
      btn.onclick = () => onPick(item.val);
      container.appendChild(btn);
    }
  }

  handleBoardClick(sq) {
    if (this.drill === 'coords' && this.target) {
      this._grade(sq === this.target.sq, `Clicked ${idxToSq(sq)} (target ${idxToSq(this.target.sq)})`);
      return true;
    }
    if (this.drill === 'memory' && this.target?.phase === 'recall') {
      const match = this.target.placed.find((item) => item.sq === sq);
      const subEl = document.getElementById('bf-subprompt');
      if (match) {
        this.target.guessed.add(sq);
        this.boardUI.game.board[sq] = match.p;
        this.boardUI.render();
        sound.playSuccess();
        subEl.textContent = `${this.target.guessed.size} / ${this.target.placed.length} found`;
        if (this.target.guessed.size === this.target.placed.length) {
          this._grade(true, 'All pieces recalled!');
        }
      } else {
        this._grade(false, `Empty square ${idxToSq(sq)}`);
      }
      return true;
    }
    return false;
  }

  _grade(isCorrect, message) {
    this.attempts++;
    const fbEl = document.getElementById('bf-feedback');
    if (isCorrect) {
      this.correct++;
      this.streak++;
      this.score += 10 + this.streak * 2;
      if (this.score > this.best) {
        this.best = this.score;
        localStorage.setItem('caissa_bf_best', String(this.best));
      }
      fbEl.textContent = `✓ ${message}`;
      fbEl.className = 'bf-feedback ok';
      sound.playSuccess();
      setTimeout(() => this.nextQuestion(), 900);
    } else {
      this.streak = 0;
      fbEl.textContent = `✕ ${message}`;
      fbEl.className = 'bf-feedback err';
      sound.playError();
      setTimeout(() => this.nextQuestion(), 1400);
    }
    this._updateStats();
  }

  _updateStats() {
    document.getElementById('bf-streak').textContent = `Streak: ${this.streak}`;
    document.getElementById('bf-score').textContent = String(this.score);
    const acc = this.attempts ? Math.round((this.correct / this.attempts) * 100) : 100;
    document.getElementById('bf-acc').textContent = `${acc}%`;
    document.getElementById('bf-best').textContent = String(this.best);
  }
}
