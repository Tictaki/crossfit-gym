export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { notify } from '@/lib/notifier';

// Record a sale (single item or batch cart checkout)
export async function POST(request) {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }

  try {
    const body = await request.json();

    // Batch checkout: { items: [{ productId, quantity }], paymentMethod }
    if (Array.isArray(body.items)) {
      const { items, paymentMethod } = body;
      if (items.length === 0) {
        return NextResponse.json({ error: 'Carrinho vazio' }, { status: 400 });
      }
      if (!paymentMethod) {
        return NextResponse.json({ error: 'Método de pagamento obrigatório' }, { status: 400 });
      }

      const result = await prisma.$transaction(async (tx) => {
        const sales = [];
        for (const item of items) {
          const qty = parseInt(item.quantity, 10);
          if (!item.productId || !qty || qty < 1) {
            throw new Error('Item de venda inválido');
          }

          const product = await tx.product.findUnique({ where: { id: item.productId } });
          if (!product) throw new Error('Produto não encontrado');
          if (product.stock < qty) {
            throw new Error(`Stock insuficiente para ${product.name}. Disponível: ${product.stock}`);
          }

          const totalAmount = Number(product.price) * qty;
          const sale = await tx.sale.create({
            data: {
              productId: item.productId,
              quantity: qty,
              totalAmount,
              paymentMethod,
              processedBy: user.id,
            },
            include: { product: true, seller: { select: { name: true } } },
          });

          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: qty } },
          });

          sales.push(sale);
        }
        return sales;
      });

      const total = result.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
      const summary = result.map((s) => `${s.quantity}x ${s.product?.name}`).join(', ');
      await notify({
        action: 'CREATE',
        message: `Venda POS: ${summary} (${total} MZN)`,
        actorId: user.id,
        entity: 'PRODUCT',
        entityId: result[0]?.productId || null,
      });

      return NextResponse.json({ sales: result, total }, { status: 201 });
    }

    // Single-item sale (backward compatible)
    const { productId, quantity, totalAmount, paymentMethod } = body;
    const qty = parseInt(quantity, 10);

    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product) throw new Error('Product not found');
      if (product.stock < qty) throw new Error(`Insufficient stock. Available: ${product.stock}`);

      const sale = await tx.sale.create({
        data: { productId, quantity: qty, totalAmount, paymentMethod, processedBy: user.id },
        include: { product: true, seller: { select: { name: true } } }
      });

      await tx.product.update({ where: { id: productId }, data: { stock: { decrement: qty } } });
      return sale;
    });

    await notify({ action: 'CREATE', message: `Venda: ${qty}x ${result.product.name} (${totalAmount} MZN)`, actorId: user.id, entity: 'PRODUCT', entityId: result.productId });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to record sale' }, { status: 400 });
  }
}

// List sales
export async function GET() {
  try { await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }
  try {
    const sales = await prisma.sale.findMany({ include: { product: true, seller: { select: { name: true } } }, orderBy: { saleDate: 'desc' }, take: 100 });
    return NextResponse.json(sales);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch sales' }, { status: 500 });
  }
}
