-- AlterTable
ALTER TABLE "Country" ADD COLUMN IF NOT EXISTS "metaTitle" TEXT;
ALTER TABLE "Country" ADD COLUMN IF NOT EXISTS "metaDescription" TEXT;

-- AlterTable
ALTER TABLE "ServiceCategory" ADD COLUMN IF NOT EXISTS "metaTitle" TEXT;
ALTER TABLE "ServiceCategory" ADD COLUMN IF NOT EXISTS "metaDescription" TEXT;

-- AlterTable
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "metaTitle" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "metaDescription" TEXT;
