/**
 * One-time migration: copies all Users and Interviews from the old
 * SQLite file (prisma/dev.db) into the PostgreSQL database in DATABASE_URL.
 *
 * Usage:  npm run db:migrate-sqlite
 * Requires Node 22.5+ (uses the built-in node:sqlite module).
 * Safe to re-run: existing rows (same id) are skipped.
 */
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { PrismaClient } = require('@prisma/client');

const SQLITE_PATH = process.argv[2] || path.join(__dirname, '..', 'prisma', 'dev.db');
const prisma = new PrismaClient();

const toDate = (v) => (v == null ? new Date() : new Date(typeof v === 'number' ? v : Number(v) || v));

async function main() {
  console.log(`Reading SQLite database: ${SQLITE_PATH}`);
  const sqlite = new DatabaseSync(SQLITE_PATH, { readOnly: true });

  const users = sqlite.prepare('SELECT * FROM User').all().map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    password: u.password,
    createdAt: toDate(u.createdAt),
    updatedAt: toDate(u.updatedAt),
  }));

  const interviews = sqlite.prepare('SELECT * FROM Interview').all().map((i) => ({
    id: i.id,
    roomId: i.roomId,
    candidate: i.candidate,
    role: i.role,
    time: i.time,
    status: i.status,
    notes: i.notes,
    violations: Number(i.violations) || 0,
    interviewerId: i.interviewerId,
    createdAt: toDate(i.createdAt),
    updatedAt: toDate(i.updatedAt),
  }));
  sqlite.close();

  const u = await prisma.user.createMany({ data: users, skipDuplicates: true });
  console.log(`Users:      ${u.count} inserted (${users.length} found in SQLite)`);

  let inserted = 0;
  for (let k = 0; k < interviews.length; k += 500) {
    const r = await prisma.interview.createMany({ data: interviews.slice(k, k + 500), skipDuplicates: true });
    inserted += r.count;
  }
  console.log(`Interviews: ${inserted} inserted (${interviews.length} found in SQLite)`);

  // Old settings lived in data/settings.json
  const fs = require('fs');
  const settingsFile = path.join(__dirname, '..', 'data', 'settings.json');
  if (fs.existsSync(settingsFile)) {
    const data = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    await prisma.setting.upsert({ where: { id: 'global' }, update: {}, create: { id: 'global', data } });
    console.log('Settings:   copied from data/settings.json');
  }
  console.log('Migration complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
