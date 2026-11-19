-- Additive Stage 2 Featured Launch & Property Dual-Video / Mobile Video fields
-- Reuses existing Property model cleanly without dropping any columns or indexes.

ALTER TABLE "Property"
  ADD COLUMN IF NOT EXISTS "mainVideoMobileUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "mainVideoMobileThumb" TEXT;
