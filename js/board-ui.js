/**
 * Caissa Board UI — Crisp SVG Pieces, Drag-and-Drop + Click-to-Move, Arrows & Badges
 */
import { FILES, RANKS, idxToSq, isLightSquare, pieceColor } from './chess-core.js';

export function getPieceSvg(piece) {
  const isW = piece === piece.toUpperCase();
  const fill = isW ? '#ffffff' : '#1b1e23';
  const stroke = isW ? '#1b1e23' : '#0b0d10';
  const detail = isW ? '#1b1e23' : '#d1d5db';
  const t = piece.toLowerCase();

  let body = '';
  if (t === 'p') {
    body = `<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
  } else if (t === 'r') {
    body = `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/>
      <path d="M34 14l-3 3H14l-3-3"/>
      <path d="M31 17v12.5H14V17"/>
      <path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/>
      <path d="M11 14h23" fill="none"/>
    </g>`;
  } else if (t === 'n') {
    body = `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18"/>
      <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10"/>
      <circle cx="15" cy="15.5" r="1.2" fill="${detail}" stroke="none"/>
    </g>`;
  } else if (t === 'b') {
    body = `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/>
      <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
      <circle cx="22.5" cy="8" r="2.2"/>
      <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke="${detail}" fill="none"/>
    </g>`;
  } else if (t === 'q') {
    body = `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="6" cy="12" r="2.2"/>
      <circle cx="14" cy="9" r="2.2"/>
      <circle cx="22.5" cy="8" r="2.2"/>
      <circle cx="31" cy="9" r="2.2"/>
      <circle cx="39" cy="12" r="2.2"/>
      <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>
      <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
      <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" stroke="${detail}" fill="none"/>
    </g>`;
  } else if (t === 'k') {
    body = `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M22.5 11.63V6M20 8h5" stroke="${stroke}" fill="none"/>
      <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>
      <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/>
      <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke="${detail}" fill="none"/>
    </g>`;
  }

  return `<svg class="piece-svg" viewBox="0 0 45 45" aria-hidden="true">${body}</svg>`;
}

export class BoardUI {
  constructor(containerEl, { onMove, onSquareClick } = {}) {
    this.container = containerEl;
    this.onMove = onMove;
    this.onSquareClick = onSquareClick;
    this.flipped = false;
    this.selectedSq = -1;
    this.legalTargets = new Map();
    this.lastMove = null;
    this.checkSq = -1;
    this.showCoords = true;
    this.userHighlights = new Set();
    this.arrows = [];
    this.badge = null;
    this.interactive = true;

    this._rightDragStart = -1;
    this._drag = null; // { sq, piece, startX, startY, active, ghostEl, size }
    this._bindEvents();
  }

  _bindEvents() {
    this.container.addEventListener('contextmenu', (e) => e.preventDefault());

    this.container.addEventListener('pointerdown', (e) => {
      const sqEl = e.target.closest('.square');
      if (!sqEl) return;
      const sq = parseInt(sqEl.dataset.sq, 10);

      if (e.button === 2) {
        this._rightDragStart = sq;
        return;
      }
      if (e.button !== 0) return;

      // Clear user drawings on left click
      if (this.userHighlights.size > 0 || this.arrows.some((a) => !a.system)) {
        this.userHighlights.clear();
        this.arrows = this.arrows.filter((a) => a.system);
        this._renderArrows();
        this.container.querySelectorAll('.user-highlight').forEach((el) => el.classList.remove('user-highlight'));
      }

      if (this.onSquareClick) {
        const handled = this.onSquareClick(sq);
        if (handled) return;
      }

      if (!this.interactive || !this.game) return;

      const p = this.game.board[sq];
      // Start potential drag if clicking a piece of the side to move
      if (p && pieceColor(p) === this.game.turn) {
        const rect = sqEl.getBoundingClientRect();
        this._drag = {
          sq,
          piece: p,
          startX: e.clientX,
          startY: e.clientY,
          active: false,
          ghostEl: null,
          size: rect.width
        };
        this.selectedSq = sq;
        this.legalTargets.clear();
        for (const m of this.game.legalMoves(sq)) {
          if (!this.legalTargets.has(m.to)) this.legalTargets.set(m.to, []);
          this.legalTargets.get(m.to).push(m);
        }
        this.render();
      } else {
        this._handleSquareSelect(sq);
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!this._drag) return;
      const dist = Math.hypot(e.clientX - this._drag.startX, e.clientY - this._drag.startY);
      if (!this._drag.active && dist > 5) {
        this._drag.active = true;
        const ghost = document.createElement('div');
        ghost.className = 'drag-ghost';
        ghost.style.width = `${this._drag.size}px`;
        ghost.style.height = `${this._drag.size}px`;
        ghost.innerHTML = getPieceSvg(this._drag.piece);
        document.body.appendChild(ghost);
        this._drag.ghostEl = ghost;
        const originEl = this.container.querySelector(`.square[data-sq="${this._drag.sq}"]`);
        if (originEl) originEl.classList.add('drag-origin');
      }
      if (this._drag.active && this._drag.ghostEl) {
        this._drag.ghostEl.style.left = `${e.clientX}px`;
        this._drag.ghostEl.style.top = `${e.clientY}px`;
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 2 && this._rightDragStart >= 0) {
        const sqEl = e.target.closest?.('.square');
        if (sqEl) {
          const endSq = parseInt(sqEl.dataset.sq, 10);
          if (endSq === this._rightDragStart) {
            if (this.userHighlights.has(endSq)) this.userHighlights.delete(endSq);
            else this.userHighlights.add(endSq);
            sqEl.classList.toggle('user-highlight');
          } else {
            this.arrows.push({ from: this._rightDragStart, to: endSq, color: '#22c55e' });
            this._renderArrows();
          }
        }
        this._rightDragStart = -1;
        return;
      }

      if (!this._drag) return;
      const drag = this._drag;
      this._drag = null;

      if (drag.ghostEl) drag.ghostEl.remove();
      const originEl = this.container.querySelector(`.square[data-sq="${drag.sq}"]`);
      if (originEl) originEl.classList.remove('drag-origin');

      if (drag.active) {
        const els = document.elementsFromPoint(e.clientX, e.clientY);
        const targetSqEl = els.find((el) => el.classList?.contains('square'));
        if (targetSqEl) {
          const toSq = parseInt(targetSqEl.dataset.sq, 10);
          if (toSq !== drag.sq && this.legalTargets.has(toSq)) {
            const moves = this.legalTargets.get(toSq);
            if (moves.length > 1 && moves[0].promotion) {
              this._showPromotionPicker(moves);
            } else {
              this.selectedSq = -1;
              this.legalTargets.clear();
              this.onMove?.(moves[0]);
            }
            return;
          }
        }
        // Snap back if invalid drop
        this.selectedSq = -1;
        this.legalTargets.clear();
        this.render();
      }
    });
  }

  setGame(game) {
    this.game = game;
    this.selectedSq = -1;
    this.legalTargets.clear();
    this.render();
  }

  _handleSquareSelect(sq) {
    if (!this.game) return;

    if (this.selectedSq >= 0 && this.legalTargets.has(sq)) {
      const moves = this.legalTargets.get(sq);
      if (moves.length > 1 && moves[0].promotion) {
        this._showPromotionPicker(moves);
      } else {
        this.selectedSq = -1;
        this.legalTargets.clear();
        this.onMove?.(moves[0]);
      }
      return;
    }

    const p = this.game.board[sq];
    if (p && pieceColor(p) === this.game.turn) {
      if (this.selectedSq === sq) {
        this.selectedSq = -1;
        this.legalTargets.clear();
      } else {
        this.selectedSq = sq;
        this.legalTargets.clear();
        for (const m of this.game.legalMoves(sq)) {
          if (!this.legalTargets.has(m.to)) this.legalTargets.set(m.to, []);
          this.legalTargets.get(m.to).push(m);
        }
      }
    } else {
      this.selectedSq = -1;
      this.legalTargets.clear();
    }
    this.render();
  }

  _showPromotionPicker(moves) {
    const modal = document.getElementById('promotion-modal');
    const choices = document.getElementById('promotion-choices');
    const color = pieceColor(moves[0].piece);
    choices.innerHTML = '';
    for (const m of moves) {
      const btn = document.createElement('button');
      btn.className = 'promo-btn';
      const pChar = color === 'w' ? m.promotion.toUpperCase() : m.promotion;
      btn.innerHTML = getPieceSvg(pChar);
      btn.onclick = () => {
        modal.classList.add('hidden');
        this.selectedSq = -1;
        this.legalTargets.clear();
        this.onMove?.(m);
      };
      choices.appendChild(btn);
    }
    modal.classList.remove('hidden');
  }

  setSystemArrows(arrows) {
    this.arrows = this.arrows.filter((a) => !a.system).concat(arrows.map((a) => ({ ...a, system: true })));
    this._renderArrows();
  }

  clearArrows() {
    this.arrows = [];
    this._renderArrows();
  }

  render() {
    if (!this.game) return;
    this.container.innerHTML = '';

    const checkColor = this.game.inCheck() ? this.game.turn : null;
    this.checkSq = checkColor ? this.game.findKing(checkColor) : -1;

    for (let visIdx = 0; visIdx < 64; visIdx++) {
      const sq = this.flipped ? 63 - visIdx : visIdx;
      const r = Math.floor(sq / 8);
      const f = sq % 8;
      const visR = Math.floor(visIdx / 8);
      const visF = visIdx % 8;

      const sqEl = document.createElement('div');
      sqEl.className = `square ${isLightSquare(sq) ? 'light' : 'dark'}`;
      sqEl.dataset.sq = sq;
      sqEl.setAttribute('role', 'gridcell');
      sqEl.setAttribute('aria-label', idxToSq(sq));

      if (this.lastMove && (this.lastMove.from === sq || this.lastMove.to === sq)) {
        sqEl.classList.add('last-move');
      }
      if (this.selectedSq === sq) sqEl.classList.add('selected');
      if (this.checkSq === sq) sqEl.classList.add('in-check');
      if (this.userHighlights.has(sq)) sqEl.classList.add('user-highlight');

      if (this.showCoords) {
        if (visF === 0) {
          const rankLbl = document.createElement('span');
          rankLbl.className = 'coord-rank';
          rankLbl.textContent = RANKS[r];
          sqEl.appendChild(rankLbl);
        }
        if (visR === 7) {
          const fileLbl = document.createElement('span');
          fileLbl.className = 'coord-file';
          fileLbl.textContent = FILES[f];
          sqEl.appendChild(fileLbl);
        }
      }

      const p = this.game.board[sq];
      if (p) {
        sqEl.insertAdjacentHTML('beforeend', getPieceSvg(p));
      }

      if (this.legalTargets.has(sq)) {
        const ind = document.createElement('div');
        ind.className = p ? 'legal-ring' : 'legal-dot';
        sqEl.appendChild(ind);
      }

      if (this.badge && this.badge.sq === sq) {
        const b = document.createElement('div');
        b.className = 'sq-badge';
        b.style.background = this.badge.color;
        b.textContent = this.badge.symbol;
        sqEl.appendChild(b);
      }

      this.container.appendChild(sqEl);
    }

    this._renderArrows();
  }

  _renderArrows() {
    let svg = this.container.querySelector('.arrow-layer');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'arrow-layer');
      svg.setAttribute('viewBox', '0 0 800 800');
      this.container.appendChild(svg);
    }
    svg.innerHTML = `<defs>
      <marker id="arr-green" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 Z" fill="#22c55e" /></marker>
      <marker id="arr-blue" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 Z" fill="#3b82f6" /></marker>
      <marker id="arr-red" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 Z" fill="#ef4444" /></marker>
      <marker id="arr-amber" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 Z" fill="#f59e0b" /></marker>
    </defs>`;

    const sqCenter = (sq) => {
      const vis = this.flipped ? 63 - sq : sq;
      const r = Math.floor(vis / 8);
      const f = vis % 8;
      return { x: f * 100 + 50, y: r * 100 + 50 };
    };

    for (const a of this.arrows) {
      const p1 = sqCenter(a.from);
      const p2 = sqCenter(a.to);
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const x2 = p2.x - ux * 18;
      const y2 = p2.y - uy * 18;
      const marker =
        a.color === '#3b82f6' ? 'url(#arr-blue)' :
        a.color === '#ef4444' ? 'url(#arr-red)' :
        a.color === '#f59e0b' ? 'url(#arr-amber)' : 'url(#arr-green)';

      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', p1.x);
      line.setAttribute('y1', p1.y);
      line.setAttribute('x2', x2);
      line.setAttribute('y2', y2);
      line.setAttribute('stroke', a.color || '#22c55e');
      line.setAttribute('stroke-width', '14');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-opacity', '0.78');
      line.setAttribute('marker-end', marker);
      svg.appendChild(line);
    }
  }
}
