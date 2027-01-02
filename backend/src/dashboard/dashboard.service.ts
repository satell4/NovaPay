import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  private readonly withdrawFee = 3500;

  constructor(private readonly prisma: PrismaService) {}

  async getStats(userId: string) {
    const now = new Date();

    const dateParts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);

    const dateValues = Object.fromEntries(
      dateParts.map((part) => [part.type, part.value]),
    );

    const year = Number(dateValues.year);
    const month = Number(dateValues.month);
    const day = Number(dateValues.day);

    const startOfToday = new Date(
      Date.UTC(year, month - 1, day, -7),
    );

    const startOfTomorrow = new Date(
      startOfToday.getTime() + 24 * 60 * 60 * 1000,
    );

    const startOfMonth = new Date(
      Date.UTC(year, month - 1, 1, -7),
    );

    const startOfNextMonth = new Date(
      Date.UTC(year, month, 1, -7),
    );

    const startOfYear = new Date(
      Date.UTC(year, 0, 1, -7),
    );

    const startOfNextYear = new Date(
      Date.UTC(year + 1, 0, 1, -7),
    );

    const [
      walletSummary,
      todaySummary,
      monthSummary,
      yearSummary,
      pendingSummary,
      qrisSummary,
      successCount,
      failedCount,
      totalTransactions,
    ] = await Promise.all([
      this.prisma.wallet.aggregate({
        where: {
          userId,
        },
        _sum: {
          balance: true,
        },
      }),

      this.prisma.transaction.aggregate({
        where: {
          userId,
          status: 'SUCCESS',
          createdAt: {
            gte: startOfToday,
            lt: startOfTomorrow,
          },
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.transaction.aggregate({
        where: {
          userId,
          status: 'SUCCESS',
          createdAt: {
            gte: startOfMonth,
            lt: startOfNextMonth,
          },
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.transaction.aggregate({
        where: {
          userId,
          status: 'SUCCESS',
          createdAt: {
            gte: startOfYear,
            lt: startOfNextYear,
          },
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.transaction.aggregate({
        where: {
          userId,
          status: 'PENDING',
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.transaction.aggregate({
        where: {
          userId,
          status: 'SUCCESS',
          paymentMethod: 'QRIS',
          createdAt: {
            gte: startOfMonth,
            lt: startOfNextMonth,
          },
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.transaction.count({
        where: {
          userId,
          status: 'SUCCESS',
        },
      }),

      this.prisma.transaction.count({
        where: {
          userId,
          status: 'FAILED',
        },
      }),

      this.prisma.transaction.count({
        where: {
          userId,
        },
      }),
    ]);

    const totalProcessed = successCount + failedCount;

    const successRate =
      totalProcessed === 0
        ? 0
        : Number(
            ((successCount / totalProcessed) * 100).toFixed(1),
          );

    const todayLabel = new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    }).format(now);

    const monthLabel = new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    }).format(now);

    return {
      balance: Number(walletSummary._sum.balance ?? 0),
      withdrawFee: this.withdrawFee,
      transactionsToday: Number(todaySummary._sum.amount ?? 0),
      transactionsMonth: Number(monthSummary._sum.amount ?? 0),
      transactionsYear: Number(yearSummary._sum.amount ?? 0),
      pendingAmount: Number(pendingSummary._sum.amount ?? 0),
      qrisVolume: Number(qrisSummary._sum.amount ?? 0),
      successRate,
      dataReady: totalTransactions > 0,
      period: {
        today: todayLabel,
        month: monthLabel,
        year,
      },
    };
  }
}