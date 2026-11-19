-- Additive Stage 1 Hero Dual-Video / Responsive Art Direction fields
-- Reuses existing HomepageContent model cleanly without dropping any columns or indexes.

ALTER TABLE "HomepageContent"
  ADD COLUMN IF NOT EXISTS "heroVideoMobileUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "heroVideoMobileThumb" TEXT;
