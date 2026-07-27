-- Enable pgvector extension (supported on Neon and most managed Postgres providers)
CREATE EXTENSION IF NOT EXISTS vector;

-- Embedding dimension is fixed at 1024 so local (bge-m3, 1024-dim) and
-- production (OpenAI text-embedding-3-small truncated via `dimensions: 1024`)
-- can share the same column and index.
ALTER TABLE "PolicySection" ADD COLUMN "embedding" vector(1024);

-- No ivfflat/hnsw index yet: with only a few dozen policy sections, a plain
-- sequential scan over the vector column is fast enough, and ivfflat needs a
-- meaningful row count to tune `lists` well. Add one later if PolicySection
-- grows into the thousands (see docs/database-setup.md).
