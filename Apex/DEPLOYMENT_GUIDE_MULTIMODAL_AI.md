# Apex AI — Multimodal Deployment & Rollout Guide

End-to-end guide for deploying **Apex AI Multimodal Attachments, Scanned PDF OCR, and Semantic Property Image Similarity** from **Local → CI/CD → Staging → Production**.

---

## 1. Local (Before Pushing to Git)

> **Already fixed:** The pre-existing TypeScript error in `src/lib/ai/crawler.ts` (`s.shortDescription` → `s.description`) is fixed. `npx tsc --noEmit` exits with **0 errors**.

1. **Verify build locally:**
   ```powershell
   cd e:\ApexaHoldings\Apex
   npx tsc --noEmit
   pnpm build
   ```
2. **Commit & push only your intended files** (check `git status` so `.env` or scratch files are never committed, and make sure `Apex/package.json` + `Apex/pnpm-lock.yaml` ARE included so CI `--frozen-lockfile` passes):
   ```powershell
   cd e:\ApexaHoldings
   git status
   git add -A
   git commit -m "feat(ai): multimodal attachments, scanned PDF OCR, and semantic image similarity"
   git push origin main
   ```

---

## 2. CI/CD (GitHub Actions — Automatic)

Your `.github/workflows/ci-cd.yml` runs automatically on push to `main` or `staging`:

1. **`quality-gate`:**
   - `pnpm install --frozen-lockfile`
   - `npx prisma generate`
   - `npx tsc --noEmit`
   - `pnpm build`
2. **`deploy-staging`:**
   - Pulls latest commit in `/var/www/apex-staging/Apex`
   - Installs dependencies, runs `prisma generate` + `prisma db push --skip-generate`
   - Builds Next.js production bundle
   - Runs `pm2 reload apex-staging`

Wait until both jobs show green ✅ in GitHub Actions.

---

## 3. Staging VPS (Can Be Done From Home / Any Laptop)

1. **Connect via SSH:**
   ```bash
   ssh root@191.96.25.68
   ```
   *(Characters are hidden while typing the password — that is normal.)*

2. **Apply the 2 safe additive SQL migrations (ensures raw `pgvector` HNSW index is created):**
   ```bash
   cd /var/www/apex-staging/Apex
   npx prisma db execute --file prisma/migrations/20261223144500_add_ai_chat_attachments/migration.sql --schema prisma/schema.prisma
   npx prisma db execute --file prisma/migrations/20261224170000_add_property_image_embedding/migration.sql --schema prisma/schema.prisma
   ```
   *(Both files use `IF NOT EXISTS` — safe to run even after `prisma db push`, zero existing data touched.)*

3. **Verify PM2 status & env vars (never overwrite secrets):**
   ```bash
   pm2 status
   ```
   Confirm `.env` has:
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`
   - `ADMIN_AGENT_BOT`, `ADMIN_AGENT_BOT_MODEL`

4. **Confirm Cloudflare R2 CORS Policy:**
   Go to **Cloudflare Dashboard → R2 → `apex-media` → Settings → CORS Policy** and verify `http://191.96.25.68:3005` is included:
   ```json
   [
     {
       "AllowedOrigins": [
         "http://localhost:3000",
         "http://191.96.25.68:3005",
         "https://apexpacificholdings.com",
         "https://www.apexpacificholdings.com"
       ],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["Content-Type"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

5. **Test scripts safely:**
   ```bash
   npx tsx scripts/cleanup-ai-attachments.ts --dry-run
   npx tsx scripts/index-property-images.ts --batch-size=5 --concurrency=2
   ```

6. **Smoke-test Staging in browser (`http://191.96.25.68:3005/agent/dashboard` → Ask Apex AI):**
   - [ ] Normal text question (*"How many active projects are in Apex?"*)
   - [ ] Paste a screenshot (`Ctrl + V`) → chip shows `Uploading %` → `Verifying…` → `Ready ✓`
   - [ ] Ask about the screenshot → grounded reply + KB sources
   - [ ] Ask a follow-up question without re-uploading → remembers screenshot
   - [ ] Upload a PDF / TXT / MD via paperclip (📎)
   - [ ] Click the attachment chip inside the chat bubble → opens 2-min private signed R2 URL
   - [ ] Check **Admin → Apex AI → Chat History** shows the same attachment chip

---

## 4. Production (Only After Staging Passes!)

1. **Cloudflare R2 Settings:**
   - Ensure live `https://` domains are in **CORS Policy → `AllowedOrigins`** (no trailing slash).
   - Add an **Object Lifecycle Rule**: auto-delete **`ai-staging/`** prefix after **1 day**.
   - **CRITICAL:** Never add a delete lifecycle rule on **`ai-kb/`** (permanent Knowledge Base files).
   - *(Recommended later)* Configure `R2_AI_PRIVATE_BUCKET` to a dedicated private bucket with no public `r2.dev` domain.

2. **Apply additive SQL migrations on Production** *(zero downtime, zero existing data touched)*:
   ```bash
   cd /path/to/prod/Apex
   npx prisma db execute --file prisma/migrations/20261223144500_add_ai_chat_attachments/migration.sql --schema prisma/schema.prisma
   npx prisma db execute --file prisma/migrations/20261224170000_add_property_image_embedding/migration.sql --schema prisma/schema.prisma
   ```

3. **Deploy code & reload PM2** (keep existing Nginx config & port untouched).

4. **Smoke-test Production** using the same checklist from Staging.

5. **Schedule daily cron jobs (`crontab -e`):**
   ```cron
   # Daily 3:00 AM — delete expired temp chat uploads (never touches ai-kb/)
   0 3 * * * cd /path/to/prod/Apex && npx tsx scripts/cleanup-ai-attachments.ts >> /var/log/apex-ai-cleanup.log 2>&1

   # Optional off-peak backfill — index new property photos safely
   30 3 * * * cd /path/to/prod/Apex && npx tsx scripts/index-property-images.ts --batch-size=10 --concurrency=2 >> /var/log/apex-ai-indexer.log 2>&1
   ```

6. **Rollback Policy:**
   - Keep additive tables (`AiChatAttachment`, `PropertyImageEmbedding`) and columns (`KnowledgeDocument.r2Key`, `KnowledgeDocument.ingestionMode`) intact in production.
   - Never auto-drop populated tables during a routine rollback.

---

## 5. SSH & Security Reminders
- You can SSH from any laptop using `ssh root@191.96.25.68`.
- Never share the root password or paste it in chats/repos.
- Prefer SSH keys over password login for long-term security.
- Always run `exit` cleanly when finished.
- Use `pm2 logs apex-staging` to inspect live staging logs if anything looks unexpected.

---

## 6. Quick Automated Test Commands (Local)

```powershell
cd e:\ApexaHoldings\Apex
npx tsx tests/ai/01-attachments-pipeline.test.ts
npx tsx tests/ai/02-vision-adapter.test.ts
npx tsx tests/ai/03-document-processor.test.ts
npx tsx tests/ai/04-multimodal-rag.test.ts
npx tsx tests/ai/06-image-similarity.test.ts
npx tsx tests/ai/07-property-indexer.test.ts
```
*(Last verified: **32 / 32 passed** + `tsc --noEmit` exit code **0**.)*
