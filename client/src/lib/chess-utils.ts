import { Chess } from 'chess.js';
import { Color, Key } from 'chessground/types';

// Convert chess.js color to chessground color
export function toColor(chess: Chess): Color {
  return chess.turn() === 'w' ? 'white' : 'black';
}

// Convert square notation (e.g., 'e2') to chessground Key
export function toKey(square: string): Key {
  return square as Key;
}

// Get legal moves from a position
export function getLegalMoves(chess: Chess): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  const moves = chess.moves({ verbose: true });

  for (const move of moves) {
    const from = toKey(move.from);
    const to = toKey(move.to);
    
    if (!dests.has(from)) {
      dests.set(from, []);
    }
    dests.get(from)!.push(to);
  }

  return dests;
}

// Validate FEN string
export function isValidFen(fen: string): boolean {
  try {
    const chess = new Chess(fen);
    return chess.fen() !== null;
  } catch {
    return false;
  }
}

// Get starting position FEN
export function getStartingFen(): string {
  return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
}

// Convert move to UCI format
export function moveToUci(from: Key, to: Key, promotion?: string): string {
  return `${from}${to}${promotion || ''}`;
}

// Parse UCI move
export function parseUci(uci: string): { from: Key; to: Key; promotion?: string } {
  return {
    from: uci.slice(0, 2) as Key,
    to: uci.slice(2, 4) as Key,
    promotion: uci.length > 4 ? uci[4] : undefined,
  };
}

// Convert chess.js move history to PGN
export function movesToPgn(chess: Chess): string {
  return chess.pgn();
}

// Load PGN into chess instance
export function loadPgn(chess: Chess, pgn: string): boolean {
  try {
    chess.loadPgn(pgn);
    return true;
  } catch {
    return false;
  }
}
