import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { TransactionsController } from './transactions.controller';
import { PrismaService } from '../prisma/prisma.service';
import { LlmService } from '../llm/llm.service';

describe('TransactionsModule', () => {
  let controller: TransactionsController;
  let service: TransactionsService;

  const sampleTransactions = [
    {
      id: 'tx-002',
      title: 'Top Up Saldo via BCA',
      description: 'Isi saldo',
      recipientOrSender: 'BCA Virtual Account',
      reference: 'INV-002',
      type: 'TOPUP',
      amount: 1500000,
      status: 'SUCCESS',
      createdAt: new Date('2026-12-14T10:00:00.000Z'),
      updatedAt: new Date('2026-12-14T10:00:00.000Z'),
    },
    {
      id: 'tx-001',
      title: 'Transfer ke Azka Pratama',
      description: 'Patungan makan siang',
      recipientOrSender: 'Azka Pratama',
      reference: 'TRF-001',
      type: 'TRANSFER',
      amount: 75000,
      status: 'PENDING',
      createdAt: new Date('2026-12-13T08:00:00.000Z'),
      updatedAt: new Date('2026-12-13T08:00:00.000Z'),
    },
  ];

  const mockPrismaService = {
    transaction: {
      count: jest.fn().mockResolvedValue(2),
      createMany: jest.fn().mockResolvedValue({ count: 5 }),
      findMany: jest.fn().mockResolvedValue(sampleTransactions),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockLlmService = {
    generateInsight: jest.fn().mockResolvedValue('Ringkasan arus kas stabil.'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrismaService.transaction.count.mockResolvedValue(2);
    mockPrismaService.transaction.findMany.mockResolvedValue(sampleTransactions);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransactionsController],
      providers: [
        TransactionsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: LlmService, useValue: mockLlmService },
      ],
    }).compile();

    controller = module.get<TransactionsController>(TransactionsController);
    service = module.get<TransactionsService>(TransactionsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
    expect(service).toBeDefined();
  });

  it('should return paginated transactions sorted from newest to oldest by default', async () => {
    const result = await controller.findAll({ page: 1, limit: 10 });

    expect(result).toHaveProperty('data');
    expect(result).toHaveProperty('meta');
    expect(result.meta.page).toBe(1);
    expect(result.meta.filters.sort).toBe('desc');
    expect(mockPrismaService.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      }),
    );
  });

  it('should filter transactions by specific date and sort oldest to newest when requested', async () => {
    const result = await controller.findAll({
      date: '2026-12-14',
      sort: 'asc',
      page: 1,
      limit: 5,
    });

    expect(result.meta.filters.date).toBe('2026-12-14');
    expect(result.meta.filters.sort).toBe('asc');
    expect(mockPrismaService.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          createdAt: {
            gte: new Date('2026-12-14T00:00:00.000+07:00'),
            lte: new Date('2026-12-14T23:59:59.999+07:00'),
          },
        }),
        orderBy: { createdAt: 'asc' },
      }),
    );
  });

  it('should return summary metrics', async () => {
    const summary = await controller.getSummary();

    expect(summary).toHaveProperty('totalIncome', 1500000);
    expect(summary).toHaveProperty('totalExpense', 75000);
    expect(summary).toHaveProperty('netBalance', 1425000);
    expect(summary).toHaveProperty('totalTransactions', 2);
  });

  it('should update transaction status when transaction exists', async () => {
    mockPrismaService.transaction.findUnique.mockResolvedValue(sampleTransactions[1]);
    mockPrismaService.transaction.update.mockResolvedValue({
      ...sampleTransactions[1],
      status: 'SUCCESS',
    });

    const res = await controller.updateStatus('tx-001', { status: 'SUCCESS' });
    expect(res.id).toBe('tx-001');
    expect(res.status).toBe('SUCCESS');
  });

  it('should throw NotFoundException when updating non-existent transaction', async () => {
    mockPrismaService.transaction.findUnique.mockResolvedValue(null);

    await expect(
      controller.updateStatus('tx-999', { status: 'SUCCESS' }),
    ).rejects.toThrow(NotFoundException);
  });
});