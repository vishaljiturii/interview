import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

const SESSION_COOKIE = 'interview_admin_session';

function getUserId() {
  return cookies().get(SESSION_COOKIE)?.value;
}

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

// GET /api/auth/me -> the currently logged-in interviewer
export async function GET() {
  try {
    const userId = getUserId();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    return NextResponse.json({ user: publicUser(user) });
  } catch (error) {
    console.error('Me GET Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// PATCH /api/auth/me -> update the logged-in interviewer's name / email
export async function PATCH(request) {
  try {
    const userId = getUserId();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { name, email } = await request.json();
    const data = {};
    if (typeof name === 'string' && name.trim()) data.name = name.trim();
    if (typeof email === 'string' && email.trim()) data.email = email.trim().toLowerCase();

    if (!data.name && !data.email) {
      return NextResponse.json({ error: 'Name or email is required' }, { status: 400 });
    }

    if (data.email) {
      const taken = await prisma.user.findFirst({
        where: {
          email: { equals: data.email, mode: 'insensitive' },
          NOT: { id: userId },
        },
      });
      if (taken) {
        return NextResponse.json({ error: 'This email is already used by another account' }, { status: 409 });
      }
    }

    const user = await prisma.user.update({ where: { id: userId }, data });
    return NextResponse.json({ user: publicUser(user) });
  } catch (error) {
    console.error('Me PATCH Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// DELETE /api/auth/me -> log out (clear the session cookie)
export async function DELETE() {
  cookies().set({
    name: SESSION_COOKIE,
    value: '',
    httpOnly: true,
    path: '/',
    maxAge: 0,
  });
  return NextResponse.json({ success: true });
}
