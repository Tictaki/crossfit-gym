import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import prisma from '@/lib/prisma';

export const STAFF_ROLES = ['ADMIN', 'RECEPTIONIST'];

export function isStaff(user) {
  return !!user && STAFF_ROLES.includes(user.role);
}

/**
 * Authenticate a request using Supabase session cookies.
 * Returns the Prisma User object or null.
 */
export async function getAuthenticatedUser() {
  const supabase = createClient();
  if (!supabase) return null;
  
  const { data: { user: supabaseUser } } = await supabase.auth.getUser();

  if (!supabaseUser) return null;

  const dbUser = await prisma.user.findUnique({
    where: { email: supabaseUser.email },
    select: { id: true, name: true, email: true, role: true, photo: true }
  });

  return dbUser;
}

/**
 * Guard helper — returns user or throws a 401 NextResponse.
 */
export async function requireAuth() {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new Error('UNAUTHORIZED');
  }
  return user;
}

/**
 * Guard helper for staff-only operations (ADMIN / RECEPTIONIST).
 * Throws UNAUTHORIZED when there is no session and FORBIDDEN for MEMBER.
 */
export async function requireStaff() {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new Error('UNAUTHORIZED');
  }
  if (!isStaff(user)) {
    throw new Error('FORBIDDEN');
  }
  return user;
}

/**
 * Response-friendly staff guard.
 * Returns the user, or a NextResponse to return directly:
 *   401 when unauthenticated, 403 when the user is a MEMBER.
 */
export async function guardStaff() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!isStaff(user)) {
    return NextResponse.json({ error: 'Acesso restrito a funcionários' }, { status: 403 });
  }
  return user;
}

/**
 * Returns the Member profile id linked to a user email, if any.
 */
export async function getMemberIdForEmail(email) {
  if (!email) return null;
  const member = await prisma.member.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true },
    orderBy: { createdAt: 'desc' },
  });
  return member?.id ?? null;
}
