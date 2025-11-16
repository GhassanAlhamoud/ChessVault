import { useEffect, useState, useCallback } from 'react';
import { useRoute, useLocation } from 'wouter';
import { Chess } from 'chess.js';
import { Api } from 'chessground/api';
import Chessboard from '@/components/Chessboard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  createPuzzle, 
  updatePuzzle, 
  getPuzzle, 
  getAllTags,
  Puzzle 
} from '@/lib/database';
import { toColor, getLegalMoves, isValidFen, getStartingFen } from '@/lib/chess-utils';
import { ArrowLeft, Save, Trash2, X } from 'lucide-react';

export default function PuzzleEditor() {
  const [, params] = useRoute('/puzzle/:id');
  const [, setLocation] = useLocation();
  const puzzleId = params?.id ? parseInt(params.id) : null;
  const isEditMode = puzzleId !== null;

  const [fen, setFen] = useState(getStartingFen());
  const [sourceUrl, setSourceUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [allTags, setAllTags] = useState<string[]>([]);
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);
  
  const [chess] = useState(() => new Chess());
  const [boardApi, setBoardApi] = useState<Api | null>(null);
  const [isEditingSolution, setIsEditingSolution] = useState(false);
  const [solutionMoves, setSolutionMoves] = useState<string[]>([]);

  // Load puzzle if editing
  useEffect(() => {
    if (isEditMode && puzzleId) {
      loadPuzzle(puzzleId);
    }
  }, [puzzleId, isEditMode]);

  // Load all tags for autocomplete
  useEffect(() => {
    loadAllTags();
  }, []);

  // Update chess instance when FEN changes
  useEffect(() => {
    if (isValidFen(fen)) {
      try {
        chess.load(fen);
        updateBoard();
      } catch (e) {
        console.error('Invalid FEN:', e);
      }
    }
  }, [fen]);

  const loadPuzzle = async (id: number) => {
    const puzzle = await getPuzzle(id);
    if (puzzle) {
      setFen(puzzle.fen);
      setSourceUrl(puzzle.source_url || '');
      setNotes(puzzle.notes || '');
      setTags(puzzle.tags || []);
      
      if (puzzle.solution) {
        try {
          const moves = JSON.parse(puzzle.solution);
          setSolutionMoves(moves);
        } catch {
          setSolutionMoves([]);
        }
      }
    } else {
      toast.error('Puzzle not found');
      setLocation('/');
    }
  };

  const loadAllTags = async () => {
    const tags = await getAllTags();
    setAllTags(tags);
  };

  const updateBoard = useCallback(() => {
    if (!boardApi) return;

    boardApi.set({
      fen: chess.fen(),
      turnColor: toColor(chess),
      movable: {
        free: false,
        color: isEditingSolution ? toColor(chess) : undefined,
        dests: isEditingSolution ? getLegalMoves(chess) : new Map(),
      },
      events: {
        move: isEditingSolution ? handleMove : undefined,
      },
    });
  }, [boardApi, chess, isEditingSolution]);

  const handleMove = (orig: string, dest: string) => {
    try {
      const move = chess.move({
        from: orig,
        to: dest,
        promotion: 'q', // Always promote to queen for simplicity
      });

      if (move) {
        setSolutionMoves(prev => [...prev, move.san]);
        updateBoard();
      }
    } catch (e) {
      console.error('Invalid move:', e);
    }
  };

  const handleFenChange = (newFen: string) => {
    setFen(newFen);
    if (isValidFen(newFen)) {
      toast.success('Valid FEN loaded');
    }
  };

  const handleAddTag = (tagName: string) => {
    const trimmed = tagName.trim();
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed]);
      setTagInput('');
      setShowTagSuggestions(false);
      
      // Add to all tags if new
      if (!allTags.includes(trimmed)) {
        setAllTags([...allTags, trimmed].sort());
      }
    }
  };

  const handleRemoveTag = (tagName: string) => {
    setTags(tags.filter(t => t !== tagName));
  };

  const handleStartEditSolution = () => {
    chess.load(fen);
    setSolutionMoves([]);
    setIsEditingSolution(true);
    updateBoard();
    toast.info('Make moves on the board to define the solution');
  };

  const handleStopEditSolution = () => {
    setIsEditingSolution(false);
    chess.load(fen);
    updateBoard();
  };

  const handleResetSolution = () => {
    chess.load(fen);
    setSolutionMoves([]);
    updateBoard();
  };

  const handleSave = async () => {
    if (!isValidFen(fen)) {
      toast.error('Invalid FEN position');
      return;
    }

    const puzzle: Puzzle = {
      fen,
      source_url: sourceUrl || undefined,
      notes: notes || undefined,
      solution: solutionMoves.length > 0 ? JSON.stringify(solutionMoves) : undefined,
      tags,
    };

    try {
      if (isEditMode && puzzleId) {
        await updatePuzzle(puzzleId, puzzle);
        toast.success('Puzzle updated successfully');
      } else {
        const newId = await createPuzzle(puzzle);
        toast.success('Puzzle created successfully');
        setLocation(`/puzzle/${newId}`);
      }
    } catch (e) {
      toast.error('Failed to save puzzle');
      console.error(e);
    }
  };

  const filteredTagSuggestions = allTags.filter(
    tag => 
      tag.toLowerCase().includes(tagInput.toLowerCase()) && 
      !tags.includes(tag)
  );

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
            <h1 className="text-3xl font-bold">
              {isEditMode ? 'Edit Puzzle' : 'Create Puzzle'}
            </h1>
          </div>
          <Button onClick={handleSave} size="lg">
            <Save className="mr-2 h-4 w-4" />
            Save Puzzle
          </Button>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Left column: Board */}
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

            {/* Solution editing */}
            <div className="space-y-2">
              <Label>Solution</Label>
              {!isEditingSolution ? (
                <div className="space-y-2">
                  {solutionMoves.length > 0 && (
                    <div className="rounded-md border p-3">
                      <p className="text-sm font-mono">{solutionMoves.join(' ')}</p>
                    </div>
                  )}
                  <Button
                    onClick={handleStartEditSolution}
                    variant="outline"
                    className="w-full"
                  >
                    {solutionMoves.length > 0 ? 'Edit Solution' : 'Define Solution'}
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="rounded-md border p-3 min-h-[60px]">
                    <p className="text-sm font-mono">
                      {solutionMoves.length > 0 ? solutionMoves.join(' ') : 'Make moves on the board...'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={handleResetSolution}
                      variant="outline"
                      size="sm"
                    >
                      Reset
                    </Button>
                    <Button
                      onClick={handleStopEditSolution}
                      variant="default"
                      size="sm"
                      className="flex-1"
                    >
                      Done
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right column: Form */}
          <div className="space-y-6">
            {/* FEN Input */}
            <div className="space-y-2">
              <Label htmlFor="fen">FEN Position</Label>
              <Textarea
                id="fen"
                value={fen}
                onChange={(e) => handleFenChange(e.target.value)}
                placeholder="Paste FEN string here..."
                rows={3}
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Paste a FEN string to load a position
              </p>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <Label htmlFor="tags">Tags</Label>
              <div className="flex flex-wrap gap-2 mb-2">
                {tags.map(tag => (
                  <Badge key={tag} variant="secondary" className="gap-1">
                    {tag}
                    <button
                      onClick={() => handleRemoveTag(tag)}
                      className="ml-1 hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="relative">
                <Input
                  id="tags"
                  value={tagInput}
                  onChange={(e) => {
                    setTagInput(e.target.value);
                    setShowTagSuggestions(e.target.value.length > 0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag(tagInput);
                    }
                  }}
                  onFocus={() => setShowTagSuggestions(tagInput.length > 0)}
                  placeholder="Type to add tags..."
                />
                {showTagSuggestions && filteredTagSuggestions.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-popover border rounded-md shadow-lg max-h-48 overflow-auto">
                    {filteredTagSuggestions.map(tag => (
                      <button
                        key={tag}
                        onClick={() => handleAddTag(tag)}
                        className="w-full px-3 py-2 text-left hover:bg-accent text-sm"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Press Enter to add a tag
              </p>
            </div>

            {/* Source URL */}
            <div className="space-y-2">
              <Label htmlFor="source">Source URL (optional)</Label>
              <Input
                id="source"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://lichess.org/..."
              />
              <p className="text-xs text-muted-foreground">
                Link to the original game or puzzle
              </p>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add your notes about this puzzle..."
                rows={6}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
