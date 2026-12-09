import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';

function getUserId() {
  const cookieStore = cookies();
  const sessionCookie = cookieStore.get('interview_admin_session');
  return sessionCookie?.value;
}

export async function PUT(request, { params }) {
  try {
    const userId = getUserId();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const id = params.id;
    const body = await request.json();

    const existing = await prisma.interview.findUnique({ where: { id } });
    if (!existing || existing.interviewerId !== userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const interview = await prisma.interview.update({
      where: { id },
      data: body
    });

    return NextResponse.json({ success: true, interview });
  } catch (error) {
    console.error('Update Interview Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const userId = getUserId();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const id = params.id;

    const existing = await prisma.interview.findUnique({ where: { id } });
    if (!existing || existing.interviewerId !== userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    await prisma.interview.delete({
      where: { id }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete Interview Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
