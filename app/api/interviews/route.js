import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';

// Utility to get user ID from cookie
function getUserId() {
  const cookieStore = cookies();
  const sessionCookie = cookieStore.get('interview_admin_session');
  return sessionCookie?.value;
}

export async function GET(request) {
  try {
    const userId = getUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const interviews = await prisma.interview.findMany({
      where: { interviewerId: userId },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ interviews });
  } catch (error) {
    console.error('Fetch Interviews Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const userId = getUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { candidate, role, time } = await request.json();

    if (!candidate || !role || !time) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Generate unique 8 char alphanumeric room ID
    const roomId = Math.random().toString(36).substring(2, 10);

    const interview = await prisma.interview.create({
      data: {
        roomId,
        candidate,
        role,
        time,
        interviewerId: userId
      }
    });

    return NextResponse.json({ success: true, interview });
  } catch (error) {
    console.error('Create Interview Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
