PRAGMA foreign_keys = ON;

CREATE TABLE warehouse_locations (
  id TEXT PRIMARY KEY,
  sandbox_id TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  code TEXT NOT NULL,
  zone TEXT NOT NULL,
  location_type TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity >= 0),
  occupied INTEGER NOT NULL DEFAULT 0 CHECK (occupied >= 0),
  status TEXT NOT NULL DEFAULT 'available',
  UNIQUE (sandbox_id, code),
  FOREIGN KEY (sandbox_id) REFERENCES sandboxes(id) ON DELETE CASCADE
);

CREATE TABLE handling_units (
  id TEXT PRIMARY KEY,
  sandbox_id TEXT NOT NULL,
  lpn TEXT NOT NULL,
  product_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  location_id TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (sandbox_id, lpn),
  FOREIGN KEY (sandbox_id) REFERENCES sandboxes(id) ON DELETE CASCADE,
  FOREIGN KEY (location_id) REFERENCES warehouse_locations(id)
);

CREATE TABLE automation_equipment (
  id TEXT PRIMARY KEY,
  sandbox_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  equipment_type TEXT NOT NULL,
  status TEXT NOT NULL,
  battery INTEGER NOT NULL CHECK (battery BETWEEN 0 AND 100),
  current_task_id TEXT,
  updated_at TEXT NOT NULL,
  UNIQUE (sandbox_id, code),
  FOREIGN KEY (sandbox_id) REFERENCES sandboxes(id) ON DELETE CASCADE
);

CREATE TABLE warehouse_tasks (
  id TEXT PRIMARY KEY,
  sandbox_id TEXT NOT NULL,
  task_no TEXT NOT NULL,
  task_type TEXT NOT NULL,
  status TEXT NOT NULL,
  priority TEXT NOT NULL,
  source_location_id TEXT NOT NULL,
  target_location_id TEXT NOT NULL,
  handling_unit_id TEXT NOT NULL,
  equipment_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (sandbox_id, task_no),
  FOREIGN KEY (sandbox_id) REFERENCES sandboxes(id) ON DELETE CASCADE,
  FOREIGN KEY (source_location_id) REFERENCES warehouse_locations(id),
  FOREIGN KEY (target_location_id) REFERENCES warehouse_locations(id),
  FOREIGN KEY (handling_unit_id) REFERENCES handling_units(id),
  FOREIGN KEY (equipment_id) REFERENCES automation_equipment(id)
);

CREATE TABLE task_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL,
  status TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (task_id) REFERENCES warehouse_tasks(id) ON DELETE CASCADE
);

CREATE INDEX idx_locations_sandbox ON warehouse_locations(sandbox_id, warehouse_id, zone);
CREATE INDEX idx_lpn_sandbox ON handling_units(sandbox_id, created_at DESC);
CREATE INDEX idx_tasks_sandbox ON warehouse_tasks(sandbox_id, status, created_at DESC);
CREATE INDEX idx_equipment_sandbox ON automation_equipment(sandbox_id, status);
