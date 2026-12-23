#!/usr/bin/env node
/**
 * Zero-dependency UCI-to-WebSocket Bridge for Caissa Chess PWA
 * Usage: node server/uci-bridge.mjs [path-to-uci-engine] [port]
 * Example: node server/uci-bridge.mjs stockfish 8080
 */
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const engineBin = process.argv[2] || 'stockfish';
const port = parseInt(process.argv[3] || '8080', 10);

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end(`Caissa UCI WebSocket Bridge running for "${engineBin}" on ws://localhost:${port}\n`);
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) return socket.destroy();

  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );

  const engine = spawn(engineBin, [], { stdio: ['pipe', 'pipe', 'pipe'] });
  console.log(`[+] Spawned ${engineBin} for client`);

  const sendWs = (text) => {
    const payload = Buffer.from(text, 'utf8');
    const len = payload.length;
    let header;
    if (len < 126) {
      header = Buffer.from([0x81, len]);
    } else if (len < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x81; header[1] = 126; header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2);
    }
    socket.write(Buffer.concat([header, payload]));
  };

  engine.stdout.on('data', (chunk) => {
    const lines = chunk.toString('utf8').split(/\r?\n/).filter(Boolean);
    for (const line of lines) sendWs(line);
  });

  engine.stderr.on('data', (chunk) => {
    console.error(`[engine stderr] ${chunk.toString('utf8')}`);
  });

  let buffer = Buffer.alloc(0);
  socket.on('data', (data) => {
    buffer = Buffer.concat([buffer, data]);
    while (buffer.length >= 2) {
      const opcode = buffer[0] & 0x0f;
      if (opcode === 0x8) { socket.end(); return; }
      const masked = (buffer[1] & 0x80) !== 0;
      let len = buffer[1] & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (buffer.length < 4) return;
        len = buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (buffer.length < 10) return;
        len = Number(buffer.readBigUInt64BE(2));
        offset = 10;
      }
      const maskLen = masked ? 4 : 0;
      if (buffer.length < offset + maskLen + len) return;
      const mask = masked ? buffer.subarray(offset, offset + 4) : null;
      const payload = Buffer.from(buffer.subarray(offset + maskLen, offset + maskLen + len));
      if (mask) {
        for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
      }
      buffer = buffer.subarray(offset + maskLen + len);
      if (opcode === 0x1) {
        const msg = payload.toString('utf8').trim();
        if (msg) engine.stdin.write(msg + '\n');
      }
    }
  });

  socket.on('close', () => {
    console.log('[-] Client disconnected, killing engine');
    engine.kill();
  });
});

server.listen(port, () => {
  console.log(`Caissa UCI WebSocket Bridge listening on ws://localhost:${port} (engine: ${engineBin})`);
});
