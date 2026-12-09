import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// Diagnostic endpoint: open /api/health to check the database connection.
export async function GET() {
  const url = process.env.DATABASE_URL || '';
  const info = {
    databaseUrlSet: Boolean(url),
    databaseUrlProtocol: url ? url.split(':')[0] : null, // should be "postgresql" / "postgres"
    livekitConfigured: Boolean(
      process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET && process.env.NEXT_PUBLIC_LIVEKIT_URL
    ),
  };

  try {
    const [users, interviews] = await Promise.all([prisma.user.count(), prisma.interview.count()]);
    return Response.json({ status: 'ok', ...info, users, interviews });
  } catch (error) {
    return Response.json(
      {
        status: 'error',
        ...info,
        errorCode: error.code || error.errorCode || error.name,
        error: String(error.message || error).split('\n').filter(Boolean).slice(-3).join(' '),
      },
      { status: 500 }
    );
  }
}
