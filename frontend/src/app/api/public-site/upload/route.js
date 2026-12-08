export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { uploadFile } from '@/lib/storage';

const MAX_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

export async function POST(request) {
  let user;
  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Apenas administradores podem enviar imagens' }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || typeof file === 'string' || file.size === 0) {
      return NextResponse.json({ error: 'Nenhuma imagem selecionada' }, { status: 400 });
    }

    if (file.type && !ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'Formato inválido. Utilize JPG, PNG, WebP ou AVIF.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'Imagem demasiado grande (máximo 10MB).' },
        { status: 400 }
      );
    }

    const url = await uploadFile(file, 'settings', file.name || 'public-site.jpg');
    return NextResponse.json({ url });
  } catch (error) {
    console.error('Public site upload failed:', error);
    return NextResponse.json(
      { error: error.message || 'Falha no upload da imagem' },
      { status: 500 }
    );
  }
}

