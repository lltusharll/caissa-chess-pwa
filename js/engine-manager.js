/**
 * Unified UCI Engine Manager
 * Supports:
 * 1. Built-in Offline UCI Engine (./js/engine-worker.js)
 * 2. Stockfish 16.1 WASM via CDN (cached by Service Worker for offline PWA)
 * 3. External Native UCI Engine via WebSocket Bridge (ws://localhost:8080)
 * 4. Custom JS/WASM Worker URL or local file
 */

const STOCKFISH_CDN_URLS = [
  'https://cdn.jsdelivr.net/npm/stockfish@16.0.0/src/stockfish-nnue-16-single.js',
  'https://unpkg.com/stockfish@16.0.0/src/stockfish-nnue-16-single.js',
  'https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js',
  'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js'
];

export class EngineManager {
  constructor() {
    this.source = 'builtin'; // 'builtin' | 'stockfish-cdn' | 'import-file' | 'websocket' | 'custom-url'
    this.wsUrl = 'ws://localhost:8080';
    this.customUrl = '';
    this.importedBlobUrl = '';
    this.worker = null;
    this.ws = null;
    this.ready = false;
    this.engineName = 'Caissa Built-in';
    this.depth = 14;
    this.multiPv = 3;
    this._onMessageCallbacks = new Set();
    this._pendingBestMove = null;
  }

  async init(config = {}) {
    if (config.source) this.source = config.source;
    if (config.wsUrl) this.wsUrl = config.wsUrl;
    if (config.customUrl !== undefined) this.customUrl = config.customUrl;
    if (config.importedBlobUrl !== undefined) this.importedBlobUrl = config.importedBlobUrl;
    if (config.depth) this.depth = config.depth;
    if (config.multiPv) this.multiPv = config.multiPv;

    this.dispose();
    this.ready = false;

    try {
      if (this.source === 'builtin') {
        this.worker = new Worker('./js/engine-worker.js', { type: 'module' });
        this.engineName = 'Caissa Built-in UCI';
        this._bindWorker();
      } else if (this.source === 'stockfish-cdn') {
        await this._loadStockfishCdn();
      } else if (this.source === 'import-file') {
        if (!this.importedBlobUrl) throw new Error('Please select a .js engine file first');
        this.worker = new Worker(this.importedBlobUrl);
        this.engineName = 'Imported UCI Engine';
        this._bindWorker();
      } else if (this.source === 'websocket') {
        await this._connectWebSocket(this.wsUrl);
      } else if (this.source === 'custom-url') {
        if (!this.customUrl) throw new Error('No worker URL provided');
        this.worker = new Worker(this.customUrl);
        this.engineName = 'Custom UCI Worker';
        this._bindWorker();
      }

      await this._handshakeUci();
      this.setOption('MultiPV', this.multiPv);
      return { ok: true, name: this.engineName };
    } catch (err) {
      // Graceful fallback to built-in engine if external fails
      if (this.source !== 'builtin') {
        console.warn('Engine init failed, falling back to built-in:', err);
        this.source = 'builtin';
        this.worker = new Worker('./js/engine-worker.js', { type: 'module' });
        this.engineName = 'Caissa Built-in (Fallback)';
        this._bindWorker();
        await this._handshakeUci();
        return { ok: false, error: err.message, fallback: true, name: this.engineName };
      }
      return { ok: false, error: err.message };
    }
  }

  async _loadStockfishCdn() {
    for (const url of STOCKFISH_CDN_URLS) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const code = await res.text();
        const blob = new Blob([code], { type: 'application/javascript' });
        const blobUrl = URL.createObjectURL(blob);
        this.worker = new Worker(blobUrl);
        this.engineName = 'Stockfish WASM';
        this._bindWorker();
        return;
      } catch {
        // try next mirror
      }
    }
    throw new Error('Could not load Stockfish from CDN (offline or blocked)');
  }

  _connectWebSocket(url) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error(`WebSocket connection timeout (${url})`));
      }, 4000);

      ws.onopen = () => {
        clearTimeout(timer);
        this.ws = ws;
        this.engineName = `External UCI (${url})`;
        ws.onmessage = (e) => this._handleLine(e.data);
        ws.onclose = () => {
          this.ready = false;
        };
        resolve();
      };
      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error(`Failed to connect to ${url}`));
      };
    });
  }

  _bindWorker() {
    this.worker.onmessage = (e) => this._handleLine(e.data);
    this.worker.onerror = (err) => console.error('Worker error:', err);
  }

  send(cmd) {
    if (this.worker) this.worker.postMessage(cmd);
    else if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(cmd);
  }

  _handleLine(raw) {
    const lines = String(raw).split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('id name ')) {
        this.engineName = trimmed.slice(8).trim();
      }
      for (const cb of this._onMessageCallbacks) {
        cb(trimmed);
      }
    }
  }

  _handshakeUci() {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this._onMessageCallbacks.delete(onMsg);
        reject(new Error('UCI handshake timeout'));
      }, 5000);

      const onMsg = (line) => {
        if (line === 'uciok') {
          this.send('isready');
        } else if (line === 'readyok') {
          clearTimeout(timeout);
          this._onMessageCallbacks.delete(onMsg);
          this.ready = true;
          resolve();
        }
      };

      this._onMessageCallbacks.add(onMsg);
      this.send('uci');
    });
  }

  setOption(name, value) {
    this.send(`setoption name ${name} value ${value}`);
  }

  stop() {
    this.send('stop');
  }

  analyze(fen, { depth = this.depth, movetime = 0, multipv = this.multiPv } = {}, onInfo) {
    this.stop();
    this.setOption('MultiPV', multipv);
    this.send(`position fen ${fen}`);

    const parsedInfos = new Map();

    const listener = (line) => {
      if (line.startsWith('info ') && line.includes(' pv ')) {
        const info = parseUciInfo(line);
        if (info) {
          parsedInfos.set(info.multipv, info);
          onInfo?.(Array.from(parsedInfos.values()).sort((a, b) => a.multipv - b.multipv));
        }
      }
    };

    // Remove previous analysis listener if any
    if (this._analysisListener) {
      this._onMessageCallbacks.delete(this._analysisListener);
    }
    this._analysisListener = listener;
    this._onMessageCallbacks.add(listener);

    if (movetime > 0) this.send(`go movetime ${movetime}`);
    else this.send(`go depth ${depth}`);
  }

  evaluateOnce(fen, { depth = 8, movetime = 500, multipv = 2 } = {}) {
    return new Promise((resolve) => {
      this.stop();
      this.setOption('MultiPV', multipv);
      this.send(`position fen ${fen}`);

      const lines = new Map();
      const timeout = setTimeout(() => {
        this._onMessageCallbacks.delete(listener);
        this.stop();
        resolve({
          bestmove: lines.get(1)?.pv?.[0] || null,
          lines: Array.from(lines.values()).sort((a, b) => a.multipv - b.multipv)
        });
      }, Math.max(movetime + 1200, 2500));

      const listener = (line) => {
        if (line.startsWith('info ') && line.includes(' pv ')) {
          const info = parseUciInfo(line);
          if (info) lines.set(info.multipv, info);
        } else if (line.startsWith('bestmove ')) {
          clearTimeout(timeout);
          this._onMessageCallbacks.delete(listener);
          const bestmove = line.split(/\s+/)[1];
          resolve({
            bestmove: bestmove === '(none)' ? null : bestmove,
            lines: Array.from(lines.values()).sort((a, b) => a.multipv - b.multipv)
          });
        }
      };

      this._onMessageCallbacks.add(listener);
      if (movetime > 0) this.send(`go movetime ${movetime}`);
      else this.send(`go depth ${depth}`);
    });
  }

  getBestMove(fen, { elo = 1500, movetime = 600, depth = 8 } = {}) {
    this.setOption('UCI_LimitStrength', elo < 2600 ? 'true' : 'false');
    this.setOption('UCI_Elo', elo);
    return this.evaluateOnce(fen, { depth, movetime, multipv: 1 });
  }

  dispose() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this._onMessageCallbacks.clear();
  }
}

export function parseUciInfo(line) {
  const tokens = line.split(/\s+/);
  const info = { depth: 0, multipv: 1, cp: null, mate: null, nodes: 0, nps: 0, pv: [] };

  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'depth') info.depth = parseInt(tokens[++i], 10) || 0;
    else if (t === 'multipv') info.multipv = parseInt(tokens[++i], 10) || 1;
    else if (t === 'nodes') info.nodes = parseInt(tokens[++i], 10) || 0;
    else if (t === 'nps') info.nps = parseInt(tokens[++i], 10) || 0;
    else if (t === 'score') {
      const kind = tokens[++i];
      const val = parseInt(tokens[++i], 10);
      if (kind === 'cp') info.cp = val;
      else if (kind === 'mate') info.mate = val;
    } else if (t === 'pv') {
      info.pv = tokens.slice(i + 1);
      break;
    }
  }
  return info.pv.length > 0 ? info : null;
}
