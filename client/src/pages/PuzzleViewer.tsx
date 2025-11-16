import { useEffect, useState, useCallback } from 'react';
import { useRoute, useLocation } from 'wouter';
import { Chess } from 'chess.js';
import { Api } from 'chessground/api';
import Chessboard from '@/components/Chessboard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { 
  getPuzzle, 
  deletePuzzle,
  Puzzle 
} from '@/lib/database';
import { toColor, getLegalMoves } from '@/lib/chess-utils';
import { getStockfishEngine, EngineLine } from '@/lib/stockfish';
import { 
  ArrowLeft, 
  Edit, 
  Trash2, 
  Play, 
  RotateCcw,
  Zap,
  ZapOff,
  ExternalLink
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function PuzzleViewer() {
  const [, params] = useRoute('/puzzle/:id/view');
  const [, setLocation] = useLocation();
  const puzzleId = params?.id ? parseInt(params.id) : null;

  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [chess] = useState(() => new Chess());
  const [boardApi, setBoardApi] = useState<Api | null>(null);
  const [currentMoveIndex, setCurrentMoveIndex] = useState(-1);
  const [solutionMoves, setSolutionMoves] = useState<string[]>([]);
  
  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [engineLines, setEngineLines] = useState<EngineLine[]>([]);
  
  // Delete dialog
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  useEffect(() => {
    if (puzzleId) {
      loadPuzzle(puzzleId);
    }

    return () => {
      if (isAnalyzing) {
        getStockfishEngine().stopAnalysis();
      }
    };
  }, [puzzleId]);

  const loadPuzzle = async (id: number) => {
    const p = await getPuzzle(id);
    if (p) {
      setPuzzle(p);
      chess.load(p.fen);
      
      if (p.solution) {
        try {
          const moves = JSON.parse(p.solution);
          setSolutionMoves(moves);
        } catch {
          setSolutionMoves([]);
        }
      }
      
      updateBoard();
    } else {
      toast.error('Puzzle not found');
      setLocation('/');
    }
  };

  const updateBoard = useCallback(() => {
    if (!boardApi) return;

    boardApi.set({
      fen: chess.fen(),
      turnColor: toColor(chess),
      movable: {
        free: false,
        color: undefined,
        dests: new Map(),
      },
    });

    // Update analysis if active
    if (isAnalyzing) {
      getStockfishEngine().startAnalysis(chess.fen(), setEngineLines);
    }
  }, [boardApi, chess, isAnalyzing]);

  const handlePlaySolution = () => {
    if (!puzzle || solutionMoves.length === 0) return;
    
    chess.load(puzzle.fen);
    setCurrentMoveIndex(-1);
    updateBoard();
    toast.info('Playing solution...');
  };

  const handleNextMove = () => {
    if (currentMoveIndex >= solutionMoves.length - 1) return;
    
    const nextIndex = currentMoveIndex + 1;
    const move = solutionMoves[nextIndex];
    
    try {
      chess.move(move);
      setCurrentMoveIndex(nextIndex);
      updateBoard();
    } catch (e) {
      toast.error('Invalid move in solution');
      console.error(e);
    }
  };

  const handlePrevMove = () => {
    if (currentMoveIndex < 0 || !puzzle) return;
    
    // Reload position and replay moves up to previous index
    chess.load(puzzle.fen);
    const targetIndex = currentMoveIndex - 1;
    
    for (let i = 0; i <= targetIndex; i++) {
      chess.move(solutionMoves[i]);
    }
    
    setCurrentMoveIndex(targetIndex);
    updateBoard();
  };

  const handleReset = () => {
    if (!puzzle) return;
    chess.load(puzzle.fen);
    setCurrentMoveIndex(-1);
    updateBoard();
  };

  const toggleAnalysis = async () => {
    if (isAnalyzing) {
      getStockfishEngine().stopAnalysis();
      setIsAnalyzing(false);
      setEngineLines([]);
    } else {
      toast.info('Starting analysis...');
      setIsAnalyzing(true);
      
      try {
        const engine = getStockfishEngine();
        await engine.waitReady();
        engine.startAnalysis(chess.fen(), setEngineLines);
      } catch (e) {
        toast.error('Failed to start analysis');
        console.error(e);
        setIsAnalyzing(false);
      }
    }
  };

  const handleDelete = async () => {
    if (!puzzleId) return;
    
    try {
      await deletePuzzle(puzzleId);
      toast.success('Puzzle deleted');
      setLocation('/');
    } catch (e) {
      toast.error('Failed to delete puzzle');
      console.error(e);
    }
  };

  if (!puzzle) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setLocation('/')}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-3xl font-bold">Puzzle #{puzzle.id}</h1>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setLocation(`/puzzle/${puzzleId}`)}
            >
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
            <Button
              variant="destructive"
              onClick={() => setShowDeleteDialog(true)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Left column: Board and controls */}
          <div className="space-y-4">
            <div className="flex justify-center">
              <Chessboard
                config={{
                  fen: chess.fen(),
                  turnColor: toColor(chess),
                }}
                onApiReady={setBoardApi}
              />
            </div>

            {/* Solution controls */}
            {solutionMoves.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Solution</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-md bg-muted p-3 font-mono text-sm">
                    {solutionMoves.map((move, idx) => (
                      <span
                        key={idx}
                        className={idx === currentMoveIndex ? 'font-bold text-primary' : ''}
                      >
                        {move}{' '}
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={handleReset}
                      variant="outline"
                      size="sm"
                    >
                      <RotateCcw className="mr-2 h-4 w-4" />
                      Reset
                    </Button>
                    <Button
                      onClick={handlePrevMove}
                      variant="outline"
                      size="sm"
                      disabled={currentMoveIndex < 0}
                    >
                      ← Prev
                    </Button>
                    <Button
                      onClick={handleNextMove}
                      variant="outline"
                      size="sm"
                      disabled={currentMoveIndex >= solutionMoves.length - 1}
                    >
                      Next →
                    </Button>
                    <Button
                      onClick={handlePlaySolution}
                      variant="default"
                      size="sm"
                    >
                      <Play className="mr-2 h-4 w-4" />
                      Replay
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Analysis */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-lg">Engine Analysis</CardTitle>
                <Button
                  onClick={toggleAnalysis}
                  variant={isAnalyzing ? 'default' : 'outline'}
                  size="sm"
                >
                  {isAnalyzing ? (
                    <>
                      <ZapOff className="mr-2 h-4 w-4" />
                      Stop
                    </>
                  ) : (
                    <>
                      <Zap className="mr-2 h-4 w-4" />
                      Analyze
                    </>
                  )}
                </Button>
              </CardHeader>
              <CardContent>
                {isAnalyzing ? (
                  engineLines.length > 0 ? (
                    <div className="space-y-2">
                      {engineLines.map((line, idx) => (
                        <div
                          key={idx}
                          className="rounded-md bg-muted p-3 text-sm"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold">{line.score}</span>
                            <span className="text-xs text-muted-foreground">
                              Depth {line.depth}
                            </span>
                          </div>
                          <div className="font-mono text-xs text-muted-foreground">
                            {line.moves.split(' ').slice(0, 8).join(' ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Analyzing...</p>
                  )
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Click "Analyze" to start Stockfish analysis
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right column: Details */}
          <div className="space-y-6">
            {/* Tags */}
            {puzzle.tags && puzzle.tags.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Tags</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {puzzle.tags.map(tag => (
                      <Badge key={tag} variant="secondary">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Source */}
            {puzzle.source_url && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Source</CardTitle>
                </CardHeader>
                <CardContent>
                  <a
                    href={puzzle.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-primary hover:underline"
                  >
                    <ExternalLink className="h-4 w-4" />
                    {puzzle.source_url}
                  </a>
                </CardContent>
              </Card>
            )}

            {/* Notes */}
            {puzzle.notes && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm">{puzzle.notes}</p>
                </CardContent>
              </Card>
            )}

            {/* FEN */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">FEN</CardTitle>
              </CardHeader>
              <CardContent>
                <code className="text-xs break-all">{puzzle.fen}</code>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Puzzle?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the puzzle
              from your database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
