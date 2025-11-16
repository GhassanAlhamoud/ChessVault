import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getAllPuzzles, exportDatabase, importDatabase, Puzzle } from '@/lib/database';
import { Plus, Search, Download, Upload, Database } from 'lucide-react';
import { toast } from 'sonner';
import Chessboard from '@/components/Chessboard';
import { APP_TITLE } from '@/const';

export default function Home() {
  const [, setLocation] = useLocation();
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadPuzzles();
  }, []);

  const loadPuzzles = async () => {
    setIsLoading(true);
    try {
      const allPuzzles = await getAllPuzzles();
      setPuzzles(allPuzzles);
    } catch (e) {
      toast.error('Failed to load puzzles');
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const json = await exportDatabase();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chessvault-export-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Database exported successfully');
    } catch (e) {
      toast.error('Failed to export database');
      console.error(e);
    }
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        await importDatabase(text);
        toast.success('Database imported successfully');
        loadPuzzles();
      } catch (e) {
        toast.error('Failed to import database');
        console.error(e);
      }
    };
    input.click();
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold mb-2">{APP_TITLE}</h1>
              <p className="text-muted-foreground">
                Your personal chess puzzle database
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={handleExport}
                title="Export database"
              >
                <Download className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={handleImport}
                title="Import database"
              >
                <Upload className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="container mx-auto py-8">
        {/* Action buttons */}
        <div className="mb-8 flex gap-4">
          <Button
            onClick={() => setLocation('/puzzle/new')}
            size="lg"
            className="flex-1 sm:flex-none"
          >
            <Plus className="mr-2 h-5 w-5" />
            Create Puzzle
          </Button>
          <Button
            onClick={() => setLocation('/search')}
            variant="outline"
            size="lg"
            className="flex-1 sm:flex-none"
          >
            <Search className="mr-2 h-5 w-5" />
            Search
          </Button>
        </div>

        {/* Stats */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="rounded-full bg-primary/10 p-3">
                  <Database className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{puzzles.length}</p>
                  <p className="text-sm text-muted-foreground">Total Puzzles</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Puzzle list */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold">Recent Puzzles</h2>
          </div>

          {isLoading ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Loading puzzles...
              </CardContent>
            </Card>
          ) : puzzles.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Database className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No puzzles yet</h3>
                <p className="text-muted-foreground mb-4">
                  Create your first puzzle to get started
                </p>
                <Button onClick={() => setLocation('/puzzle/new')}>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Puzzle
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {puzzles.map(puzzle => (
                <Card
                  key={puzzle.id}
                  className="cursor-pointer hover:shadow-lg transition-shadow"
                  onClick={() => setLocation(`/puzzle/${puzzle.id}/view`)}
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold">Puzzle #{puzzle.id}</h3>
                    </div>

                    <div className="aspect-square bg-muted rounded-md overflow-hidden">
                      <Chessboard
                        config={{
                          fen: puzzle.fen,
                          viewOnly: true,
                          coordinates: false,
                          movable: {
                            free: false,
                            color: undefined,
                          },
                          draggable: {
                            enabled: false,
                          },
                          drawable: {
                            enabled: false,
                          },
                        }}
                      />
                    </div>

                    {puzzle.tags && puzzle.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {puzzle.tags.slice(0, 3).map(tag => (
                          <Badge key={tag} variant="secondary" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                        {puzzle.tags.length > 3 && (
                          <Badge variant="secondary" className="text-xs">
                            +{puzzle.tags.length - 3}
                          </Badge>
                        )}
                      </div>
                    )}

                    {puzzle.notes && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {puzzle.notes}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t mt-16">
        <div className="container mx-auto py-6 text-center text-sm text-muted-foreground">
          <p>
            ChessVault - Open-source chess puzzle database powered by Stockfish and Chessground
          </p>
        </div>
      </footer>
    </div>
  );
}
