-- Cupo diario de las funciones de IA del buscador y de Axo. Aplicado en CROQUIS_QUOTA el 23 dic 2026.
CREATE TABLE IF NOT EXISTS ai_daily (day TEXT PRIMARY KEY, attempts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ai_visitor (day TEXT NOT NULL, visitor TEXT NOT NULL, attempts INTEGER NOT NULL, PRIMARY KEY (day, visitor));
