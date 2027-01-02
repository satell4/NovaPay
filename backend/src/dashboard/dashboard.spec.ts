import { DashboardService } from './dashboard.service';
import { PrismaService } from '../prisma/prisma.service';
import { LlmService } from '../llm/llm.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let walletAggregate: jest.Mock;
  let transactionAggregate: jest.Mock;
  let transactionCount: jest.Mock;
  let transactionFindMany: jest.Mock;
  let generateInsight: jest.Mock;

  const originalGroqApiKey = process.env.GROQ_API_KEY;

  beforeEach(() => {
    delete process.env.GROQ_API_KEY;

    walletAggregate = jest.fn().mockResolvedValue({
      _sum: {
        balance: '1250000',
      },
    });

    transactionAggregate = jest
      .fn()
      .mockResolvedValueOnce({ _sum: { amount: 325000 } })
      .mockResolvedValueOnce({ _sum: { amount: 4850000 } })
      .mockResolvedValueOnce({ _sum: { amount: 12500000 } })
      .mockResolvedValueOnce({ _sum: { amount: 75000 } })
      .mockResolvedValueOnce({ _sum: { amount: 1200000 } });

    transactionCount = jest
      .fn()
      .mockResolvedValueOnce(96)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(100);

    transactionFindMany = jest.fn().mockResolvedValue([]);

    generateInsight = jest.fn();

    const prismaMock = {
      wallet: {
        aggregate: walletAggregate,
      },
      transaction: {
        aggregate: transactionAggregate,
        count: transactionCount,
        findMany: transactionFindMany,
      },
    };

    const llmMock = {
      generateInsight,
    };

    service = new DashboardService(
      prismaMock as unknown as PrismaService,
      llmMock as unknown as LlmService,
    );
  });

  afterAll(() => {
    if (originalGroqApiKey === undefined) {
      delete process.env.GROQ_API_KEY;
    } else {
      process.env.GROQ_API_KEY = originalGroqApiKey;
    }
  });

  it('should return dashboard statistics for the authenticated merchant', async () => {
    const result = await service.getStats('user-1');

    expect(result.balance).toBe(1250000);
    expect(result.withdrawFee).toBe(3500);
    expect(result.transactionsToday).toBe(325000);
    expect(result.transactionsMonth).toBe(4850000);
    expect(result.transactionsYear).toBe(12500000);
    expect(result.pendingAmount).toBe(75000);
    expect(result.qrisVolume).toBe(1200000);
    expect(result.successRate).toBe(96);
    expect(result.dataReady).toBe(true);

    expect(result.period).toHaveProperty('today');
    expect(result.period).toHaveProperty('month');
    expect(result.period).toHaveProperty('year');

    expect(walletAggregate).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
      },
      _sum: {
        balance: true,
      },
    });

    expect(transactionCount).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        status: 'SUCCESS',
      },
    });

    expect(transactionAggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'user-1',
          status: 'SUCCESS',
          paymentMethod: 'QRIS',
        }),
      }),
    );
  });

  it('should return zero values when merchant has no transactions', async () => {
    walletAggregate.mockResolvedValue({
      _sum: {
        balance: null,
      },
    });

    transactionAggregate.mockReset();

    for (let index = 0; index < 5; index += 1) {
      transactionAggregate.mockResolvedValueOnce({
        _sum: {
          amount: null,
        },
      });
    }

    transactionCount.mockReset();
    transactionCount.mockResolvedValue(0);

    const result = await service.getStats('user-empty');

    expect(result.balance).toBe(0);
    expect(result.transactionsToday).toBe(0);
    expect(result.transactionsMonth).toBe(0);
    expect(result.transactionsYear).toBe(0);
    expect(result.pendingAmount).toBe(0);
    expect(result.qrisVolume).toBe(0);
    expect(result.successRate).toBe(0);
    expect(result.dataReady).toBe(false);
  });

  it('should calculate success rate correctly', async () => {
    transactionCount.mockReset();
    transactionCount
      .mockResolvedValueOnce(75)
      .mockResolvedValueOnce(25)
      .mockResolvedValueOnce(100);

    const result = await service.getStats('user-1');

    expect(result.successRate).toBe(75);
  });

  it('should isolate dashboard queries by merchant', async () => {
    await service.getStats('merchant-a');

    const walletCall = walletAggregate.mock.calls[0][0];

    expect(walletCall.where.userId).toBe('merchant-a');

    for (const call of transactionAggregate.mock.calls) {
      expect(call[0].where.userId).toBe('merchant-a');
    }
  });

  it('should generate local insight from merchant transactions', async () => {
    const now = new Date();

    transactionFindMany.mockResolvedValue([
      {
        amount: 100000,
        status: 'SUCCESS',
        createdAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      },
      {
        amount: 50000,
        status: 'FAILED',
        createdAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000),
      },
      {
        amount: 25000,
        status: 'PENDING',
        createdAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
      },
      {
        amount: 80000,
        status: 'SUCCESS',
        createdAt: new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000),
      },
    ]);

    const result = await service.getAiInsight('merchant-a');

    expect(result.dataAvailable).toBe(true);
    expect(result.source).toBe('local');

    expect(result.metrics.current.totalTransactions).toBe(3);
    expect(result.metrics.current.successfulTransactions).toBe(1);
    expect(result.metrics.current.failedTransactions).toBe(1);
    expect(result.metrics.current.pendingTransactions).toBe(1);
    expect(result.metrics.current.successfulVolume).toBe(100000);
    expect(result.metrics.current.successRate).toBe(50);

    expect(result.metrics.previous.totalTransactions).toBe(1);
    expect(result.metrics.previous.successfulVolume).toBe(80000);

    expect(result.metrics.volumeChangePercent).toBe(25);

    expect(result.insight).toContain('3 transaksi');
    expect(result.recommendations.length).toBeGreaterThan(0);
    expect(generateInsight).not.toHaveBeenCalled();
  });

  it('should isolate AI insight queries by merchant', async () => {
    await service.getAiInsight('merchant-a');

    expect(transactionFindMany).toHaveBeenCalledWith({
      where: {
        userId: 'merchant-a',
        createdAt: {
          gte: expect.any(Date),
          lt: expect.any(Date),
        },
      },
      select: {
        amount: true,
        status: true,
        createdAt: true,
      },
    });
  });

  it('should return an empty-data insight when no transactions exist', async () => {
    transactionFindMany.mockResolvedValue([]);

    const result = await service.getAiInsight('merchant-empty');

    expect(result.dataAvailable).toBe(false);
    expect(result.metrics.current.totalTransactions).toBe(0);
    expect(result.metrics.previous.totalTransactions).toBe(0);
    expect(result.source).toBe('local');
    expect(result.recommendations.length).toBeGreaterThan(0);
  });

  it('should use Groq AI when an API key is available', async () => {
    process.env.GROQ_API_KEY = 'test-api-key';

    transactionFindMany.mockResolvedValue([
      {
        amount: 200000,
        status: 'SUCCESS',
        createdAt: new Date(),
      },
    ]);

    generateInsight.mockResolvedValue(
      JSON.stringify({
        insight: 'Performa transaksi merchant berjalan baik.',
        recommendations: [
          'Pertahankan kualitas layanan pembayaran.',
          'Pantau volume transaksi secara berkala.',
        ],
      }),
    );

    const result = await service.getAiInsight('merchant-a');

    expect(result.source).toBe('ai');
    expect(result.insight).toBe(
      'Performa transaksi merchant berjalan baik.',
    );
    expect(result.recommendations).toHaveLength(2);
    expect(generateInsight).toHaveBeenCalledTimes(1);
  });

  it('should use local insight when Groq AI fails', async () => {
    process.env.GROQ_API_KEY = 'test-api-key';

    transactionFindMany.mockResolvedValue([
      {
        amount: 150000,
        status: 'SUCCESS',
        createdAt: new Date(),
      },
    ]);

    generateInsight.mockRejectedValue(
      new Error('Groq service unavailable'),
    );

    const result = await service.getAiInsight('merchant-a');

    expect(result.source).toBe('local');
    expect(result.insight).toBeTruthy();
    expect(result.recommendations.length).toBeGreaterThan(0);
  });
});
