import type { LedgerEntryType } from '../../types/Finance';
import type { IconName } from '../Icon/Icon';

/**
 * Ícone por tipo de lançamento (Extrato V2 — spec §3.3). `Record` completo força o
 * TypeScript a barrar o build se um `LedgerEntryType` novo ficar sem ícone.
 * Compartilhado entre o Extrato e o ranking de maiores lançamentos.
 */
export const LEDGER_ICON: Record<LedgerEntryType, IconName> = {
  ticket: 'ticket',
  travel: 'plane',
  stadium_ops: 'stadium',
  wage: 'briefcase',
  prize: 'trophy',
  sponsor: 'document',
  transfer_fee: 'transfer',
  loan_fee: 'transfer',
  loan_credit: 'landmark',
  loan_repay: 'landmark',
  debt_repay: 'alert',
  other_in: 'plus',
  other_out: 'minus',
  adjustment: 'settings',
};
