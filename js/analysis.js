/**
 * Caissa Game Review, Move Classification (Brilliant !!, Great !, Best, Blunder ??), & Eval Graph
 */
import { ChessGame, PIECE_VALUES, pieceColor, pieceType } from './chess-core.js';

export const CLASSIFICATIONS = {
  brilliant: { label: 'Brilliant', symbol: '!!', color: '#1baca6' },
  great:     { label: 'Great',     symbol: '!',  color: '#5c8bb0' },
  best:      { label: 'Best',      symbol: '★',  color: '#81b64c' },
  excellent: { label: 'Excellent', symbol: '✓',  color: '#96bc4b' },
  good:      { label: 'Good',      symbol: '○',  color: '#96af8b' },
  book:      { label: 'Book',      symbol: '📖', color: '#a88865' },
  inaccuracy:{ label: 'Inaccuracy',symbol: '?!', color: '#f7c631' },
  mistake:   { label: 'Mistake',   symbol: '?',  color: '#e6912c' },
  miss:      { label: 'Miss',      symbol: '×',  color: '#ff7769' },
  blunder:   { label: 'Blunder',   symbol: '??', color: '#ca3431' }
};

export function cpToWinProb(cp, mate = null) {
  if (mate !== null && mate !== undefined) {
    return mate > 0 ? 100 : 0;
  }
  const clamped = Math.max(-1500, Math.min(1500, cp || 0));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

export function formatEval(cp, mate = null) {
  if (mate !== null && mate !== undefined) {
    return mate > 0 ? `M${mate}` : `-M${Math.abs(mate)}`;
  }
  const val = (cp || 0) / 100;
  return (val > 0 ? '+' : '') + val.toFixed(1);
}

function totalMaterial(board, color) {
  let sum = 0;
  for (const p of board) {
    if (p && pieceColor(p) === color) {
      sum += PIECE_VALUES[pieceType(p)] || 0;
    }
  }
  return sum;
}

export function classifyMove({
  ply,
  moverColor,
  playedUci,
  bestUci,
  secondBestWinProb,
  wpBefore,
  wpAfter,
  isSacrifice,
  inOpeningBook
}) {
  // Convert winProb to mover's perspective
  const mBefore = moverColor === 'w' ? wpBefore : 100 - wpBefore;
  const mAfter = moverColor === 'w' ? wpAfter : 100 - wpAfter;
  const loss = Math.max(0, mBefore - mAfter);

  if (inOpeningBook && ply < 10 && loss < 6) {
    return { type: 'book', accuracy: 100, loss };
  }

  // Brilliant: sound sacrifice that is best/near-best and keeps/creates strong position
  if (isSacrifice && loss <= 3.5 && mAfter >= 45 && (playedUci === bestUci || loss <= 2)) {
    return { type: 'brilliant', accuracy: 100, loss };
  }

  // Great: only move (second best is much worse)
  if (
    playedUci === bestUci &&
    secondBestWinProb !== null &&
    mAfter - (moverColor === 'w' ? secondBestWinProb : 100 - secondBestWinProb) >= 12
  ) {
    return { type: 'great', accuracy: 100, loss };
  }

  const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));

  if (playedUci === bestUci || loss <= 2) return { type: 'best', accuracy: acc, loss };
  if (loss <= 5) return { type: 'excellent', accuracy: acc, loss };
  if (loss <= 10) return { type: 'good', accuracy: acc, loss };
  if (loss <= 18) return { type: 'inaccuracy', accuracy: acc, loss };
  if (loss <= 30) return { type: 'mistake', accuracy: acc, loss };
  return { type: 'blunder', accuracy: acc, loss };
}

export async function runFullGameReview(history, startFen, engineManager, onProgress) {
  const g = new ChessGame(startFen);
  const positions = [{ fen: g.fen(), ply: 0 }];
  for (let i = 0; i < history.length; i++) {
    g.makeMove(history[i].uci);
    positions.push({ fen: g.fen(), ply: i + 1, move: history[i] });
  }

  const evals = [];
  for (let i = 0; i < positions.length; i++) {
    onProgress?.(i, positions.length);
    const res = await engineManager.evaluateOnce(positions[i].fen, {
      depth: 7,
      movetime: 280,
      multipv: 2
    });
    const top = res.lines[0];
    const second = res.lines[1];
    // Normalize score to White's perspective
    const turn = positions[i].fen.split(' ')[1];
    const sign = turn === 'w' ? 1 : -1;
    const cp = top?.cp !== null && top?.cp !== undefined ? top.cp * sign : 0;
    const mate = top?.mate !== null && top?.mate !== undefined ? top.mate * sign : null;
    const cp2 = second?.cp !== null && second?.cp !== undefined ? second.cp * sign : null;
    const mate2 = second?.mate !== null && second?.mate !== undefined ? second.mate * sign : null;

    evals.push({
      ply: i,
      cp,
      mate,
      wp: cpToWinProb(cp, mate),
      bestUci: res.bestmove,
      secondWp: second ? cpToWinProb(cp2, mate2) : null
    });
  }

  onProgress?.(positions.length, positions.length);

  // Classify each move
  const gCheck = new ChessGame(startFen);
  const moveReviews = [];
  const counts = {};
  let wAccSum = 0, wCount = 0, bAccSum = 0, bCount = 0;
  let wCplSum = 0, bCplSum = 0;

  for (let i = 0; i < history.length; i++) {
    const m = history[i];
    const moverColor = pieceColor(m.piece);
    const matBefore = totalMaterial(gCheck.board, moverColor);
    const movedPieceVal = PIECE_VALUES[pieceType(m.piece)] || 0;
    gCheck.makeMove(m.uci);
    const matAfter = totalMaterial(gCheck.board, moverColor);
    const oppColor = moverColor === 'w' ? 'b' : 'w';
    const isAttacked = gCheck.isSquareAttacked(m.to, oppColor);
    const isSacrifice = (matAfter < matBefore && !m.captured) || (isAttacked && movedPieceVal >= 3 && !m.captured);

    const beforeEval = evals[i];
    const afterEval = evals[i + 1];
    const cls = classifyMove({
      ply: i,
      moverColor,
      playedUci: m.uci,
      bestUci: beforeEval.bestUci,
      secondBestWinProb: beforeEval.secondWp,
      wpBefore: beforeEval.wp,
      wpAfter: afterEval.wp,
      isSacrifice,
      inOpeningBook: i < 8
    });

    const cpBefore = moverColor === 'w' ? beforeEval.cp : -beforeEval.cp;
    const cpAfter = moverColor === 'w' ? afterEval.cp : -afterEval.cp;
    const cpl = Math.max(0, Math.min(1000, (cpBefore || 0) - (cpAfter || 0)));

    counts[cls.type] = (counts[cls.type] || 0) + 1;
    if (moverColor === 'w') { wAccSum += cls.accuracy; wCplSum += cpl; wCount++; }
    else { bAccSum += cls.accuracy; bCplSum += cpl; bCount++; }

    moveReviews.push({
      ply: i + 1,
      ...cls,
      cpl,
      bestUci: beforeEval.bestUci
    });
  }

  return {
    evals,
    moveReviews,
    counts,
    whiteAccuracy: wCount ? Math.round(wAccSum / wCount) : 100,
    blackAccuracy: bCount ? Math.round(bAccSum / bCount) : 100,
    whiteAcpl: wCount ? Math.round(wCplSum / wCount) : 0,
    blackAcpl: bCount ? Math.round(bCplSum / bCount) : 0
  };
}

export function renderEvalGraph(svgEl, evals, currentPly, onSelectPly) {
  const W = 320, H = 72;
  svgEl.innerHTML = '';

  // Midline
  const mid = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  mid.setAttribute('x1', 0); mid.setAttribute('y1', H / 2);
  mid.setAttribute('x2', W); mid.setAttribute('y2', H / 2);
  mid.setAttribute('stroke', 'rgba(255,255,255,0.12)');
  mid.setAttribute('stroke-width', '1');
  svgEl.appendChild(mid);

  if (!evals || evals.length < 2) return;

  const pts = evals.map((e, i) => {
    const x = (i / (evals.length - 1)) * W;
    const y = H - (e.wp / 100) * H;
    return [x, y];
  });

  const areaD = `M 0 ${H} ` + pts.map(([x, y]) => `L ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') + ` L ${W} ${H} Z`;
  const area = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  area.setAttribute('d', areaD);
  area.setAttribute('fill', 'rgba(241, 245, 249, 0.25)');
  svgEl.appendChild(area);

  const lineD = `M ` + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.setAttribute('d', lineD);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', '#22c55e');
  line.setAttribute('stroke-width', '1.8');
  svgEl.appendChild(line);

  if (currentPly >= 0 && currentPly < pts.length) {
    const [cx, cy] = pts[currentPly];
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', cx); dot.setAttribute('cy', cy);
    dot.setAttribute('r', '3.5');
    dot.setAttribute('fill', '#22c55e');
    svgEl.appendChild(dot);
  }

  svgEl.onclick = (e) => {
    const rect = svgEl.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ply = Math.round(ratio * (evals.length - 1));
    onSelectPly?.(ply);
  };
}
