import QRCode from 'qrcode';
import prisma from '@/lib/prisma';
import { verifyCardShareToken, decryptToken } from '@/lib/qr-security';
import { getCreditState } from '@/lib/credits';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Cartão de Acesso | Crosstraining Gym',
  robots: { index: false, follow: false },
};

function formatDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString('pt-PT');
  } catch {
    return '—';
  }
}

function Shell({ children }) {
  return (
    <main className="min-h-screen w-full bg-gradient-to-br from-dark-950 via-dark-900 to-black text-white flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}

function Message({ title, description }) {
  return (
    <Shell>
      <div className="rounded-[1.25rem] border border-white/10 bg-white/5 backdrop-blur-xl p-8 text-center shadow-2xl">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-primary-500/15 text-primary-400">
          <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
          </svg>
        </div>
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-white/60">{description}</p>
      </div>
    </Shell>
  );
}

export default async function CardPage({ params }) {
  const memberId = verifyCardShareToken(params.token);
  if (!memberId) {
    return (
      <Message
        title="Link inválido ou expirado"
        description="Peça um novo cartão na recepção da Crosstraining Gym."
      />
    );
  }

  let member;
  try {
    member = await prisma.member.findUnique({
      where: { id: memberId },
      select: {
        id: true,
        name: true,
        photo: true,
        expirationDate: true,
        status: true,
        plan: { select: { name: true } },
      },
    });
  } catch {
    return <Message title="Cartão indisponível" description="Tente novamente mais tarde." />;
  }

  if (!member) {
    return (
      <Message
        title="Cartão indisponível"
        description="Este cartão já não está disponível. Contacte a recepção."
      />
    );
  }

  const credential = await prisma.qrCredential.findFirst({
    where: { memberId: member.id, type: 'PERMANENT', active: true },
    orderBy: { createdAt: 'desc' },
  });

  if (!credential || !credential.tokenEnc) {
    return (
      <Message
        title="Sem cartão ativo"
        description="A recepção ainda não emitiu um cartão para este membro."
      />
    );
  }

  let qrCode = null;
  try {
    qrCode = await QRCode.toDataURL(decryptToken(credential.tokenEnc), {
      margin: 1,
      width: 480,
    });
  } catch {
    return <Message title="Cartão indisponível" description="Não foi possível gerar o QR code." />;
  }

  let credits = { balance: 0, validUntil: null };
  try {
    credits = await getCreditState(prisma, member.id);
  } catch {
    // Credits are informative only; never block the card because of them.
  }

  const isExpired = member.expirationDate && new Date(member.expirationDate).getTime() < Date.now();
  const isInactive = member.status !== 'ACTIVE' || isExpired;
  const photo = typeof member.photo === 'string' && /^https?:\/\//i.test(member.photo) ? member.photo : null;

  return (
    <Shell>
      <div className="space-y-5">
        <div className="text-center">
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-primary-400">
            Crosstraining Gym
          </p>
          <h1 className="mt-1 text-lg font-bold">Cartão de Acesso</h1>
        </div>

        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-dark-800 via-dark-900 to-black p-6 shadow-2xl ring-1 ring-white/10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(245,7,7,0.25),transparent)]" />
          <div className="relative z-10 space-y-5">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/30 bg-gradient-to-br from-primary-400 to-primary-600 text-2xl font-bold">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt={member.name} className="h-full w-full object-cover" />
                ) : (
                  <span>{member.name?.charAt(0)}</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-lg font-black leading-tight">{member.name}</p>
                <p className="text-xs text-white/60">{member.plan?.name || 'Sem plano'}</p>
                {isInactive && (
                  <span className="mt-1 inline-block rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
                    {isExpired ? 'Subscrição expirada' : 'Inativo'}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-end justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/60">Créditos</p>
                <p className="text-3xl font-black leading-none">{credits.balance ?? 0}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/60">Válidos até</p>
                <p className="text-xs font-bold text-primary-400">{formatDate(credits.validUntil)}</p>
              </div>
            </div>

            <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-white/60">
              <span>Validade do plano</span>
              <span className="text-primary-400">{formatDate(member.expirationDate)}</span>
            </div>
          </div>
        </div>

        <div className="rounded-[2rem] bg-white p-6 text-center shadow-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrCode} alt="Cartão QR" className="mx-auto h-64 w-64" />
          <p className="mt-3 text-xs font-medium text-dark-500">
            Apresente este código no scanner da recepção.
          </p>
        </div>

        <p className="text-center text-[11px] text-white/40">
          Link pessoal e temporário. Não partilhe com outras pessoas.
        </p>
      </div>
    </Shell>
  );
}
