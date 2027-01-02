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
      .mockResolvedValueOnce({
        _sum: {
          amount: 325000,
        },
      })
      .mockResolvedValueOnce({
        _sum: {
          amount: 4850000,
        },
      })
      .mockResolvedValueOnce({
        _sum: {
          amount: 12500000,
        },
      })
      .mockResolvedValueOnce({
        _sum: {
          amount: 75000,
        },
      })
      .mockResolvedValueOnce({
        _sum: {
          amount: 1200000,
        },
      });

    transactionCount = jest
      .fn()
      .mockResolvedValueOnce(96)
      .mockResolvedValueOnce(4);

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

  it('should return dashboard statistics', async () => {
    const result = await service.getStats();

    expect(result.balance).toEqual({
      amount: 1250000,
      withdrawFee: 3500,
    });

    expect(result.stats).toHaveLength(6);

    expect(result.stats[0]).toMatchObject({
      title: 'Transaksi Hari Ini',
      value: 325000,
      format: 'currency',
    });

    expect(result.stats[1]).toMatchObject({
      title: 'Transaksi Bulan Ini',
      value: 4850000,
      format: 'currency',
    });

    expect(result.stats[2]).toMatchObject({
      title: 'Transaksi Tahun Ini',
      value: 12500000,
      format: 'currency',
    });

    expect(result.stats[3]).toMatchObject({
      title: 'Total Transaksi Pending',
      value: 75000,
      format: 'currency',
    });

    expect(result.stats[4]).toMatchObject({
      title: 'Volume My QRIS',
      value: 1200000,
      format: 'currency',
    });

    expect(result.stats[5]).toMatchObject({
      title: 'Success Rate',
      value: 96,
      format: 'percent',
    });
  });

  it('should return zero values when no transactions exist', async () => {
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

    const result = await service.getStats();

    expect(result.balance.amount).toBe(0);
    expect(result.stats[0].value).toBe(0);
    expect(result.stats[1].value).toBe(0);
    expect(result.stats[2].value).toBe(0);
    expect(result.stats[3].value).toBe(0);
    expect(result.stats[4].value).toBe(0);
    expect(result.stats[5].value).toBe(0);
  });
});
