import express from 'express';
import prisma from '../utils/prisma.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// List check-ins
router.get('/', authenticate, async (req, res) => {
  try {
    const { memberId, date, page = 1, limit = 50 } = req.query;
    
    const where = {};
    
    if (memberId) {
      where.memberId = memberId;
    }
    
    if (date) {
      const targetDate = new Date(date);
      const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
      const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));
      
      where.checkinDatetime = {
        gte: startOfDay,
        lte: endOfDay
      };
    }
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [checkins, total] = await Promise.all([
      prisma.checkin.findMany({
        where,
        include: {
          member: {
            select: {
              name: true,
              photo: true,
              status: true
            }
          }
        },
        orderBy: { checkinDatetime: 'desc' },
        skip,
        take: parseInt(limit)
      }),
      prisma.checkin.count({ where })
    ]);
    
    res.json({
      checkins,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Error fetching check-ins:', error);
    res.status(500).json({ error: 'Failed to fetch check-ins' });
  }
});

// Register check-in
// DEPRECATED — secure QR check-ins are handled by the Next.js API
// (frontend/src/app/api/checkins) which validates QR credentials, roles,
// idempotency and deduplication server-side. This legacy endpoint accepted a
// raw member id and is neutralized to prevent insecure usage.
router.post('/', authenticate, (req, res) => {
  res.status(410).json({
    error: 'Gone',
    message: 'Check-ins are processed via /api/checkins on the frontend API.'
  });
});

// Get member frequency report
router.get('/frequency/:memberId', authenticate, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const where = {
      memberId: req.params.memberId
    };
    
    if (startDate || endDate) {
      where.checkinDatetime = {};
      if (startDate) where.checkinDatetime.gte = new Date(startDate);
      if (endDate) where.checkinDatetime.lte = new Date(endDate);
    }
    
    const checkins = await prisma.checkin.findMany({
      where,
      orderBy: { checkinDatetime: 'desc' }
    });
    
    // Group by date
    const byDate = {};
    checkins.forEach(c => {
      const date = c.checkinDatetime.toISOString().split('T')[0];
      byDate[date] = (byDate[date] || 0) + 1;
    });
    
    res.json({
      total: checkins.length,
      byDate,
      checkins
    });
  } catch (error) {
    console.error('Error fetching frequency:', error);
    res.status(500).json({ error: 'Failed to fetch frequency report' });
  }
});

export default router;
