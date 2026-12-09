import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';

// Always read fresh settings from the database (never cache at build time).
export const dynamic = 'force-dynamic';

const SETTINGS_ID = 'global';
const DEFAULT_SETTINGS = { antiCheat: true, record: false, notifications: true };

// Keep only platform preferences here; personal profile (name/email) lives on the User table.
function pickPreferences(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    antiCheat: typeof src.antiCheat === 'boolean' ? src.antiCheat : DEFAULT_SETTINGS.antiCheat,
    record: typeof src.record === 'boolean' ? src.record : DEFAULT_SETTINGS.record,
    notifications: typeof src.notifications === 'boolean' ? src.notifications : DEFAULT_SETTINGS.notifications,
  };
}

export async function GET() {
  try {
    const row = await prisma.setting.findUnique({ where: { id: SETTINGS_ID } });
    if (row) return Response.json(pickPreferences(row.data));
  } catch (e) {
    console.error('Settings GET Error:', e);
  }
  return Response.json(DEFAULT_SETTINGS);
}

export async function POST(req) {
  try {
    const userId = cookies().get('interview_admin_session')?.value;
    if (!userId) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const prefs = pickPreferences(body);
    await prisma.setting.upsert({
      where: { id: SETTINGS_ID },
      update: { data: prefs },
      create: { id: SETTINGS_ID, data: prefs },
    });
    return Response.json({ success: true, settings: prefs });
  } catch (error) {
    console.error('Settings POST Error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}
