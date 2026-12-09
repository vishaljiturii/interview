import { prisma } from '@/lib/prisma';

// Always read fresh settings from the database (never cache at build time).
export const dynamic = 'force-dynamic';

const SETTINGS_ID = 'global';
const DEFAULT_SETTINGS = { antiCheat: true, record: false, notifications: true };

export async function GET() {
  try {
    const row = await prisma.setting.findUnique({ where: { id: SETTINGS_ID } });
    if (row) return Response.json(row.data);
  } catch (e) {
    console.error('Settings GET Error:', e);
  }
  return Response.json(DEFAULT_SETTINGS);
}

export async function POST(req) {
  try {
    const body = await req.json();
    await prisma.setting.upsert({
      where: { id: SETTINGS_ID },
      update: { data: body },
      create: { id: SETTINGS_ID, data: body },
    });
    return Response.json({ success: true });
  } catch (error) {
    console.error('Settings POST Error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}
