-- Shared lexical pilot. Apply to D1 only after verifying the target database.
CREATE VIRTUAL TABLE IF NOT EXISTS search_documents_fts USING fts5(
  url UNINDEXED, title, content,
  tokenize='unicode61 remove_diacritics 2'
);
