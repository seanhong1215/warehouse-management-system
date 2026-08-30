PRAGMA foreign_keys = ON;

CREATE TABLE sandboxes (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE inventory (
  sandbox_id TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  on_hand INTEGER NOT NULL CHECK (on_hand >= 0),
  reserved INTEGER NOT NULL DEFAULT 0 CHECK (reserved >= 0 AND reserved <= on_hand),
  reorder_point INTEGER NOT NULL DEFAULT 0 CHECK (reorder_point >= 0),
  version INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (sandbox_id, warehouse_id, product_id),
  FOREIGN KEY (sandbox_id) REFERENCES sandboxes(id) ON DELETE CASCADE
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  sandbox_id TEXT NOT NULL,
  order_no TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  contact_id TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  picking_method TEXT NOT NULL,
  logistics_method TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  recipient_postal_code TEXT NOT NULL,
  recipient_address TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  returned_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (sandbox_id, order_no),
  FOREIGN KEY (sandbox_id) REFERENCES sandboxes(id) ON DELETE CASCADE
);

CREATE TABLE order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE TABLE order_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL,
  status TEXT NOT NULL,
  label TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE TABLE stock_movements (
  id TEXT PRIMARY KEY,
  sandbox_id TEXT NOT NULL,
  type TEXT NOT NULL,
  product_id TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  reference_no TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (sandbox_id) REFERENCES sandboxes(id) ON DELETE CASCADE
);

CREATE TABLE exceptions (
  id TEXT PRIMARY KEY,
  sandbox_id TEXT NOT NULL,
  case_no TEXT NOT NULL,
  shipment_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity TEXT NOT NULL,
  status TEXT NOT NULL,
  assignee TEXT NOT NULL DEFAULT '',
  resolution TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (sandbox_id, case_no),
  FOREIGN KEY (sandbox_id) REFERENCES sandboxes(id) ON DELETE CASCADE,
  FOREIGN KEY (shipment_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE TABLE idempotency_keys (
  sandbox_id TEXT NOT NULL,
  key TEXT NOT NULL,
  response_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (sandbox_id, key),
  FOREIGN KEY (sandbox_id) REFERENCES sandboxes(id) ON DELETE CASCADE
);

CREATE INDEX idx_orders_sandbox_created ON orders(sandbox_id, created_at DESC);
CREATE INDEX idx_orders_sandbox_status ON orders(sandbox_id, status);
CREATE INDEX idx_movements_lookup ON stock_movements(sandbox_id, warehouse_id, product_id, created_at DESC);
CREATE INDEX idx_exceptions_sandbox_status ON exceptions(sandbox_id, status, updated_at DESC);
CREATE INDEX idx_exceptions_shipment ON exceptions(shipment_id);
