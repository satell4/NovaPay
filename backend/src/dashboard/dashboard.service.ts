import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LlmService } from '../llm/llm.service';

interface InsightTransaction {
  amount: number;
  status: string;
  createdAt: Date;
}

interface PeriodMetrics {
  totalTransactions: number;
  successfulTransactions: number;
  failedTransactions: number;
  pendingTransactions: number;
  successfulVolume: number;
  failedVolume: number;
  pendingVolume: number;
  averageTransaction: number;
  successRate: number;
}

interface InsightContent {
  insight: string;
  recommendations: string[];
}

@Injectable()
export class DashboardService {
  private readonly withdrawFee = 3500;

  constructor(
    private readonly prisma: PrismaService,
    private readonly llmService: LlmService,
  ) {}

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

  private summarizeTransactions(
    transactions: InsightTransaction[],
  ): PeriodMetrics {
    const successful = transactions.filter(
      (transaction) => transaction.status.toUpperCase() === 'SUCCESS',
    );

    const failed = transactions.filter(
      (transaction) => transaction.status.toUpperCase() === 'FAILED',
    );

    const pending = transactions.filter(
      (transaction) => transaction.status.toUpperCase() === 'PENDING',
    );

    const successfulVolume = successful.reduce(
      (total, transaction) => total + transaction.amount,
      0,
    );

    const failedVolume = failed.reduce(
      (total, transaction) => total + transaction.amount,
      0,
    );

    const pendingVolume = pending.reduce(
      (total, transaction) => total + transaction.amount,
      0,
    );

    const totalProcessed = successful.length + failed.length;

    return {
      totalTransactions: transactions.length,
      successfulTransactions: successful.length,
      failedTransactions: failed.length,
      pendingTransactions: pending.length,
      successfulVolume,
      failedVolume,
      pendingVolume,
      averageTransaction:
        successful.length === 0
          ? 0
          : Number((successfulVolume / successful.length).toFixed(2)),
      successRate:
        totalProcessed === 0
          ? 0
          : Number(
              ((successful.length / totalProcessed) * 100).toFixed(1),
            ),
    };
  }

  private buildLocalInsight(
    current: PeriodMetrics,
    previous: PeriodMetrics,
    volumeChangePercent: number | null,
  ): InsightContent {
    if (
      current.totalTransactions === 0 &&
      previous.totalTransactions === 0
    ) {
      return {
        insight:
          'Belum terdapat aktivitas transaksi dalam 60 hari terakhir. Insight akan menjadi lebih akurat setelah transaksi merchant mulai tercatat.',
        recommendations: [
          'Pastikan integrasi pembayaran sudah aktif.',
          'Mulai pantau aktivitas transaksi merchant secara berkala.',
        ],
      };
    }

    const sentences: string[] = [];
    const recommendations: string[] = [];

    if (current.totalTransactions === 0) {
      sentences.push(
        'Belum ada transaksi yang tercatat dalam 30 hari terakhir.',
      );

      recommendations.push(
        'Periksa kembali aktivitas pembayaran dan integrasi layanan.',
      );
    } else {
      sentences.push(
        `Terdapat ${current.totalTransactions} transaksi dalam 30 hari terakhir dengan tingkat keberhasilan ${current.successRate}%.`,
      );
    }

    if (volumeChangePercent !== null) {
      const direction =
        volumeChangePercent > 0
          ? 'meningkat'
          : volumeChangePercent < 0
            ? 'menurun'
            : 'stabil';

      sentences.push(
        `Volume transaksi berhasil ${direction} ${Math.abs(volumeChangePercent)}% dibandingkan periode sebelumnya.`,
      );
    } else if (
      current.successfulVolume > 0 &&
      previous.successfulVolume === 0
    ) {
      sentences.push(
        'Volume transaksi berhasil mulai tercatat pada periode ini.',
      );
    }

    if (current.failedTransactions > 0) {
      recommendations.push(
        `Periksa ${current.failedTransactions} transaksi gagal untuk mengetahui penyebab kegagalannya.`,
      );
    }

    if (current.pendingTransactions > 0) {
      recommendations.push(
        `Pantau ${current.pendingTransactions} transaksi yang masih berstatus pending.`,
      );
    }

    if (
      volumeChangePercent !== null &&
      volumeChangePercent < 0
    ) {
      recommendations.push(
        'Evaluasi aktivitas pembayaran dan perubahan volume transaksi merchant.',
      );
    }

    if (recommendations.length === 0) {
      recommendations.push(
        'Pertahankan kualitas layanan dan pantau tingkat keberhasilan transaksi.',
      );
      recommendations.push(
        'Evaluasi volume transaksi secara berkala untuk melihat perkembangannya.',
      );
    }

    return {
      insight: sentences.join(' '),
      recommendations: recommendations.slice(0, 3),
    };
  }

  private parseAiResponse(
    response: string,
    fallback: InsightContent,
  ): InsightContent {
    const startIndex = response.indexOf('{');
    const endIndex = response.lastIndexOf('}');

    if (startIndex !== -1 && endIndex > startIndex) {
      try {
        const parsed = JSON.parse(
          response.substring(startIndex, endIndex + 1),
        );

        const insight =
          typeof parsed.insight === 'string' &&
          parsed.insight.trim().length > 0
            ? parsed.insight.trim()
            : fallback.insight;

        const recommendations = Array.isArray(parsed.recommendations)
          ? parsed.recommendations
              .filter(
                (item: unknown): item is string =>
                  typeof item === 'string',
              )
              .map((item: string) => item.trim())
              .filter((item: string) => item.length > 0)
              .slice(0, 3)
          : fallback.recommendations;

        return {
          insight,
          recommendations:
            recommendations.length > 0
              ? recommendations
              : fallback.recommendations,
        };
      } catch {
        return {
          insight: response.trim() || fallback.insight,
          recommendations: fallback.recommendations,
        };
      }
    }

    return {
      insight: response.trim() || fallback.insight,
      recommendations: fallback.recommendations,
    };
  }

  async getAiInsight(userId: string) {
    const now = new Date();
    const dayInMilliseconds = 24 * 60 * 60 * 1000;

    const currentPeriodStart = new Date(
      now.getTime() - 30 * dayInMilliseconds,
    );

    const previousPeriodStart = new Date(
      now.getTime() - 60 * dayInMilliseconds,
    );

    const transactions =
      await this.prisma.transaction.findMany({
        where: {
          userId,
          createdAt: {
            gte: previousPeriodStart,
            lt: now,
          },
        },
        select: {
          amount: true,
          status: true,
          createdAt: true,
        },
      });

    const currentTransactions = transactions.filter(
      (transaction) =>
        transaction.createdAt >= currentPeriodStart,
    );

    const previousTransactions = transactions.filter(
      (transaction) =>
        transaction.createdAt < currentPeriodStart,
    );

    const current = this.summarizeTransactions(
      currentTransactions,
    );

    const previous = this.summarizeTransactions(
      previousTransactions,
    );

    const volumeChangePercent =
      previous.successfulVolume === 0
        ? null
        : Number(
            (
              ((current.successfulVolume -
                previous.successfulVolume) /
                previous.successfulVolume) *
              100
            ).toFixed(1),
          );

    const localContent = this.buildLocalInsight(
      current,
      previous,
      volumeChangePercent,
    );

    let content = localContent;
    let source: 'ai' | 'local' = 'local';

    if (process.env.GROQ_API_KEY?.trim()) {
      const systemPrompt = [
        'Kamu adalah analis performa keuangan merchant NovaPay.',
        'Analisis data transaksi secara objektif menggunakan Bahasa Indonesia.',
        'Volume transaksi berhasil bukan berarti laba bersih atau pendapatan bersih merchant.',
        'Jangan mengarang data atau menyimpulkan kondisi yang tidak didukung angka.',
        'Berikan insight singkat maksimal 2 kalimat.',
        'Berikan maksimal 3 rekomendasi yang praktis dan relevan.',
        'Jangan memberikan rekomendasi investasi.',
        'Kembalikan jawaban dalam JSON valid tanpa markdown.',
        'Format JSON: {"insight":"...","recommendations":["...","..."]}',
      ].join(' ');

      const userPrompt = [
        'Analisis performa merchant berdasarkan data berikut.',
        'Periode saat ini: 30 hari terakhir.',
        `Data periode saat ini: ${JSON.stringify(current)}`,
        'Periode pembanding: 30 hari sebelumnya.',
        `Data periode pembanding: ${JSON.stringify(previous)}`,
        `Perubahan volume transaksi berhasil: ${
          volumeChangePercent === null
            ? 'Tidak dapat dihitung karena volume periode sebelumnya nol'
            : `${volumeChangePercent}%`
        }.`,
        'Gunakan nominal dalam Rupiah jika menyebutkan nilai transaksi.',
      ].join('\n');

      try {
        const aiResponse =
          await this.llmService.generateInsight(
            systemPrompt,
            userPrompt,
          );

        content = this.parseAiResponse(
          aiResponse,
          localContent,
        );

        source = 'ai';
      } catch {
        content = localContent;
        source = 'local';
      }
    }

    return {
      generatedAt: now.toISOString(),
      period: {
        current: {
          start: currentPeriodStart.toISOString(),
          end: now.toISOString(),
          label: '30 hari terakhir',
        },
        previous: {
          start: previousPeriodStart.toISOString(),
          end: currentPeriodStart.toISOString(),
          label: '30 hari sebelumnya',
        },
      },
      dataAvailable:
        current.totalTransactions + previous.totalTransactions > 0,
      metrics: {
        current,
        previous,
        volumeChangePercent,
      },
      insight: content.insight,
      recommendations: content.recommendations,
      source,
    };
  }
}
