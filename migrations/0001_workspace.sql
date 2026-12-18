CREATE TABLE IF NOT EXISTS customers (
 id TEXT PRIMARY KEY, company TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '',
 email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT '潜在客户', notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS inquiries (
 id TEXT PRIMARY KEY, customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
 company TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
 phone TEXT NOT NULL DEFAULT '', product TEXT NOT NULL, quantity TEXT NOT NULL DEFAULT '', details TEXT NOT NULL DEFAULT '',
 source TEXT NOT NULL DEFAULT '', locale TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT '新询盘',
 quotation TEXT NOT NULL DEFAULT '', next_date TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS inquiry_status ON inquiries(status, next_date);
CREATE INDEX IF NOT EXISTS inquiry_customer ON inquiries(customer_id);
CREATE TABLE IF NOT EXISTS followups (
 id TEXT PRIMARY KEY, customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
 inquiry_id TEXT REFERENCES inquiries(id) ON DELETE SET NULL, channel TEXT NOT NULL,
 summary TEXT NOT NULL, next_date TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 CHECK(customer_id IS NOT NULL OR inquiry_id IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS tasks (
 id TEXT PRIMARY KEY, inquiry_id TEXT REFERENCES inquiries(id) ON DELETE SET NULL,
 title TEXT NOT NULL, due_date TEXT NOT NULL, priority TEXT NOT NULL DEFAULT '普通',
 status TEXT NOT NULL DEFAULT '待办', notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tasks_due ON tasks(status,due_date);
CREATE TABLE IF NOT EXISTS suppliers (
 id TEXT PRIMARY KEY, company TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '',
 email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '',
 website TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT '待核实', notes TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attachments (
 id TEXT PRIMARY KEY, inquiry_id TEXT REFERENCES inquiries(id) ON DELETE SET NULL,
 name TEXT NOT NULL, size INTEGER NOT NULL, mime TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS workspace_audit (
 id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, entity TEXT NOT NULL,
 entity_id TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS page_daily (
 day TEXT NOT NULL, path TEXT NOT NULL, country TEXT NOT NULL, source TEXT NOT NULL,
 views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,path,country,source)
);
