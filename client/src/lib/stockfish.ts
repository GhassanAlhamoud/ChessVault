export interface EngineEvaluation {
  depth: number;
  score: number; // In centipawns, positive = white advantage
  mate?: number; // Mate in X moves (positive = white mates, negative = black mates)
  pv: string[]; // Principal variation (best line)
}

export interface EngineLine {
  score: string;
  moves: string;
  depth: number;
}

export class StockfishEngine {
  private worker: Worker | null = null;
  private isReady = false;
  private readyPromise: Promise<void>;
  private messageHandlers: Map<string, (data: any) => void> = new Map();
  private currentEvalCallback: ((lines: EngineLine[]) => void) | null = null;
  private currentLines: Map<number, EngineLine> = new Map();

  constructor() {
    this.readyPromise = this.init();
  }

  private async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        // Load Stockfish from public directory
        this.worker = new Worker('/stockfish/stockfish-17.1-lite-single-03e3232.js');

        this.worker.onmessage = (e) => {
          const message = e.data;
          
          if (typeof message === 'string') {
            this.handleMessage(message);
          }
        };

        this.worker.onerror = (error) => {
          console.error('Stockfish worker error:', error);
          reject(error);
        };

        // Wait for UCI ready
        this.messageHandlers.set('uciok', () => {
          this.send('setoption name MultiPV value 3');
          this.send('setoption name UCI_AnalyseMode value true');
          this.send('isready');
        });

        this.messageHandlers.set('readyok', () => {
          this.isReady = true;
          resolve();
        });

        this.send('uci');
      } catch (error) {
        console.error('Failed to initialize Stockfish:', error);
        reject(error);
      }
    });
  }

  private handleMessage(message: string): void {
    // Handle ready messages
    if (message === 'uciok') {
      this.messageHandlers.get('uciok')?.(null);
      return;
    }

    if (message === 'readyok') {
      this.messageHandlers.get('readyok')?.(null);
      return;
    }

    // Handle evaluation info
    if (message.startsWith('info') && this.currentEvalCallback) {
      const parts = message.split(' ');
      
      // Parse multipv line number
      let multipv = 1;
      const multipvIdx = parts.indexOf('multipv');
      if (multipvIdx !== -1 && multipvIdx + 1 < parts.length) {
        multipv = parseInt(parts[multipvIdx + 1]);
      }

      // Parse depth
      let depth = 0;
      const depthIdx = parts.indexOf('depth');
      if (depthIdx !== -1 && depthIdx + 1 < parts.length) {
        depth = parseInt(parts[depthIdx + 1]);
      }

      // Parse score
      let score = '';
      const scoreIdx = parts.indexOf('score');
      if (scoreIdx !== -1 && scoreIdx + 2 < parts.length) {
        const scoreType = parts[scoreIdx + 1];
        const scoreValue = parts[scoreIdx + 2];
        
        if (scoreType === 'cp') {
          const cp = parseInt(scoreValue);
          score = (cp / 100).toFixed(2);
        } else if (scoreType === 'mate') {
          score = `M${scoreValue}`;
        }
      }

      // Parse PV (principal variation)
      let moves = '';
      const pvIdx = parts.indexOf('pv');
      if (pvIdx !== -1) {
        moves = parts.slice(pvIdx + 1).join(' ');
      }

      if (score && moves) {
        this.currentLines.set(multipv, { score, moves, depth });
        
        // Send top 3 lines
        const lines = Array.from(this.currentLines.entries())
          .sort((a, b) => a[0] - b[0])
          .slice(0, 3)
          .map(([_, line]) => line);
        
        this.currentEvalCallback(lines);
      }
    }
  }

  private send(command: string): void {
    if (this.worker) {
      this.worker.postMessage(command);
    }
  }

  async waitReady(): Promise<void> {
    await this.readyPromise;
  }

  startAnalysis(fen: string, onEval: (lines: EngineLine[]) => void): void {
    if (!this.isReady) {
      console.error('Engine not ready');
      return;
    }

    this.stopAnalysis();
    this.currentEvalCallback = onEval;
    this.currentLines.clear();

    this.send(`position fen ${fen}`);
    this.send('go infinite');
  }

  stopAnalysis(): void {
    this.send('stop');
    this.currentEvalCallback = null;
    this.currentLines.clear();
  }

  destroy(): void {
    this.stopAnalysis();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.isReady = false;
  }
}

// Singleton instance
let engineInstance: StockfishEngine | null = null;

export function getStockfishEngine(): StockfishEngine {
  if (!engineInstance) {
    engineInstance = new StockfishEngine();
  }
  return engineInstance;
}

export function destroyStockfishEngine(): void {
  if (engineInstance) {
    engineInstance.destroy();
    engineInstance = null;
  }
}
