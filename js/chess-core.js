/**
 * Caissa Chess Core — Complete legal chess engine, FEN/SAN/UCI/PGN & ECO Openings
 */

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// Curated ECO Opening Book keyed by SAN move sequence
const ECO_BOOK = new Map([
  ['', { eco: 'A00', name: 'Starting Position' }],
  ['e4', { eco: 'B00', name: "King's Pawn Opening" }],
  ['d4', { eco: 'A40', name: "Queen's Pawn Opening" }],
  ['c4', { eco: 'A10', name: 'English Opening' }],
  ['Nf3', { eco: 'A04', name: 'Réti Opening' }],
  ['e4 e5', { eco: 'C20', name: "King's Pawn Game" }],
  ['e4 e5 Nf3', { eco: 'C40', name: "King's Knight Opening" }],
  ['e4 e5 Nf3 Nc6', { eco: 'C44', name: "King's Knight Game" }],
  ['e4 e5 Nf3 Nc6 Bb5', { eco: 'C60', name: 'Ruy Lopez (Spanish Opening)' }],
  ['e4 e5 Nf3 Nc6 Bb5 a6', { eco: 'C70', name: 'Ruy Lopez: Morphy Defense' }],
  ['e4 e5 Nf3 Nc6 Bb5 Nf6', { eco: 'C65', name: 'Ruy Lopez: Berlin Defense' }],
  ['e4 e5 Nf3 Nc6 Bc4', { eco: 'C50', name: 'Italian Game' }],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5', { eco: 'C50', name: 'Giuoco Piano' }],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6', { eco: 'C55', name: 'Italian Game: Two Knights Defense' }],
  ['e4 e5 Nf3 Nc6 d4', { eco: 'C44', name: 'Scotch Game' }],
  ['e4 e5 Nf3 Nf6', { eco: 'C42', name: "Petrov's Defense" }],
  ['e4 e5 f4', { eco: 'C30', name: "King's Gambit" }],
  ['e4 e5 Bc4', { eco: 'C23', name: "Bishop's Opening" }],
  ['e4 c5', { eco: 'B20', name: 'Sicilian Defense' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', { eco: 'B90', name: 'Sicilian Defense: Najdorf Variation' }],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4', { eco: 'B32', name: 'Sicilian Defense: Open' }],
  ['e4 c5 Nf3 e6', { eco: 'B40', name: 'Sicilian Defense: French Variation' }],
  ['e4 c5 c3', { eco: 'B22', name: 'Sicilian Defense: Alapin Variation' }],
  ['e4 e6', { eco: 'C00', name: 'French Defense' }],
  ['e4 e6 d4 d5', { eco: 'C00', name: 'French Defense' }],
  ['e4 e6 d4 d5 Nc3', { eco: 'C03', name: 'French Defense: Classical / Winawer' }],
  ['e4 e6 d4 d5 e5', { eco: 'C02', name: 'French Defense: Advance Variation' }],
  ['e4 e6 d4 d5 Nd2', { eco: 'C03', name: 'French Defense: Tarrasch Variation' }],
  ['e4 c6', { eco: 'B10', name: 'Caro-Kann Defense' }],
  ['e4 c6 d4 d5', { eco: 'B12', name: 'Caro-Kann Defense' }],
  ['e4 c6 d4 d5 Nc3 dxe4 Nxe4', { eco: 'B15', name: 'Caro-Kann: Main Line' }],
  ['e4 c6 d4 d5 e5', { eco: 'B12', name: 'Caro-Kann: Advance Variation' }],
  ['e4 d5', { eco: 'B01', name: 'Scandinavian Defense' }],
  ['e4 d6', { eco: 'B07', name: 'Pirc Defense' }],
  ['e4 Nf6', { eco: 'B02', name: "Alekhine's Defense" }],
  ['e4 g6', { eco: 'B06', name: 'Modern Defense' }],
  ['d4 d5', { eco: 'D00', name: "Queen's Pawn Game" }],
  ['d4 d5 c4', { eco: 'D06', name: "Queen's Gambit" }],
  ['d4 d5 c4 e6', { eco: 'D30', name: "Queen's Gambit Declined" }],
  ['d4 d5 c4 c6', { eco: 'D10', name: 'Slav Defense' }],
  ['d4 d5 c4 dxc4', { eco: 'D20', name: "Queen's Gambit Accepted" }],
  ['d4 d5 Bf4', { eco: 'D00', name: 'London System' }],
  ['d4 Nf6', { eco: 'A45', name: 'Indian Defense' }],
  ['d4 Nf6 c4 g6', { eco: 'E60', name: "King's Indian Defense" }],
  ['d4 Nf6 c4 e6 Nc3 Bb4', { eco: 'E20', name: 'Nimzo-Indian Defense' }],
  ['d4 Nf6 c4 e6 Nf3 b6', { eco: 'E12', name: "Queen's Indian Defense" }],
  ['d4 Nf6 c4 c5', { eco: 'A56', name: 'Benoni Defense' }],
  ['d4 f5', { eco: 'A80', name: 'Dutch Defense' }],
  ['c4 e5', { eco: 'A20', name: 'English Opening: Reversed Sicilian' }],
  ['c4 Nf6', { eco: 'A15', name: 'English Opening: Anglo-Indian' }]
]);

export function sqToIdx(sq) {
  const f = FILES.indexOf(sq[0]);
  const r = RANKS.indexOf(sq[1]);
  if (f < 0 || r < 0) return -1;
  return r * 8 + f;
}

export function idxToSq(idx) {
  const r = Math.floor(idx / 8);
  const f = idx % 8;
  return FILES[f] + RANKS[r];
}

export function isLightSquare(idx) {
  const r = Math.floor(idx / 8);
  const f = idx % 8;
  return (r + f) % 2 === 0;
}

export function pieceColor(p) {
  if (!p) return null;
  return p === p.toUpperCase() ? 'w' : 'b';
}

export function pieceType(p) {
  return p ? p.toLowerCase() : null;
}

export class ChessGame {
  constructor(fen = START_FEN) {
    this.loadFen(fen);
  }

  loadFen(fen) {
    const parts = fen.trim().split(/\s+/);
    if (parts.length < 4) throw new Error('Invalid FEN');
    const [placement, turn, castling, ep, halfmove = '0', fullmove = '1'] = parts;

    const board = new Array(64).fill(null);
    const rows = placement.split('/');
    if (rows.length !== 8) throw new Error('Invalid FEN placement');

    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') {
          f += parseInt(ch, 10);
        } else {
          board[r * 8 + f] = ch;
          f++;
        }
      }
      if (f !== 8) throw new Error('Invalid FEN row length');
    }

    this.board = board;
    this.turn = turn === 'b' ? 'b' : 'w';
    this.castling = {
      K: castling.includes('K'),
      Q: castling.includes('Q'),
      k: castling.includes('k'),
      q: castling.includes('q')
    };
    this.ep = ep && ep !== '-' ? sqToIdx(ep) : -1;
    this.halfmove = parseInt(halfmove, 10) || 0;
    this.fullmove = parseInt(fullmove, 10) || 1;
    this.history = [];
    this.positionCounts = new Map();
    this._recordPosition();
  }

  cloneState() {
    return {
      board: [...this.board],
      turn: this.turn,
      castling: { ...this.castling },
      ep: this.ep,
      halfmove: this.halfmove,
      fullmove: this.fullmove
    };
  }

  restoreState(s) {
    this.board = [...s.board];
    this.turn = s.turn;
    this.castling = { ...s.castling };
    this.ep = s.ep;
    this.halfmove = s.halfmove;
    this.fullmove = s.fullmove;
  }

  _positionKey() {
    const c =
      (this.castling.K ? 'K' : '') +
      (this.castling.Q ? 'Q' : '') +
      (this.castling.k ? 'k' : '') +
      (this.castling.q ? 'q' : '') || '-';
    return this.board.map((p) => p || '.').join('') + '|' + this.turn + '|' + c + '|' + this.ep;
  }

  _recordPosition() {
    const key = this._positionKey();
    this.positionCounts.set(key, (this.positionCounts.get(key) || 0) + 1);
  }

  fen() {
    let placement = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.board[r * 8 + f];
        if (!p) {
          empty++;
        } else {
          if (empty > 0) {
            placement += empty;
            empty = 0;
          }
          placement += p;
        }
      }
      if (empty > 0) placement += empty;
      if (r < 7) placement += '/';
    }
    const c =
      (this.castling.K ? 'K' : '') +
      (this.castling.Q ? 'Q' : '') +
      (this.castling.k ? 'k' : '') +
      (this.castling.q ? 'q' : '') || '-';
    const ep = this.ep >= 0 ? idxToSq(this.ep) : '-';
    return `${placement} ${this.turn} ${c} ${ep} ${this.halfmove} ${this.fullmove}`;
  }

  findKing(color) {
    const target = color === 'w' ? 'K' : 'k';
    return this.board.indexOf(target);
  }

  isSquareAttacked(sq, byColor) {
    const r = Math.floor(sq / 8);
    const f = sq % 8;

    // Pawns
    const pawnDir = byColor === 'w' ? 1 : -1;
    const pawnChar = byColor === 'w' ? 'P' : 'p';
    const pr = r + pawnDir;
    if (pr >= 0 && pr < 8) {
      if (f - 1 >= 0 && this.board[pr * 8 + f - 1] === pawnChar) return true;
      if (f + 1 < 8 && this.board[pr * 8 + f + 1] === pawnChar) return true;
    }

    // Knights
    const knightChar = byColor === 'w' ? 'N' : 'n';
    const kOffsets = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
    for (const [dr, df] of kOffsets) {
      const nr = r + dr, nf = f + df;
      if (nr >= 0 && nr < 8 && nf >= 0 && nf < 8 && this.board[nr * 8 + nf] === knightChar) return true;
    }

    // King
    const kingChar = byColor === 'w' ? 'K' : 'k';
    for (let dr = -1; dr <= 1; dr++) {
      for (let df = -1; df <= 1; df++) {
        if (dr === 0 && df === 0) continue;
        const nr = r + dr, nf = f + df;
        if (nr >= 0 && nr < 8 && nf >= 0 && nf < 8 && this.board[nr * 8 + nf] === kingChar) return true;
      }
    }

    // Orthogonal (Rook / Queen)
    const rookChar = byColor === 'w' ? 'R' : 'r';
    const queenChar = byColor === 'w' ? 'Q' : 'q';
    const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, df] of ortho) {
      let nr = r + dr, nf = f + df;
      while (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) {
        const p = this.board[nr * 8 + nf];
        if (p) {
          if (p === rookChar || p === queenChar) return true;
          break;
        }
        nr += dr;
        nf += df;
      }
    }

    // Diagonal (Bishop / Queen)
    const bishopChar = byColor === 'w' ? 'B' : 'b';
    const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, df] of diag) {
      let nr = r + dr, nf = f + df;
      while (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) {
        const p = this.board[nr * 8 + nf];
        if (p) {
          if (p === bishopChar || p === queenChar) return true;
          break;
        }
        nr += dr;
        nf += df;
      }
    }

    return false;
  }

  inCheck(color = this.turn) {
    const kSq = this.findKing(color);
    if (kSq < 0) return false;
    return this.isSquareAttacked(kSq, color === 'w' ? 'b' : 'w');
  }

  _generatePseudoMoves(color = this.turn) {
    const moves = [];
    const enemy = color === 'w' ? 'b' : 'w';

    for (let sq = 0; sq < 64; sq++) {
      const p = this.board[sq];
      if (!p || pieceColor(p) !== color) continue;
      const type = pieceType(p);
      const r = Math.floor(sq / 8);
      const f = sq % 8;

      if (type === 'p') {
        const dir = color === 'w' ? -1 : 1;
        const startRank = color === 'w' ? 6 : 1;
        const promoRank = color === 'w' ? 0 : 7;

        // Forward 1
        const f1 = (r + dir) * 8 + f;
        if (r + dir >= 0 && r + dir < 8 && !this.board[f1]) {
          if (r + dir === promoRank) {
            for (const pr of ['q', 'r', 'b', 'n']) {
              moves.push({ from: sq, to: f1, piece: p, promotion: pr });
            }
          } else {
            moves.push({ from: sq, to: f1, piece: p });
            // Forward 2
            if (r === startRank) {
              const f2 = (r + 2 * dir) * 8 + f;
              if (!this.board[f2]) {
                moves.push({ from: sq, to: f2, piece: p, doublePush: true });
              }
            }
          }
        }

        // Captures & En Passant
        for (const df of [-1, 1]) {
          const nf = f + df;
          const nr = r + dir;
          if (nf < 0 || nf >= 8 || nr < 0 || nr >= 8) continue;
          const targetSq = nr * 8 + nf;
          const targetPiece = this.board[targetSq];
          if (targetPiece && pieceColor(targetPiece) === enemy) {
            if (nr === promoRank) {
              for (const pr of ['q', 'r', 'b', 'n']) {
                moves.push({ from: sq, to: targetSq, piece: p, captured: targetPiece, promotion: pr });
              }
            } else {
              moves.push({ from: sq, to: targetSq, piece: p, captured: targetPiece });
            }
          } else if (targetSq === this.ep) {
            const epCapSq = r * 8 + nf;
            moves.push({
              from: sq,
              to: targetSq,
              piece: p,
              captured: this.board[epCapSq],
              epCapture: true
            });
          }
        }
      } else if (type === 'n') {
        const offsets = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (const [dr, df] of offsets) {
          const nr = r + dr, nf = f + df;
          if (nr < 0 || nr >= 8 || nf < 0 || nf >= 8) continue;
          const to = nr * 8 + nf;
          const tp = this.board[to];
          if (!tp || pieceColor(tp) === enemy) {
            moves.push({ from: sq, to, piece: p, captured: tp || undefined });
          }
        }
      } else if (type === 'b' || type === 'r' || type === 'q') {
        const dirs = [];
        if (type === 'b' || type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        if (type === 'r' || type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        for (const [dr, df] of dirs) {
          let nr = r + dr, nf = f + df;
          while (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) {
            const to = nr * 8 + nf;
            const tp = this.board[to];
            if (!tp) {
              moves.push({ from: sq, to, piece: p });
            } else {
              if (pieceColor(tp) === enemy) {
                moves.push({ from: sq, to, piece: p, captured: tp });
              }
              break;
            }
            nr += dr;
            nf += df;
          }
        }
      } else if (type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let df = -1; df <= 1; df++) {
            if (dr === 0 && df === 0) continue;
            const nr = r + dr, nf = f + df;
            if (nr < 0 || nr >= 8 || nf < 0 || nf >= 8) continue;
            const to = nr * 8 + nf;
            const tp = this.board[to];
            if (!tp || pieceColor(tp) === enemy) {
              moves.push({ from: sq, to, piece: p, captured: tp || undefined });
            }
          }
        }
        // Castling
        if (color === 'w' && sq === 60) {
          if (this.castling.K && !this.board[61] && !this.board[62] && this.board[63] === 'R') {
            if (!this.isSquareAttacked(60, 'b') && !this.isSquareAttacked(61, 'b') && !this.isSquareAttacked(62, 'b')) {
              moves.push({ from: 60, to: 62, piece: p, castle: 'K' });
            }
          }
          if (this.castling.Q && !this.board[59] && !this.board[58] && !this.board[57] && this.board[56] === 'R') {
            if (!this.isSquareAttacked(60, 'b') && !this.isSquareAttacked(59, 'b') && !this.isSquareAttacked(58, 'b')) {
              moves.push({ from: 60, to: 58, piece: p, castle: 'Q' });
            }
          }
        } else if (color === 'b' && sq === 4) {
          if (this.castling.k && !this.board[5] && !this.board[6] && this.board[7] === 'r') {
            if (!this.isSquareAttacked(4, 'w') && !this.isSquareAttacked(5, 'w') && !this.isSquareAttacked(6, 'w')) {
              moves.push({ from: 4, to: 6, piece: p, castle: 'k' });
            }
          }
          if (this.castling.q && !this.board[3] && !this.board[2] && !this.board[1] && this.board[0] === 'r') {
            if (!this.isSquareAttacked(4, 'w') && !this.isSquareAttacked(3, 'w') && !this.isSquareAttacked(2, 'w')) {
              moves.push({ from: 4, to: 2, piece: p, castle: 'q' });
            }
          }
        }
      }
    }
    return moves;
  }

  _applyRaw(move) {
    const color = pieceColor(move.piece);
    this.board[move.from] = null;
    if (move.epCapture) {
      const capSq = (color === 'w' ? move.to + 8 : move.to - 8);
      this.board[capSq] = null;
    }
    if (move.promotion) {
      this.board[move.to] = color === 'w' ? move.promotion.toUpperCase() : move.promotion.toLowerCase();
    } else {
      this.board[move.to] = move.piece;
    }
    if (move.castle === 'K') {
      this.board[63] = null; this.board[61] = 'R';
    } else if (move.castle === 'Q') {
      this.board[56] = null; this.board[59] = 'R';
    } else if (move.castle === 'k') {
      this.board[7] = null; this.board[5] = 'r';
    } else if (move.castle === 'q') {
      this.board[0] = null; this.board[3] = 'r';
    }
  }

  legalMoves(fromSq = null) {
    const pseudo = this._generatePseudoMoves(this.turn);
    const legal = [];
    const saved = this.cloneState();

    for (const m of pseudo) {
      if (fromSq !== null && m.from !== fromSq) continue;
      this._applyRaw(m);
      if (!this.inCheck(saved.turn)) {
        legal.push(m);
      }
      this.restoreState(saved);
    }
    return legal;
  }

  moveToSan(move, allLegal = null) {
    if (move.castle === 'K' || move.castle === 'k') return this._addCheckSuffix(move, 'O-O');
    if (move.castle === 'Q' || move.castle === 'q') return this._addCheckSuffix(move, 'O-O-O');

    const type = pieceType(move.piece);
    const toSq = idxToSq(move.to);
    const fromSq = idxToSq(move.from);
    let san = '';

    if (type === 'p') {
      if (move.captured || move.epCapture) {
        san += fromSq[0] + 'x';
      }
      san += toSq;
      if (move.promotion) {
        san += '=' + move.promotion.toUpperCase();
      }
    } else {
      san += type.toUpperCase();
      const legal = allLegal || this.legalMoves();
      const sameType = legal.filter(
        (m) => m.to === move.to && m.from !== move.from && pieceType(m.piece) === type
      );
      if (sameType.length > 0) {
        const sameFile = sameType.some((m) => m.from % 8 === move.from % 8);
        const sameRank = sameType.some((m) => Math.floor(m.from / 8) === Math.floor(move.from / 8));
        if (!sameFile) {
          san += fromSq[0];
        } else if (!sameRank) {
          san += fromSq[1];
        } else {
          san += fromSq;
        }
      }
      if (move.captured) san += 'x';
      san += toSq;
    }

    return this._addCheckSuffix(move, san);
  }

  _addCheckSuffix(move, san) {
    const saved = this.cloneState();
    this._applyRaw(move);
    const opp = saved.turn === 'w' ? 'b' : 'w';
    this.turn = opp;
    if (this.inCheck(opp)) {
      const oppLegal = this.legalMoves();
      san += oppLegal.length === 0 ? '#' : '+';
    }
    this.restoreState(saved);
    return san;
  }

  makeMove(moveInput) {
    const legal = this.legalMoves();
    let move = null;

    if (typeof moveInput === 'string') {
      const str = moveInput.trim();
      // Try UCI first (e.g. e2e4, e7e8q)
      if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(str)) {
        const from = sqToIdx(str.slice(0, 2));
        const to = sqToIdx(str.slice(2, 4));
        const promo = str[4] ? str[4].toLowerCase() : undefined;
        move = legal.find((m) => m.from === from && m.to === to && m.promotion === promo);
      }
      // Try SAN
      if (!move) {
        const clean = str.replace(/[+#!?]+$/g, '').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O');
        move = legal.find((m) => {
          const sanClean = this.moveToSan(m, legal).replace(/[+#]+$/g, '');
          return sanClean === clean;
        });
      }
    } else if (moveInput && typeof moveInput === 'object') {
      move = legal.find(
        (m) =>
          m.from === moveInput.from &&
          m.to === moveInput.to &&
          (m.promotion || undefined) === (moveInput.promotion || undefined)
      );
    }

    if (!move) return null;

    const san = this.moveToSan(move, legal);
    const uci = idxToSq(move.from) + idxToSq(move.to) + (move.promotion || '');
    const prevState = this.cloneState();

    this._applyRaw(move);

    // Update castling rights
    if (move.piece === 'K') { this.castling.K = false; this.castling.Q = false; }
    if (move.piece === 'k') { this.castling.k = false; this.castling.q = false; }
    if (move.from === 63 || move.to === 63) this.castling.K = false;
    if (move.from === 56 || move.to === 56) this.castling.Q = false;
    if (move.from === 7 || move.to === 7) this.castling.k = false;
    if (move.from === 0 || move.to === 0) this.castling.q = false;

    // En passant
    if (move.doublePush) {
      this.ep = prevState.turn === 'w' ? move.to + 8 : move.to - 8;
    } else {
      this.ep = -1;
    }

    // Halfmove & fullmove
    if (pieceType(move.piece) === 'p' || move.captured) {
      this.halfmove = 0;
    } else {
      this.halfmove++;
    }
    if (prevState.turn === 'b') {
      this.fullmove++;
    }
    this.turn = prevState.turn === 'w' ? 'b' : 'w';

    this._recordPosition();

    const record = {
      ...move,
      san,
      uci,
      fenAfter: this.fen(),
      prevState
    };
    this.history.push(record);
    return record;
  }

  undo() {
    if (this.history.length === 0) return null;
    const key = this._positionKey();
    const count = this.positionCounts.get(key) || 1;
    if (count <= 1) this.positionCounts.delete(key);
    else this.positionCounts.set(key, count - 1);

    const last = this.history.pop();
    this.restoreState(last.prevState);
    return last;
  }

  isInsufficientMaterial() {
    const pieces = [];
    for (let i = 0; i < 64; i++) {
      const p = this.board[i];
      if (p && pieceType(p) !== 'k') pieces.push({ p, sq: i });
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1) {
      const t = pieceType(pieces[0].p);
      return t === 'n' || t === 'b';
    }
    if (pieces.length === 2 && pieceType(pieces[0].p) === 'b' && pieceType(pieces[1].p) === 'b') {
      return isLightSquare(pieces[0].sq) === isLightSquare(pieces[1].sq);
    }
    return false;
  }

  status() {
    const legal = this.legalMoves();
    const check = this.inCheck();
    if (legal.length === 0) {
      if (check) {
        return {
          over: true,
          result: this.turn === 'w' ? '0 - 1' : '1 - 0',
          winner: this.turn === 'w' ? 'b' : 'w',
          reason: 'Checkmate'
        };
      }
      return { over: true, result: '1/2 - 1/2', winner: 'draw', reason: 'Stalemate' };
    }
    if (this.halfmove >= 100) {
      return { over: true, result: '1/2 - 1/2', winner: 'draw', reason: '50-Move Rule' };
    }
    if ((this.positionCounts.get(this._positionKey()) || 0) >= 3) {
      return { over: true, result: '1/2 - 1/2', winner: 'draw', reason: 'Threefold Repetition' };
    }
    if (this.isInsufficientMaterial()) {
      return { over: true, result: '1/2 - 1/2', winner: 'draw', reason: 'Insufficient Material' };
    }
    return { over: false, check };
  }

  getOpening() {
    const sans = this.history.map((h) => h.san.replace(/[+#]+$/g, ''));
    let best = ECO_BOOK.get('');
    for (let len = Math.min(sans.length, 14); len >= 1; len--) {
      const key = sans.slice(0, len).join(' ');
      if (ECO_BOOK.has(key)) {
        best = ECO_BOOK.get(key);
        break;
      }
    }
    return best;
  }

  getCapturedAndMaterial() {
    const start = { P: 8, N: 2, B: 2, R: 2, Q: 1, p: 8, n: 2, b: 2, r: 2, q: 1 };
    const current = { P: 0, N: 0, B: 0, R: 0, Q: 0, p: 0, n: 0, b: 0, r: 0, q: 0 };
    let wMat = 0, bMat = 0;

    for (const p of this.board) {
      if (!p) continue;
      if (current[p] !== undefined) current[p]++;
      const v = PIECE_VALUES[pieceType(p)];
      if (pieceColor(p) === 'w') wMat += v;
      else bMat += v;
    }

    const capturedByWhite = [];
    const capturedByBlack = [];
    for (const t of ['q', 'r', 'b', 'n', 'p']) {
      for (let i = 0; i < Math.max(0, start[t] - current[t]); i++) capturedByWhite.push(t);
      const T = t.toUpperCase();
      for (let i = 0; i < Math.max(0, start[T] - current[T]); i++) capturedByBlack.push(T);
    }

    return {
      capturedByWhite,
      capturedByBlack,
      whiteAdv: wMat - bMat
    };
  }

  toPgn(headers = {}) {
    const defaultHeaders = {
      Event: 'Caissa Game',
      Site: 'Caissa PWA',
      Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
      White: 'White',
      Black: 'Black',
      Result: this.status().result || '*',
      ...headers
    };
    let out = Object.entries(defaultHeaders)
      .map(([k, v]) => `[${k} "${v}"]`)
      .join('\n');
    out += '\n\n';
    const tokens = [];
    for (let i = 0; i < this.history.length; i++) {
      if (i % 2 === 0) tokens.push(`${Math.floor(i / 2) + 1}.`);
      tokens.push(this.history[i].san);
    }
    tokens.push(defaultHeaders.Result);
    return out + tokens.join(' ');
  }

  loadPgn(pgnText) {
    // Extract FEN header if present
    const fenMatch = pgnText.match(/\[FEN\s+"([^"]+)"\]/i);
    this.loadFen(fenMatch ? fenMatch[1] : START_FEN);

    // Strip headers, comments, variations, NAGs
    let body = pgnText
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\{[^}]*\}/g, ' ')
      .replace(/;[^\n]*/g, ' ');
    // Strip nested parens
    while (/\([^()]*\)/.test(body)) {
      body = body.replace(/\([^()]*\)/g, ' ');
    }
    body = body.replace(/\$\d+/g, ' ');

    const tokens = body.trim().split(/\s+/);
    for (const tok of tokens) {
      if (!tok) continue;
      if (/^\d+\.+$/.test(tok)) continue;
      if (['1-0', '0-1', '1/2-1/2', '*'].includes(tok)) break;
      const cleanTok = tok.replace(/^\d+\.+/, '');
      if (!cleanTok) continue;
      const res = this.makeMove(cleanTok);
      if (!res) throw new Error(`Illegal PGN move: ${cleanTok}`);
    }
    return this.history.length;
  }
}
