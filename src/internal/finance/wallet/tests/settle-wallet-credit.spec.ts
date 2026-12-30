import { describe, expect, it, vi } from 'vitest';
import { creditWalletInTx } from '../settle-wallet-credit';
import { TransactionPurpose } from '../enum';

describe('creditWalletInTx', () => {
  it('credits existing wallet and records CREDIT transaction', async () => {
    const updatedValues: any[] = [];
    const insertedValues: any[] = [];

    const tx = {
      select: vi
        .fn()
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([{ id: 7, balance: '100.00' }]),
            }),
          }),
        })
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([]),
            }),
          }),
        }),
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockImplementation((vals) => {
          updatedValues.push(vals);
          return { where: vi.fn().mockResolvedValue(undefined) };
        }),
      }),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockImplementation((vals) => {
          insertedValues.push(vals);
          return Promise.resolve(undefined);
        }),
      }),
    } as any;

    const res = await creditWalletInTx(tx, {
      walletKey: 'expert_id',
      profileId: 42,
      amount: 220,
      purpose: TransactionPurpose.CONSULTATION,
      referenceId: 'consultation_101',
    });

    expect(res).toEqual({
      walletId: 7,
      credited: true,
      amount: 220,
      balanceBefore: 100,
      balanceAfter: 320,
    });
    expect(updatedValues[0].balance).toBe('320.00');
    expect(insertedValues[0].amount).toBe('220.00');
    expect(insertedValues[0].reference_id).toBe('consultation_101');
  });

  it('is idempotent when CREDIT transaction for reference_id already exists', async () => {
    const updateSpy = vi.fn();
    const insertSpy = vi.fn();

    const tx = {
      select: vi
        .fn()
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([{ id: 7, balance: '320.00' }]),
            }),
          }),
        })
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([{ id: 99 }]),
            }),
          }),
        }),
      update: updateSpy,
      insert: insertSpy,
    } as any;

    const res = await creditWalletInTx(tx, {
      walletKey: 'expert_id',
      profileId: 42,
      amount: 220,
      purpose: TransactionPurpose.CONSULTATION,
      referenceId: 'consultation_101',
    });

    expect(res.credited).toBe(false);
    expect(res.amount).toBe(0);
    expect(updateSpy).not.toHaveBeenCalled();
    expect(insertSpy).not.toHaveBeenCalled();
  });
});
