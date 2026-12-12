import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function ensureMemberForUser({ id, name, email }) {
  if (!email) return;
  const existing = await prisma.member.findFirst({ where: { email } });
  if (existing) return existing;

  // Member schema requires phone (unique), birthDate and gender. Use safe placeholders
  // for self-signup accounts; staff can complete the profile later.
  const placeholderPhone = `PENDENTE-${String(id).replace(/-/g, '').slice(0, 16)}`;
  try {
    return await prisma.member.create({
      data: {
        name: name || email.split('@')[0],
        email,
        phone: placeholderPhone,
        birthDate: new Date('2000-01-01T00:00:00.000Z'),
        gender: 'MALE',
        status: 'INACTIVE',
        notes: 'Conta criada automaticamente no registo online. Completar perfil na receção.',
      },
    });
  } catch (e) {
    // If a concurrent request created it or phone collided, ignore.
    console.warn('ensureMemberForUser skipped:', e?.message || e);
    return null;
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!name || !email || !password) {
      return NextResponse.json({ error: 'Nome, email e palavra-passe são obrigatórios' }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({ error: 'A palavra-passe deve ter pelo menos 6 caracteres' }, { status: 400 });
    }

    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name },
      },
    });

    if (error) {
      const msg = error.message || 'Erro ao criar conta';
      const lower = msg.toLowerCase();
      const status = lower.includes('already') || lower.includes('registered') ? 409 : 400;
      return NextResponse.json({ error: msg }, { status });
    }

    const user = data?.user;
    if (!user) {
      return NextResponse.json({ error: 'Não foi possível criar a conta' }, { status: 400 });
    }

    // Supabase can return an obfuscated user with empty identities when the email already exists.
    if (Array.isArray(user.identities) && user.identities.length === 0) {
      return NextResponse.json({ error: 'Este email já está registado. Tente iniciar sessão.' }, { status: 409 });
    }

    const isAdminEmail = email.includes('gerente') || email === 'fauzia@crosstraining.com';

    const dbUser = await prisma.user.upsert({
      where: { email: user.email || email },
      update: {
        name,
        ...(isAdminEmail ? { role: 'ADMIN' } : {}),
      },
      create: {
        id: user.id,
        email: user.email || email,
        name,
        password: '',
        role: isAdminEmail ? 'ADMIN' : 'RECEPTIONIST',
      },
      select: { id: true, name: true, email: true, role: true, photo: true },
    });

    // Default: new public users also get a member account/profile.
    await ensureMemberForUser({ id: user.id, name, email: user.email || email });

    return NextResponse.json({
      token: data.session?.access_token || null,
      user: dbUser,
      needsEmailConfirmation: !data.session,
      message: !data.session ? 'Conta criada. Verifique o seu email para confirmar o registo.' : 'Conta criada com sucesso.',
    });
  } catch (error) {
    console.error('Signup error detail:', error);
    return NextResponse.json({
      error: 'Internal server error',
      details: error.message,
    }, { status: 500 });
  }
}
