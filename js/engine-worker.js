/**
 * Caissa Built-in Offline UCI Engine (Web Worker)
 * Speaks standard UCI protocol: uci, isready, setoption, position, go, stop, quit
 */
import { ChessGame, idxToSq, pieceColor, pieceType } from './chess-core.js';

const MG_VALUE = { p: 82, n: 337, b: 365, r: 477, q: 1025, k: 0 };
const EG_VALUE = { p: 94, n: 281, b: 297, r: 512, q: 936, k: 0 };

// Simplified PeSTO-inspired Piece-Square Tables (from White's perspective, index 0 = a8)
const PST_MG = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    98, 134, 61, 95, 68, 126, 34, -11,
    -6, 7, 26, 31, 65, 56, 25, -20,
    -14, 13, 6, 21, 23, 12, 17, -23,
    -27, -2, -5, 12, 17, 6, 10, -25,
    -26, -4, -4, -10, 3, 3, 33, -12,
    -35, -1, -20, -23, -15, 24, 38, -22,
    0, 0, 0, 0, 0, 0, 0, 0
  ],
  n: [
    -167, -89, -34, -49, 61, -97, -15, -107,
    -73, -41, 72, 36, 23, 62, 7, -17,
    -47, 60, 37, 65, 84, 129, 73, 44,
    -9, 17, 19, 53, 37, 69, 18, 22,
    -13, 4, 16, 13, 28, 19, 21, -8,
    -23, -9, 12, 10, 19, 17, 25, -16,
    -29, -53, -12, -3, -1, 18, -14, -19,
    -105, -21, -58, -33, -17, -28, -19, -23
  ],
  b: [
    -29, 4, -82, -37, -25, -42, 7, -8,
    -26, 16, -18, -13, 30, 59, 18, -47,
    -16, 37, 43, 40, 35, 50, 37, -2,
    -4, 5, 19, 50, 37, 37, 7, -2,
    -6, 13, 13, 26, 34, 12, 10, 4,
    0, 15, 15, 15, 14, 27, 18, 10,
    4, 15, 16, 0, 7, 21, 33, 1,
    -33, -3, -14, -21, -13, -12, -39, -21
  ],
  r: [
    32, 42, 32, 51, 63, 9, 31, 43,
    27, 32, 58, 62, 80, 67, 26, 44,
    -5, 19, 26, 36, 17, 45, 61, 16,
    -24, -11, 7, 26, 24, 35, -8, -20,
    -36, -26, -12, -1, 9, -7, 6, -23,
    -45, -25, -16, -17, 3, 0, -5, -33,
    -44, -16, -20, -9, -1, 11, -6, -71,
    -19, -13, 1, 17, 16, 7, -37, -26
  ],
  q: [
    -28, 0, 29, 12, 59, 44, 43, 45,
    -24, -39, -5, 1, -16, 57, 28, 54,
    -13, -17, 7, 8, 29, 56, 47, 57,
    -27, -27, -16, -16, -1, 17, -2, 1,
    -9, -26, -9, -10, -2, -4, 3, -3,
    -14, 2, -11, -2, -5, 2, 14, 5,
    -35, -8, 11, 2, 8, 15, -3, 1,
    -1, -18, -9, 10, -15, -25, -31, -50
  ],
  k: [
    -65, 23, 16, -15, -56, -34, 2, 13,
    29, -1, -20, -7, -8, -4, -38, -29,
    -9, 24, 2, -16, -20, 6, 22, -22,
    -17, -20, -12, -27, -30, -25, -14, -36,
    -49, -1, -27, -39, -46, -44, -33, -51,
    -14, -14, -22, -46, -44, -30, -15, -27,
    1, 7, -8, -64, -43, -16, 9, 8,
    -15, 36, 12, -54, 8, -28, 24, 14
  ]
};

let game = new ChessGame();
let multiPv = 1;
let limitStrength = false;
let targetElo = 1500;
let stopped = false;
let nodeCount = 0;

function evaluate(g) {
  let mg = 0;
  let eg = 0;
  let phase = 0;

  for (let sq = 0; sq < 64; sq++) {
    const p = g.board[sq];
    if (!p) continue;
    const color = pieceColor(p);
    const type = pieceType(p);
    const idx = color === 'w' ? sq : (7 - Math.floor(sq / 8)) * 8 + (sq % 8);
    const sign = color === 'w' ? 1 : -1;

    mg += sign * (MG_VALUE[type] + (PST_MG[type]?.[idx] || 0));
    eg += sign * (EG_VALUE[type] + (PST_MG[type]?.[idx] || 0));

    if (type === 'n' || type === 'b') phase += 1;
    else if (type === 'r') phase += 2;
    else if (type === 'q') phase += 4;
  }

  const pClamped = Math.min(24, phase);
  const score = Math.round((mg * pClamped + eg * (24 - pClamped)) / 24);
  return g.turn === 'w' ? score : -score;
}

function orderMoves(g, moves) {
  return moves.sort((a, b) => {
    let sa = 0, sb = 0;
    if (a.captured) sa += 10 * MG_VALUE[pieceType(a.captured)] - MG_VALUE[pieceType(a.piece)];
    if (b.captured) sb += 10 * MG_VALUE[pieceType(b.captured)] - MG_VALUE[pieceType(b.piece)];
    if (a.promotion) sa += MG_VALUE[a.promotion];
    if (b.promotion) sb += MG_VALUE[b.promotion];
    return sb - sa;
  });
}

function quiescence(g, alpha, beta, qDepth = 0) {
  nodeCount++;
  const standPat = evaluate(g);
  if (standPat >= beta) return beta;
  if (alpha < standPat) alpha = standPat;
  if (qDepth >= 4) return alpha;

  const captures = orderMoves(
    g,
    g.legalMoves().filter((m) => m.captured || m.promotion)
  );

  const saved = g.cloneState();
  for (const m of captures) {
    g._applyRaw(m);
    g.turn = saved.turn === 'w' ? 'b' : 'w';
    const score = -quiescence(g, -beta, -alpha, qDepth + 1);
    g.restoreState(saved);
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function alphaBeta(g, depth, alpha, beta, ply, pvLine) {
  nodeCount++;
  if (stopped) return 0;

  if (depth <= 0) {
    return quiescence(g, alpha, beta);
  }

  const legal = orderMoves(g, g.legalMoves());
  if (legal.length === 0) {
    if (g.inCheck()) return -30000 + ply;
    return 0;
  }

  const saved = g.cloneState();
  let bestScore = -Infinity;

  for (const m of legal) {
    g._applyRaw(m);
    // Update minimal state for turn & castling
    if (m.piece === 'K') { g.castling.K = false; g.castling.Q = false; }
    if (m.piece === 'k') { g.castling.k = false; g.castling.q = false; }
    g.ep = m.doublePush ? (saved.turn === 'w' ? m.to + 8 : m.to - 8) : -1;
    g.turn = saved.turn === 'w' ? 'b' : 'w';

    const childPv = [];
    const score = -alphaBeta(g, depth - 1, -beta, -alpha, ply + 1, childPv);
    g.restoreState(saved);

    if (stopped) return 0;

    if (score > bestScore) {
      bestScore = score;
      if (score > alpha) {
        alpha = score;
        const uci = idxToSq(m.from) + idxToSq(m.to) + (m.promotion || '');
        pvLine.length = 0;
        pvLine.push(uci, ...childPv);
      }
    }
    if (alpha >= beta) break;
  }
  return bestScore;
}

function search({ maxDepth = 4, movetime = 0 }) {
  stopped = false;
  nodeCount = 0;
  const startTime = performance.now();
  const legal = orderMoves(game, game.legalMoves());

  if (legal.length === 0) {
    self.postMessage('bestmove (none)');
    return;
  }

  // Adjust effective depth for Elo throttling
  let effectiveDepth = maxDepth;
  if (limitStrength) {
    if (targetElo < 700) effectiveDepth = 1;
    else if (targetElo < 1100) effectiveDepth = Math.min(maxDepth, 2);
    else if (targetElo < 1600) effectiveDepth = Math.min(maxDepth, 3);
  }

  let bestGlobalMove = idxToSq(legal[0].from) + idxToSq(legal[0].to) + (legal[0].promotion || '');

  for (let d = 1; d <= effectiveDepth; d++) {
    const results = [];
    const saved = game.cloneState();

    for (const m of legal) {
      if (stopped) break;
      if (movetime > 0 && d > 1 && performance.now() - startTime > movetime) {
        stopped = true;
        break;
      }

      game._applyRaw(m);
      game.ep = m.doublePush ? (saved.turn === 'w' ? m.to + 8 : m.to - 8) : -1;
      game.turn = saved.turn === 'w' ? 'b' : 'w';

      const childPv = [];
      let score = -alphaBeta(game, d - 1, -35000, 35000, 1, childPv);
      game.restoreState(saved);

      // Add controlled randomness for lower Elo
      if (limitStrength && targetElo < 1800) {
        const noise = Math.max(0, (1800 - targetElo) * 0.25);
        score += Math.round((Math.random() - 0.5) * noise);
      }

      const uci = idxToSq(m.from) + idxToSq(m.to) + (m.promotion || '');
      results.push({ uci, score, pv: [uci, ...childPv] });
    }

    if (stopped) break;

    results.sort((a, b) => b.score - a.score);
    bestGlobalMove = results[0].uci;

    const elapsed = Math.max(1, Math.round(performance.now() - startTime));
    const nps = Math.round((nodeCount / elapsed) * 1000);
    const pvCount = Math.min(multiPv, results.length);

    for (let i = 0; i < pvCount; i++) {
      const r = results[i];
      let scoreStr = `cp ${r.score}`;
      if (Math.abs(r.score) > 29000) {
        const matePlies = 30000 - Math.abs(r.score);
        const mateMoves = Math.max(1, Math.ceil(matePlies / 2));
        scoreStr = `mate ${r.score > 0 ? mateMoves : -mateMoves}`;
      }
      self.postMessage(
        `info depth ${d} multipv ${i + 1} score ${scoreStr} nodes ${nodeCount} nps ${nps} time ${elapsed} pv ${r.pv.join(' ')}`
      );
    }
  }

  self.postMessage(`bestmove ${bestGlobalMove}`);
}

self.onmessage = (e) => {
  const line = String(e.data || '').trim();
  if (!line) return;

  const tokens = line.split(/\s+/);
  const cmd = tokens[0];

  if (cmd === 'uci') {
    self.postMessage('id name Caissa Built-in UCI');
    self.postMessage('id author Caissa');
    self.postMessage('option name MultiPV type spin default 1 min 1 max 5');
    self.postMessage('option name UCI_LimitStrength type check default false');
    self.postMessage('option name UCI_Elo type spin default 1500 min 400 max 3200');
    self.postMessage('uciok');
  } else if (cmd === 'isready') {
    self.postMessage('readyok');
  } else if (cmd === 'setoption') {
    const nameIdx = tokens.indexOf('name');
    const valIdx = tokens.indexOf('value');
    if (nameIdx >= 0 && valIdx >= 0) {
      const name = tokens.slice(nameIdx + 1, valIdx).join(' ');
      const val = tokens.slice(valIdx + 1).join(' ');
      if (name === 'MultiPV') multiPv = Math.max(1, Math.min(5, parseInt(val, 10) || 1));
      if (name === 'UCI_LimitStrength') limitStrength = val === 'true';
      if (name === 'UCI_Elo') targetElo = parseInt(val, 10) || 1500;
    }
  } else if (cmd === 'position') {
    const movesIdx = tokens.indexOf('moves');
    if (tokens[1] === 'startpos') {
      game = new ChessGame();
    } else if (tokens[1] === 'fen') {
      const fenEnd = movesIdx >= 0 ? movesIdx : tokens.length;
      const fen = tokens.slice(2, fenEnd).join(' ');
      game = new ChessGame(fen);
    }
    if (movesIdx >= 0) {
      for (let i = movesIdx + 1; i < tokens.length; i++) {
        game.makeMove(tokens[i]);
      }
    }
  } else if (cmd === 'go') {
    let maxDepth = 4;
    let movetime = 0;
    const dIdx = tokens.indexOf('depth');
    if (dIdx >= 0) maxDepth = Math.min(6, parseInt(tokens[dIdx + 1], 10) || 4);
    const mIdx = tokens.indexOf('movetime');
    if (mIdx >= 0) movetime = parseInt(tokens[mIdx + 1], 10) || 800;
    search({ maxDepth, movetime });
  } else if (cmd === 'stop') {
    stopped = true;
  } else if (cmd === 'quit') {
    self.close();
  }
};
