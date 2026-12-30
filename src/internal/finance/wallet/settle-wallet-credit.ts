import { randomUUIDv7 } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { DrizzleDb, DrizzleTx } from '@/core/drizzledb/drizzle.types';
import {
  transactions,
  wallets,
  type WalletKey,
} from '@/core/drizzledb/schema';
import { TransactionPurpose, TransactionType } from './enum';

export type FinanceWalletDb =
  | Pick<DrizzleDb, 'select' | 'insert' | 'update'>
  | DrizzleTx;

export interface CreditWalletInTxInput {
  walletKey: WalletKey;
  profileId: number;
  amount: number;
  purpose: TransactionPurpose;
  referenceId: string;
}

export interface CreditWalletInTxResult {
  walletId: number;
  credited: boolean;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function walletKeyColumn(walletKey: WalletKey) {
  switch (walletKey) {
    case 'client_id':
      return wallets.client_id;
    case 'expert_id':
      return wallets.expert_id;
    case 'merchant_id':
      return wallets.merchant_id;
    case 'agent_id':
      return wallets.agent_id;
  }
}

/**
 * Credits a participant wallet (`finance.wallets`) and records a `CREDIT` row
 * in `finance.transactions` inside the caller's Drizzle transaction.
 *
 * Idempotent per `(reference_id, type = 'credit', purpose)`: repeated calls
 * return `{ credited: false }` without double-crediting.
 */
export async function creditWalletInTx(
  db: FinanceWalletDb,
  input: CreditWalletInTxInput,
): Promise<CreditWalletInTxResult> {
  const creditAmount = round2(input.amount);
  const keyCol = walletKeyColumn(input.walletKey);

  let [wallet] = await db
    .select()
    .from(wallets)
    .where(eq(keyCol, input.profileId))
    .limit(1);

  if (!wallet) {
    [wallet] = await db
      .insert(wallets)
      .values({
        [input.walletKey]: input.profileId,
        balance: '0.00',
        reserved_balance: '0.00',
      })
      .returning();
  }

  const currentBalance = round2(Number(wallet.balance));

  if (creditAmount <= 0) {
    return {
      walletId: wallet.id,
      credited: false,
      amount: 0,
      balanceBefore: currentBalance,
      balanceAfter: currentBalance,
    };
  }

  const [existingTx] = await db
    .select({ id: transactions.id })
    .from(transactions)
    .where(
      and(
        eq(transactions.wallet_id, wallet.id),
        eq(transactions.reference_id, input.referenceId),
        eq(transactions.type, TransactionType.CREDIT),
        eq(transactions.purpose, input.purpose),
      ),
    )
    .limit(1);

  if (existingTx) {
    return {
      walletId: wallet.id,
      credited: false,
      amount: 0,
      balanceBefore: currentBalance,
      balanceAfter: currentBalance,
    };
  }

  const balanceAfter = round2(currentBalance + creditAmount);
  const now = new Date();

  await db
    .update(wallets)
    .set({
      balance: balanceAfter.toFixed(2),
      updated_at: now,
    })
    .where(eq(wallets.id, wallet.id));

  await db.insert(transactions).values({
    wallet_id: wallet.id,
    amount: creditAmount.toFixed(2),
    balance_before: currentBalance.toFixed(2),
    balance_after: balanceAfter.toFixed(2),
    type: TransactionType.CREDIT,
    purpose: input.purpose,
    reference_id: input.referenceId,
    transaction_no: randomUUIDv7(),
  });

  return {
    walletId: wallet.id,
    credited: true,
    amount: creditAmount,
    balanceBefore: currentBalance,
    balanceAfter,
  };
}
