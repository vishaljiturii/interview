import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';

function getUserId() {
  const cookieStore = cookies();
  const sessionCookie = cookieStore.get('interview_admin_session');
  return sessionCookie?.value;
}

export async function GET(request, { params }) {
  try {
    const roomId = params.roomId;
    
    const interview = await prisma.interview.findUnique({
      where: { roomId }
    });

    if (!interview) {
      return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
    }
    
    const userId = getUserId();
    if (userId !== interview.interviewerId) {
       // Return sanitized version for candidates (no notes)
       return NextResponse.json({
         success: true,
         interview: {
           roomId: interview.roomId,
           candidate: interview.candidate,
           role: interview.role,
           status: interview.status
         }
       });
    }

    return NextResponse.json({ success: true, interview });
  } catch (error) {
    console.error('Fetch Room Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const userId = getUserId();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const roomId = params.roomId;
    const body = await request.json();

    const dataToUpdate = {};
    if (body.notes !== undefined) dataToUpdate.notes = body.notes;
    if (body.violations !== undefined) dataToUpdate.violations = body.violations;
    if (body.status !== undefined) dataToUpdate.status = body.status;

    const existing = await prisma.interview.findUnique({ where: { roomId } });
    if (!existing || existing.interviewerId !== userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const interview = await prisma.interview.update({
      where: { roomId },
      data: dataToUpdate
    });

    return NextResponse.json({ success: true, interview });
  } catch (error) {
    console.error('Update Room Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const roomId = params.roomId;
    let body = {};
    try {
      body = await request.json();
    } catch(e) {} // If no body is provided, it's a legacy violation increment

    if (body.type === 'JOIN') {
      const interview = await prisma.interview.findUnique({ where: { roomId } });
      if (interview && interview.status === 'Scheduled') {
        await prisma.interview.update({
          where: { roomId },
          data: { status: 'Waiting' }
        });
      }
      return NextResponse.json({ success: true });
    }

    const interview = await prisma.interview.update({
      where: { roomId },
      data: { violations: { increment: 1 } }
    });
    return NextResponse.json({ success: true, violations: interview.violations });
  } catch (error) {
    console.error('Update POST Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
