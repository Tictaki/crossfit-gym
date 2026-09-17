export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import PDFDocument from 'pdfkit/js/pdfkit.standalone.js';
import path from 'path';
import fs from 'fs';

export async function GET(request) {
  try { 
    await requireAuth(); 
  } catch { 
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); 
  }

  try {
    const { searchParams } = request.nextUrl;
    const formatType = searchParams.get('format') || 'pdf';
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');

    const paymentWhere = {};
    if (startDate || endDate) {
      paymentWhere.paymentDate = {};
      if (startDate) paymentWhere.paymentDate.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        paymentWhere.paymentDate.lte = end;
      }
    }

    // 1. Revenue by plan
    const revenueByPlan = await prisma.payment.groupBy({ 
      by: ['planId'], 
      where: paymentWhere,
      _sum: { amount: true }, 
      _count: true 
    });

    const plansData = await Promise.all(revenueByPlan.map(async (item) => {
      const plan = await prisma.plan.findUnique({ where: { id: item.planId } });
      return { 
        Plano: plan?.name || 'Desconhecido', 
        'Receita (MZN)': parseFloat(item._sum.amount || 0), 
        'Qtd. Pagamentos': item._count 
      };
    }));

    // 2. Defaulters
    const today = new Date();
    const defaultersData = await prisma.member.findMany({ 
      where: { status: 'INACTIVE', expirationDate: { lt: today } }, 
      include: { plan: true }, 
      orderBy: { expirationDate: 'asc' } 
    });

    const defaultersMapped = defaultersData.map(m => ({ 
      Nome: m.name, 
      Telefone: m.phone || 'N/A', 
      Plano: m.plan?.name || 'N/A', 
      'Expirou em': m.expirationDate ? new Date(m.expirationDate).toLocaleDateString('pt-PT') : 'N/A' 
    }));

    // 3. Stats
    const [activeMembers, inactiveMembers, totalProducts] = await Promise.all([
      prisma.member.count({ where: { status: 'ACTIVE' } }),
      prisma.member.count({ where: { status: 'INACTIVE' } }),
      prisma.product.count({ where: { status: true } })
    ]);

    // Format period text
    let periodText = 'Todo o Histórico';
    if (startDate && endDate) {
      periodText = `${new Date(startDate).toLocaleDateString('pt-PT')} a ${new Date(endDate).toLocaleDateString('pt-PT')}`;
    } else if (startDate) {
      periodText = `Desde ${new Date(startDate).toLocaleDateString('pt-PT')}`;
    } else if (endDate) {
      periodText = `Até ${new Date(endDate).toLocaleDateString('pt-PT')}`;
    }

    // Handle Excel format
    if (formatType === 'xlsx' || formatType === 'xls') {
      const xlsx = require('xlsx');
      
      const wsPlans = xlsx.utils.json_to_sheet(plansData);
      const wsDefaulters = xlsx.utils.json_to_sheet(defaultersMapped);
      const wsStats = xlsx.utils.json_to_sheet([
        { 'Período': periodText, 'Membros Ativos': activeMembers, 'Membros Inativos': inactiveMembers, 'Produtos Ativos': totalProducts }
      ]);

      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, wsPlans, 'Receita por Plano');
      xlsx.utils.book_append_sheet(workbook, wsDefaulters, 'Membros em Atraso');
      xlsx.utils.book_append_sheet(workbook, wsStats, 'Resumo Geral');

      const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': 'attachment; filename=relatorio-ginasio.xlsx'
        }
      });
    }

    // Handle PDF format (default or format=pdf)
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks = [];

    doc.on('data', chunk => chunks.push(chunk));

    const primaryColor = '#FF6B00';
    const textColor = '#1F2937';
    const grayColor = '#6B7280';

    // Logo (if exists)
    let logoPath = path.join(process.cwd(), 'public', 'logo.png');
    if (!fs.existsSync(logoPath)) {
      logoPath = path.join(process.cwd(), 'src', 'assets', 'logo.png');
    }

    let textX = 50;
    if (fs.existsSync(logoPath)) {
      try {
        doc.image(logoPath, 50, 40, { width: 42 });
        textX = 105;
      } catch (err) {
        console.error('Error rendering logo in PDF:', err);
      }
    }

    // Title / Header with Mozambique timezone (UTC+2)
    const reportDateStr = new Date().toLocaleString('pt-PT', {
      timeZone: 'Africa/Maputo',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    doc.fillColor(textColor).fontSize(19).font('Helvetica-Bold').text('CROSSTRAINING GYM', textX, 38);
    doc.fillColor(grayColor).fontSize(9).font('Helvetica').text(
      `Relatório Gerado: ${reportDateStr} (Moçambique)`, 
      textX, 
      60
    );
    doc.fillColor(primaryColor).fontSize(9).font('Helvetica-Bold').text(
      `Período de Análise: ${periodText}`, 
      textX, 
      73
    );

    // Header Divider Line
    doc.moveTo(50, 92).lineTo(545, 92).strokeColor('#E5E7EB').lineWidth(1.5).stroke();

    // 1. Resumo Geral (Executive Summary Cards) - Spacious Gap (+38pt)
    doc.fillColor(primaryColor).fontSize(14).font('Helvetica-Bold').text('Resumo Geral do Ginásio', 50, 130);

    // Card 1: Active
    doc.roundedRect(50, 152, 155, 56, 8).fillAndStroke('#F0FDF4', '#DCFCE7');
    doc.fillColor('#166534').fontSize(9).font('Helvetica-Bold').text('MEMBROS ATIVOS', 62, 162);
    doc.fillColor('#15803D').fontSize(18).font('Helvetica-Bold').text(String(activeMembers), 62, 178);

    // Card 2: Inactive / Overdue
    doc.roundedRect(220, 152, 155, 56, 8).fillAndStroke('#FEF2F2', '#FEE2E2');
    doc.fillColor('#991B1B').fontSize(9).font('Helvetica-Bold').text('MEMBROS EM ATRASO', 232, 162);
    doc.fillColor('#DC2626').fontSize(18).font('Helvetica-Bold').text(String(inactiveMembers), 232, 178);

    // Card 3: Products
    doc.roundedRect(390, 152, 155, 56, 8).fillAndStroke('#EFF6FF', '#DBEAFE');
    doc.fillColor('#1E40AF').fontSize(9).font('Helvetica-Bold').text('PRODUTOS REGISTADOS', 402, 162);
    doc.fillColor('#2563EB').fontSize(18).font('Helvetica-Bold').text(String(totalProducts), 402, 178);

    // Proportion Bar Chart (Active vs Inactive)
    const totalMembers = activeMembers + inactiveMembers;
    if (totalMembers > 0) {
      const activePct = Math.round((activeMembers / totalMembers) * 100);
      const inactivePct = 100 - activePct;
      const barWidth = 495;
      const activeWidth = Math.round((barWidth * activePct) / 100);

      doc.fillColor(grayColor).fontSize(9).font('Helvetica-Bold').text(`Proporção de Membros (${activePct}% Ativos / ${inactivePct}% Em Atraso)`, 50, 230);
      
      // Draw background bar
      doc.roundedRect(50, 246, barWidth, 14, 4).fill('#E5E7EB');
      if (activeWidth > 0) {
        doc.roundedRect(50, 246, activeWidth, 14, 4).fill('#10B981');
      }
      if (activeWidth < barWidth) {
        doc.rect(50 + activeWidth, 246, barWidth - activeWidth, 14).fill('#EF4444');
      }
    }

    // 2. Visual Revenue Chart by Plan - Spacious Gap (+45pt)
    let y = 295;
    doc.fillColor(primaryColor).fontSize(14).font('Helvetica-Bold').text('Gráfico de Receita por Plano', 50, y);
    y += 28;

    let totalRev = 0;
    const maxRev = Math.max(...plansData.map(p => p['Receita (MZN)']), 1);
    const barColors = ['#FF6B00', '#3B82F6', '#10B981', '#8B5CF6', '#F59E0B', '#EC4899'];

    plansData.forEach((p, idx) => {
      const planName = p.Plano;
      const rev = p['Receita (MZN)'];
      const count = p['Qtd. Pagamentos'];
      totalRev += rev;

      const barFillWidth = Math.max(10, Math.round((rev / maxRev) * 200));
      const color = barColors[idx % barColors.length];

      doc.fillColor(textColor).fontSize(10).font('Helvetica-Bold').text(planName, 50, y);
      doc.fillColor(grayColor).fontSize(9).font('Helvetica').text(`${count} pag.`, 180, y);

      // Draw Progress Bar Chart
      doc.roundedRect(230, y, 200, 12, 3).fill('#F3F4F6');
      doc.roundedRect(230, y, barFillWidth, 12, 3).fill(color);

      doc.fillColor(textColor).fontSize(9).font('Helvetica-Bold').text(`${rev.toLocaleString('pt-PT')} MZN`, 445, y, { align: 'right', width: 100 });

      y += 24;
    });

    doc.moveTo(50, y + 4).lineTo(545, y + 4).strokeColor('#E5E7EB').lineWidth(1).stroke();
    y += 14;
    doc.fillColor(textColor).fontSize(11).font('Helvetica-Bold').text('Total de Receita Gerada', 50, y);
    doc.fillColor(primaryColor).fontSize(12).font('Helvetica-Bold').text(`${totalRev.toLocaleString('pt-PT')} MZN`, 445, y, { align: 'right', width: 100 });

    // 3. Membros em Atraso Table - Spacious Gap (+45pt)
    y += 45;
    if (y > 640) { doc.addPage(); y = 50; }

    doc.fillColor(primaryColor).fontSize(14).font('Helvetica-Bold').text('Membros em Atraso (Cobrança Pendente)', 50, y);
    y += 26;

    // Table Header
    doc.roundedRect(50, y, 495, 22, 4).fill('#1F2937');
    doc.fillColor('#FFFFFF').fontSize(9).font('Helvetica-Bold')
       .text('Nome', 60, y + 6)
       .text('Telefone', 240, y + 6)
       .text('Plano', 350, y + 6)
       .text('Vencimento', 450, y + 6);

    y += 26;
    doc.font('Helvetica');

    if (defaultersMapped.length === 0) {
      doc.fillColor(textColor).fontSize(10).text('Nenhum membro em atraso.', 60, y + 5);
    } else {
      defaultersMapped.slice(0, 20).forEach((m, i) => {
        if (y > 740) { 
          doc.addPage(); 
          y = 50; 
          doc.roundedRect(50, y, 495, 20, 4).fill('#1F2937');
          doc.fillColor('#FFFFFF').fontSize(9).font('Helvetica-Bold')
             .text('Nome', 60, y + 5)
             .text('Telefone', 240, y + 5)
             .text('Plano', 350, y + 5)
             .text('Vencimento', 450, y + 5);
          y += 24;
        }

        if (i % 2 === 0) {
          doc.roundedRect(50, y - 2, 495, 18, 2).fill('#F9FAFB');
        }

        doc.fillColor(textColor).fontSize(9)
           .text((m.Nome || '').substring(0, 24), 60, y)
           .text(m.Telefone || 'N/A', 240, y)
           .text((m.Plano || 'N/A').substring(0, 16), 350, y);

        doc.fillColor('#DC2626').fontSize(9).font('Helvetica-Bold')
           .text(m['Expirou em'] || 'N/A', 450, y);

        y += 20;
      });
    }

    // Footer credits (on page bottom)
    const footerY = 780;
    doc.moveTo(50, footerY - 10).lineTo(545, footerY - 10).strokeColor('#E5E7EB').lineWidth(0.5).stroke();

    doc.fontSize(8).font('Helvetica')
       .fillColor('#1F2937')
       .text('Sistema desenvolvido pela IDesign', 50, footerY, { continued: true })
       .fillColor('#CC0000')
       .font('Helvetica-Bold')
       .text('moz', { continued: false });

    const pdfBufferPromise = new Promise((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    doc.end();

    const pdfBuffer = await pdfBufferPromise;

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename=relatorio-ginasio.pdf'
      }
    });

  } catch (error) {
    console.error('Error in export API:', error);
    return NextResponse.json({ error: 'Failed to generate exported report', message: error.message }, { status: 500 });
  }
}
