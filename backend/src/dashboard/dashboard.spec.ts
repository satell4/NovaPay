import { DashboardService } from './dashboard.service';
import { PrismaService } from '../prisma/prisma.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let walletAggregate: jest.Mock;
  let transactionAggregate: jest.Mock;
  let transactionCount: jest.Mock;

  beforeEach(() => {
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

    const prismaMock = {
      wallet: {
        aggregate: walletAggregate,
      },
      transaction: {
        aggregate: transactionAggregate,
        count: transactionCount,
      },
    };

    service = new DashboardService(
      prismaMock as unknown as PrismaService,
    );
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
});