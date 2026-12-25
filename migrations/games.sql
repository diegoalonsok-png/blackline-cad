-- Salas de ajedrez en línea (Blackline Games). Aplicado en CROQUIS_QUOTA el 25 dic 2026. Sin datos personales; se borran a los siete días.
CREATE TABLE IF NOT EXISTS game_rooms (id TEXT PRIMARY KEY, w TEXT, b TEXT, fen TEXT NOT NULL, moves TEXT NOT NULL DEFAULT '', ended TEXT NOT NULL DEFAULT '', draw TEXT NOT NULL DEFAULT '', again TEXT NOT NULL DEFAULT '', open INTEGER NOT NULL DEFAULT 0, rtc_w TEXT NOT NULL DEFAULT '', rtc_b TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS game_rooms_open ON game_rooms (open, seen);
