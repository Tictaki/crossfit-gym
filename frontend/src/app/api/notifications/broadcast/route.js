export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { notify, MEMBER_NOTIFICATION_TYPES } from '@/lib/notifier';

export async function POST(request) {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }
  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Apenas o administrador pode enviar promoções.' }, { status: 403 });
  }

  try {
    const { type, message } = await request.json();
    if (!['PROMOTION', 'ADVERTISEMENT'].includes(type)) {
      return NextResponse.json({ error: 'Tipo inválido. Use PROMOTION ou ADVERTISEMENT.' }, { status: 400 });
    }
    const text = String(message || '').trim();
    if (!text) return NextResponse.json({ error: 'A mensagem é obrigatória.' }, { status: 400 });
    if (text.length > 280) return NextResponse.json({ error: 'A mensagem deve ter no máximo 280 caracteres.' }, { status: 400 });

    await notify({
      action: 'CREATE',
      type,
      message: text,
      actorId: user.id,
      entity: 'PROMOTION',
      entityId: null,
      audience: 'MEMBER',
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error broadcasting notification:', error);
    return NextResponse.json({ error: 'Falha ao enviar notificação.' }, { status: 500 });
  }
}
