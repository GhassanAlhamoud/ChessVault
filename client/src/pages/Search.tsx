import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { 
  getAllTags, 
  getAllPuzzles,
  searchPuzzlesByTagsAnd,
  searchPuzzlesByTagsOr,
  Puzzle 
} from '@/lib/database';
import { ArrowLeft, Search as SearchIcon, X } from 'lucide-react';
import Chessboard from '@/components/Chessboard';

export default function Search() {
  const [, setLocation] = useLocation();
  const [allTags, setAllTags] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchMode, setSearchMode] = useState<'and' | 'or'>('and');
  const [results, setResults] = useState<Puzzle[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    loadTags();
    loadAllPuzzles();
  }, []);

  const loadTags = async () => {
    const tags = await getAllTags();
    setAllTags(tags);
  };

  const loadAllPuzzles = async () => {
    const puzzles = await getAllPuzzles();
    setResults(puzzles);
  };

  const handleAddTag = (tag: string) => {
    if (!selectedTags.includes(tag)) {
      setSelectedTags([...selectedTags, tag]);
    }
    setTagInput('');
    setShowSuggestions(false);
  };

  const handleRemoveTag = (tag: string) => {
    setSelectedTags(selectedTags.filter(t => t !== tag));
  };

  const handleSearch = async () => {
    setIsSearching(true);
    
    try {
      let puzzles: Puzzle[];
      
      if (selectedTags.length === 0) {
        puzzles = await getAllPuzzles();
      } else if (searchMode === 'and') {
        puzzles = await searchPuzzlesByTagsAnd(selectedTags);
      } else {
        puzzles = await searchPuzzlesByTagsOr(selectedTags);
      }
      
      setResults(puzzles);
    } catch (e) {
      console.error('Search failed:', e);
    } finally {
      setIsSearching(false);
    }
  };

  const handleClear = () => {
    setSelectedTags([]);
    loadAllPuzzles();
  };

  const filteredSuggestions = allTags.filter(
    tag => 
      tag.toLowerCase().includes(tagInput.toLowerCase()) && 
      !selectedTags.includes(tag)
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-8">
        <div className="mb-6 flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation('/')}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-3xl font-bold">Search Puzzles</h1>
        </div>

        {/* Search filters */}
        <Card className="mb-8">
          <CardContent className="pt-6 space-y-6">
            {/* Tag selection */}
            <div className="space-y-3">
              <Label>Filter by Tags</Label>
              
              {selectedTags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedTags.map(tag => (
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
              )}

              <div className="relative">
                <Input
                  value={tagInput}
                  onChange={(e) => {
                    setTagInput(e.target.value);
                    setShowSuggestions(e.target.value.length > 0);
                  }}
                  onFocus={() => setShowSuggestions(tagInput.length > 0)}
                  placeholder="Type to search tags..."
                />
                {showSuggestions && filteredSuggestions.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-popover border rounded-md shadow-lg max-h-48 overflow-auto">
                    {filteredSuggestions.map(tag => (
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

              {/* Quick tag selection */}
              {allTags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {allTags.slice(0, 10).map(tag => (
                    <Badge
                      key={tag}
                      variant="outline"
                      className="cursor-pointer hover:bg-accent"
                      onClick={() => handleAddTag(tag)}
                    >
                      + {tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* Search mode */}
            {selectedTags.length > 1 && (
              <div className="space-y-3">
                <Label>Search Mode</Label>
                <RadioGroup
                  value={searchMode}
                  onValueChange={(value) => setSearchMode(value as 'and' | 'or')}
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="and" id="and" />
                    <Label htmlFor="and" className="font-normal cursor-pointer">
                      AND (puzzle must have all selected tags)
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="or" id="or" />
                    <Label htmlFor="or" className="font-normal cursor-pointer">
                      OR (puzzle must have at least one selected tag)
                    </Label>
                  </div>
                </RadioGroup>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex gap-2">
              <Button
                onClick={handleSearch}
                disabled={isSearching}
                className="flex-1"
              >
                <SearchIcon className="mr-2 h-4 w-4" />
                {isSearching ? 'Searching...' : 'Search'}
              </Button>
              <Button
                onClick={handleClear}
                variant="outline"
              >
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">
              Results ({results.length})
            </h2>
          </div>

          {results.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                No puzzles found. Try adjusting your filters.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {results.map(puzzle => (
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
      </div>
    </div>
  );
}
