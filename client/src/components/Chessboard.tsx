import { useEffect, useRef } from 'react';
import { Chessground as ChessgroundApi } from 'chessground';
import { Api } from 'chessground/api';
import { Config } from 'chessground/config';
import '../lib/chessground.css';

interface ChessboardProps {
  config?: Config;
  onApiReady?: (api: Api) => void;
}

export default function Chessboard({ config, onApiReady }: ChessboardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<Api | null>(null);

  useEffect(() => {
    if (!boardRef.current) return;

    // Initialize chessground
    const api = ChessgroundApi(boardRef.current, {
      movable: {
        free: false,
        color: 'both',
      },
      draggable: {
        enabled: true,
        showGhost: true,
      },
      drawable: {
        enabled: true,
        visible: true,
        defaultSnapToValidMove: true,
        eraseOnClick: true,
        shapes: [],
        autoShapes: [],
        brushes: {
          green: { key: 'g', color: '#15781B', opacity: 1, lineWidth: 10 },
          red: { key: 'r', color: '#882020', opacity: 1, lineWidth: 10 },
          blue: { key: 'b', color: '#003088', opacity: 1, lineWidth: 10 },
          yellow: { key: 'y', color: '#e68f00', opacity: 1, lineWidth: 10 },
        },
      },
      ...config,
    });

    apiRef.current = api;

    if (onApiReady) {
      onApiReady(api);
    }

    return () => {
      api.destroy();
    };
  }, []);

  // Update config when it changes
  useEffect(() => {
    if (apiRef.current && config) {
      apiRef.current.set(config);
    }
  }, [config]);

  return (
    <div 
      ref={boardRef} 
      className="cg-wrap"
      style={{ 
        width: '100%', 
        maxWidth: '600px',
        aspectRatio: '1/1'
      }}
    />
  );
}
