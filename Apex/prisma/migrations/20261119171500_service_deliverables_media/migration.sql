-- AlterTable
ALTER TABLE "ServiceCategory" ADD COLUMN IF NOT EXISTS "deliverablesVideoUrl" TEXT;
ALTER TABLE "ServiceCategory" ADD COLUMN IF NOT EXISTS "deliverablesImageUrl" TEXT;
ALTER TABLE "ServiceCategory" ADD COLUMN IF NOT EXISTS "deliverablesSubtitle" TEXT;
ALTER TABLE "ServiceCategory" ADD COLUMN IF NOT EXISTS "deliverablesBannerHeading" TEXT;
ALTER TABLE "ServiceCategory" ADD COLUMN IF NOT EXISTS "deliverablesBannerSubtext" TEXT;
ALTER TABLE "ServiceCategory" ADD COLUMN IF NOT EXISTS "deliverablesBannerEyebrow" TEXT;
