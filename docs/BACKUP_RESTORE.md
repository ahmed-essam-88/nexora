# Backup and restore

**SQLite:** stop the app (or use `sqlite3 data/nexora.db ".backup backup.db"`), copy `data/nexora.db` and the `data/uploads` folder.
Restore: put them back and start the app.

**PostgreSQL:**
```bash
pg_dump -Fc "$DATABASE_URL" > nexora.dump
pg_restore --clean --if-exists -d "$DATABASE_URL" nexora.dump
```
Also back up the uploads directory (`STORAGE_DIR`) and your `.env`. Schedule with cron, for example daily at 03:00.
