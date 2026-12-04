PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS content (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('post','product','category','page','settings')),
 locale TEXT NOT NULL, slug TEXT NOT NULL, draft TEXT NOT NULL CHECK(json_valid(draft)),
 published TEXT CHECK(published IS NULL OR json_valid(published)),
 version INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, published_at TEXT, deleted_at TEXT,
 UNIQUE(kind,locale,slug)
);
CREATE INDEX IF NOT EXISTS content_public ON content(kind,locale,deleted_at,sort_order,published_at);
CREATE TABLE IF NOT EXISTS media (
 id TEXT PRIMARY KEY, object_key TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
 mime TEXT NOT NULL, bytes INTEGER NOT NULL, alt TEXT NOT NULL DEFAULT '{}',
 created_at TEXT NOT NULL, deleted_at TEXT
);
CREATE TABLE IF NOT EXISTS inquiries (
 id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK(json_valid(payload)),
 delivery TEXT NOT NULL DEFAULT 'pending', status TEXT NOT NULL DEFAULT 'new',
 note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS inquiry_created ON inquiries(created_at);
CREATE TABLE IF NOT EXISTS audit (
 id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT NOT NULL, action TEXT NOT NULL,
 target TEXT NOT NULL, created_at TEXT NOT NULL
);
