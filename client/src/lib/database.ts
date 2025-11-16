import initSqlJs, { Database } from 'sql.js';

let db: Database | null = null;
let initPromise: Promise<void> | null = null;

const DB_NAME = 'chessvault_db';

// Initialize SQLite WASM
async function initDatabase(): Promise<void> {
  if (db) return;
  
  const SQL = await initSqlJs({
    locateFile: (file: string) => `https://sql.js.org/dist/${file}`
  });

  // Try to load existing database from localStorage
  const savedDb = localStorage.getItem(DB_NAME);
  if (savedDb) {
    const buffer = Uint8Array.from(atob(savedDb), c => c.charCodeAt(0));
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }
  
  // Always ensure schema exists
  createSchema();
}

// Create database schema
function createSchema(): void {
  if (!db) return;

  db.run(`
    CREATE TABLE IF NOT EXISTS puzzles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fen TEXT NOT NULL,
      source_url TEXT,
      notes TEXT,
      solution TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS puzzle_tags (
      puzzle_id INTEGER NOT NULL,
      tag_id INTEGER NOT NULL,
      PRIMARY KEY (puzzle_id, tag_id),
      FOREIGN KEY (puzzle_id) REFERENCES puzzles(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_puzzle_tags_puzzle_id ON puzzle_tags(puzzle_id);
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_puzzle_tags_tag_id ON puzzle_tags(tag_id);
  `);

  saveDatabase();
}

// Save database to localStorage
export function saveDatabase(): void {
  if (!db) return;
  const data = db.export();
  const base64 = btoa(String.fromCharCode.apply(null, Array.from(data)));
  localStorage.setItem(DB_NAME, base64);
}

// Get database instance
export async function getDatabase(): Promise<Database> {
  if (!initPromise) {
    initPromise = initDatabase();
  }
  await initPromise;
  if (!db) throw new Error('Database not initialized');
  return db;
}

// Puzzle interface
export interface Puzzle {
  id?: number;
  fen: string;
  source_url?: string;
  notes?: string;
  solution?: string;
  created_at?: number;
  updated_at?: number;
  tags?: string[];
}

// Create a new puzzle
export async function createPuzzle(puzzle: Puzzle): Promise<number> {
  const db = await getDatabase();
  const now = Date.now();
  
  db.run(
    `INSERT INTO puzzles (fen, source_url, notes, solution, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [puzzle.fen, puzzle.source_url || null, puzzle.notes || null, puzzle.solution || null, now, now]
  );

  const result = db.exec('SELECT last_insert_rowid() as id');
  const puzzleId = result[0].values[0][0] as number;

  // Add tags if provided
  if (puzzle.tags && puzzle.tags.length > 0) {
    await addTagsToPuzzle(puzzleId, puzzle.tags);
  }

  saveDatabase();
  return puzzleId;
}

// Get puzzle by ID
export async function getPuzzle(id: number): Promise<Puzzle | null> {
  const db = await getDatabase();
  const result = db.exec(
    `SELECT id, fen, source_url, notes, solution, created_at, updated_at
     FROM puzzles WHERE id = ?`,
    [id]
  );

  if (result.length === 0 || result[0].values.length === 0) {
    return null;
  }

  const row = result[0].values[0];
  const puzzle: Puzzle = {
    id: row[0] as number,
    fen: row[1] as string,
    source_url: row[2] as string | undefined,
    notes: row[3] as string | undefined,
    solution: row[4] as string | undefined,
    created_at: row[5] as number,
    updated_at: row[6] as number,
    tags: await getPuzzleTags(row[0] as number)
  };

  return puzzle;
}

// Update puzzle
export async function updatePuzzle(id: number, puzzle: Partial<Puzzle>): Promise<void> {
  const db = await getDatabase();
  const now = Date.now();

  const fields: string[] = [];
  const values: any[] = [];

  if (puzzle.fen !== undefined) {
    fields.push('fen = ?');
    values.push(puzzle.fen);
  }
  if (puzzle.source_url !== undefined) {
    fields.push('source_url = ?');
    values.push(puzzle.source_url || null);
  }
  if (puzzle.notes !== undefined) {
    fields.push('notes = ?');
    values.push(puzzle.notes || null);
  }
  if (puzzle.solution !== undefined) {
    fields.push('solution = ?');
    values.push(puzzle.solution || null);
  }

  fields.push('updated_at = ?');
  values.push(now);
  values.push(id);

  db.run(`UPDATE puzzles SET ${fields.join(', ')} WHERE id = ?`, values);

  // Update tags if provided
  if (puzzle.tags !== undefined) {
    await replacePuzzleTags(id, puzzle.tags);
  }

  saveDatabase();
}

// Delete puzzle
export async function deletePuzzle(id: number): Promise<void> {
  const db = await getDatabase();
  db.run('DELETE FROM puzzles WHERE id = ?', [id]);
  saveDatabase();
}

// Get all puzzles
export async function getAllPuzzles(): Promise<Puzzle[]> {
  const db = await getDatabase();
  const result = db.exec(
    `SELECT id, fen, source_url, notes, solution, created_at, updated_at
     FROM puzzles ORDER BY created_at DESC`
  );

  if (result.length === 0) {
    return [];
  }

  const puzzles: Puzzle[] = [];
  for (const row of result[0].values) {
    const puzzle: Puzzle = {
      id: row[0] as number,
      fen: row[1] as string,
      source_url: row[2] as string | undefined,
      notes: row[3] as string | undefined,
      solution: row[4] as string | undefined,
      created_at: row[5] as number,
      updated_at: row[6] as number,
      tags: await getPuzzleTags(row[0] as number)
    };
    puzzles.push(puzzle);
  }

  return puzzles;
}

// Search puzzles by tags (AND logic)
export async function searchPuzzlesByTagsAnd(tagNames: string[]): Promise<Puzzle[]> {
  if (tagNames.length === 0) {
    return getAllPuzzles();
  }

  const db = await getDatabase();
  const placeholders = tagNames.map(() => '?').join(',');
  
  const query = `
    SELECT p.id, p.fen, p.source_url, p.notes, p.solution, p.created_at, p.updated_at
    FROM puzzles p
    WHERE p.id IN (
      SELECT pt.puzzle_id
      FROM puzzle_tags pt
      JOIN tags t ON pt.tag_id = t.id
      WHERE t.name IN (${placeholders})
      GROUP BY pt.puzzle_id
      HAVING COUNT(DISTINCT t.id) = ?
    )
    ORDER BY p.created_at DESC
  `;

  const result = db.exec(query, [...tagNames, tagNames.length]);

  if (result.length === 0) {
    return [];
  }

  const puzzles: Puzzle[] = [];
  for (const row of result[0].values) {
    const puzzle: Puzzle = {
      id: row[0] as number,
      fen: row[1] as string,
      source_url: row[2] as string | undefined,
      notes: row[3] as string | undefined,
      solution: row[4] as string | undefined,
      created_at: row[5] as number,
      updated_at: row[6] as number,
      tags: await getPuzzleTags(row[0] as number)
    };
    puzzles.push(puzzle);
  }

  return puzzles;
}

// Search puzzles by tags (OR logic)
export async function searchPuzzlesByTagsOr(tagNames: string[]): Promise<Puzzle[]> {
  if (tagNames.length === 0) {
    return getAllPuzzles();
  }

  const db = await getDatabase();
  const placeholders = tagNames.map(() => '?').join(',');
  
  const query = `
    SELECT DISTINCT p.id, p.fen, p.source_url, p.notes, p.solution, p.created_at, p.updated_at
    FROM puzzles p
    JOIN puzzle_tags pt ON p.id = pt.puzzle_id
    JOIN tags t ON pt.tag_id = t.id
    WHERE t.name IN (${placeholders})
    ORDER BY p.created_at DESC
  `;

  const result = db.exec(query, tagNames);

  if (result.length === 0) {
    return [];
  }

  const puzzles: Puzzle[] = [];
  for (const row of result[0].values) {
    const puzzle: Puzzle = {
      id: row[0] as number,
      fen: row[1] as string,
      source_url: row[2] as string | undefined,
      notes: row[3] as string | undefined,
      solution: row[4] as string | undefined,
      created_at: row[5] as number,
      updated_at: row[6] as number,
      tags: await getPuzzleTags(row[0] as number)
    };
    puzzles.push(puzzle);
  }

  return puzzles;
}

// Get all tags
export async function getAllTags(): Promise<string[]> {
  const db = await getDatabase();
  const result = db.exec('SELECT name FROM tags ORDER BY name');

  if (result.length === 0) {
    return [];
  }

  return result[0].values.map((row: any) => row[0] as string);
}

// Get tags for a puzzle
async function getPuzzleTags(puzzleId: number): Promise<string[]> {
  const db = await getDatabase();
  const result = db.exec(
    `SELECT t.name FROM tags t
     JOIN puzzle_tags pt ON t.id = pt.tag_id
     WHERE pt.puzzle_id = ?
     ORDER BY t.name`,
    [puzzleId]
  );

  if (result.length === 0) {
    return [];
  }

  return result[0].values.map((row: any) => row[0] as string);
}

// Add tags to puzzle
async function addTagsToPuzzle(puzzleId: number, tagNames: string[]): Promise<void> {
  const db = await getDatabase();

  for (const tagName of tagNames) {
    // Insert tag if it doesn't exist
    db.run('INSERT OR IGNORE INTO tags (name) VALUES (?)', [tagName]);

    // Get tag ID
    const result = db.exec('SELECT id FROM tags WHERE name = ?', [tagName]);
    const tagId = result[0].values[0][0] as number;

    // Link tag to puzzle
    db.run('INSERT OR IGNORE INTO puzzle_tags (puzzle_id, tag_id) VALUES (?, ?)', [puzzleId, tagId]);
  }
}

// Replace all tags for a puzzle
async function replacePuzzleTags(puzzleId: number, tagNames: string[]): Promise<void> {
  const db = await getDatabase();

  // Remove existing tags
  db.run('DELETE FROM puzzle_tags WHERE puzzle_id = ?', [puzzleId]);

  // Add new tags
  if (tagNames.length > 0) {
    await addTagsToPuzzle(puzzleId, tagNames);
  }
}

// Export database as JSON
export async function exportDatabase(): Promise<string> {
  const puzzles = await getAllPuzzles();
  return JSON.stringify(puzzles, null, 2);
}

// Import database from JSON
export async function importDatabase(jsonData: string): Promise<void> {
  const puzzles = JSON.parse(jsonData) as Puzzle[];
  
  for (const puzzle of puzzles) {
    await createPuzzle(puzzle);
  }
}
