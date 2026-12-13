import { NextResponse } from 'next/server';
import { getAuthenticatedUser, getMemberIdForEmail } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ 
        error: 'Not authenticated',
        authenticated: false
      }, { status: 401 });
    }

    const memberId = user.role === 'MEMBER' ? await getMemberIdForEmail(user.email) : null;

    return NextResponse.json({ user: { ...user, memberId }, authenticated: true });
  } catch (error) {
    console.error('CRITICAL Error in auth/me:', error);
    return NextResponse.json({ 
      error: 'Internal server error', 
      details: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
