import { db } from '../db';
import { 
  savingsTransactionsTable, 
  studentsTable,
  usersTable,
  classesTable,
  schoolsTable
} from '../db/schema';
import { 
  type SavingsTransaction, 
  type CreateSavingsTransactionInput, 
  type UpdateSavingsTransactionInput,
  type VerifySavingsTransactionInput,
  type TransactionStatus
} from '../schema';
import { eq, and, desc, sql, SQL } from 'drizzle-orm';

export async function getSavingsTransactions(studentId?: number, status?: string): Promise<SavingsTransaction[]> {
  try {
    const conditions: SQL<unknown>[] = [];

    if (studentId !== undefined) {
      conditions.push(eq(savingsTransactionsTable.student_id, studentId));
    }

    if (status) {
      conditions.push(eq(savingsTransactionsTable.status, status as TransactionStatus));
    }

    const results = conditions.length > 0 
      ? await db.select()
          .from(savingsTransactionsTable)
          .where(conditions.length === 1 ? conditions[0] : and(...conditions))
          .orderBy(desc(savingsTransactionsTable.transaction_date))
          .execute()
      : await db.select()
          .from(savingsTransactionsTable)
          .orderBy(desc(savingsTransactionsTable.transaction_date))
          .execute();

    return results.map(transaction => ({
      ...transaction,
      amount: parseFloat(transaction.amount)
    }));
  } catch (error) {
    console.error('Failed to get savings transactions:', error);
    throw error;
  }
}

export async function getSavingsTransaction(id: number): Promise<SavingsTransaction | null> {
  try {
    const results = await db.select()
      .from(savingsTransactionsTable)
      .where(eq(savingsTransactionsTable.id, id))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const transaction = results[0];
    return {
      ...transaction,
      amount: parseFloat(transaction.amount)
    };
  } catch (error) {
    console.error('Failed to get savings transaction:', error);
    throw error;
  }
}

export async function createSavingsTransaction(input: CreateSavingsTransactionInput, createdBy: number): Promise<SavingsTransaction> {
  try {
    // Verify student exists
    const students = await db.select()
      .from(studentsTable)
      .where(eq(studentsTable.id, input.student_id))
      .execute();

    if (students.length === 0) {
      throw new Error(`Student with ID ${input.student_id} not found`);
    }

    // Verify creator exists
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, createdBy))
      .execute();

    if (users.length === 0) {
      throw new Error(`User with ID ${createdBy} not found`);
    }

    // Create transaction
    const results = await db.insert(savingsTransactionsTable)
      .values({
        student_id: input.student_id,
        amount: input.amount.toString(),
        payment_method: input.payment_method,
        status: 'pending',
        created_by: createdBy,
        notes: input.notes
      })
      .returning()
      .execute();

    const transaction = results[0];
    return {
      ...transaction,
      amount: parseFloat(transaction.amount)
    };
  } catch (error) {
    console.error('Failed to create savings transaction:', error);
    throw error;
  }
}

export async function updateSavingsTransaction(input: UpdateSavingsTransactionInput): Promise<SavingsTransaction> {
  try {
    // Check if transaction exists and is still pending
    const existing = await db.select()
      .from(savingsTransactionsTable)
      .where(eq(savingsTransactionsTable.id, input.id))
      .execute();

    if (existing.length === 0) {
      throw new Error(`Transaction with ID ${input.id} not found`);
    }

    if (existing[0].status !== 'pending') {
      throw new Error('Cannot update transaction that is not pending');
    }

    // Build update values
    const updateValues: any = {
      updated_at: sql`now()`
    };

    if (input.amount !== undefined) {
      updateValues.amount = input.amount.toString();
    }

    if (input.payment_method !== undefined) {
      updateValues.payment_method = input.payment_method;
    }

    if (input.notes !== undefined) {
      updateValues.notes = input.notes;
    }

    // Update transaction
    const results = await db.update(savingsTransactionsTable)
      .set(updateValues)
      .where(eq(savingsTransactionsTable.id, input.id))
      .returning()
      .execute();

    const transaction = results[0];
    return {
      ...transaction,
      amount: parseFloat(transaction.amount)
    };
  } catch (error) {
    console.error('Failed to update savings transaction:', error);
    throw error;
  }
}

export async function deleteSavingsTransaction(id: number): Promise<{ success: boolean }> {
  try {
    // Check if transaction exists and is still pending
    const existing = await db.select()
      .from(savingsTransactionsTable)
      .where(eq(savingsTransactionsTable.id, id))
      .execute();

    if (existing.length === 0) {
      throw new Error(`Transaction with ID ${id} not found`);
    }

    if (existing[0].status !== 'pending') {
      throw new Error('Cannot delete transaction that is not pending');
    }

    // Delete transaction
    await db.delete(savingsTransactionsTable)
      .where(eq(savingsTransactionsTable.id, id))
      .execute();

    return { success: true };
  } catch (error) {
    console.error('Failed to delete savings transaction:', error);
    throw error;
  }
}

export async function verifySavingsTransaction(input: VerifySavingsTransactionInput, verifiedBy: number, role: 'sekolah' | 'bank'): Promise<SavingsTransaction> {
  try {
    // Get transaction details
    const existing = await db.select()
      .from(savingsTransactionsTable)
      .where(eq(savingsTransactionsTable.id, input.transaction_id))
      .execute();

    if (existing.length === 0) {
      throw new Error(`Transaction with ID ${input.transaction_id} not found`);
    }

    const transaction = existing[0];

    // Check if transaction can be verified by this role
    if (role === 'sekolah' && transaction.status !== 'pending') {
      throw new Error('Transaction cannot be verified by sekolah at this stage');
    }

    if (role === 'bank' && transaction.status !== 'verified_sekolah') {
      throw new Error('Transaction cannot be verified by bank at this stage');
    }

    // Verify user exists
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, verifiedBy))
      .execute();

    if (users.length === 0) {
      throw new Error(`User with ID ${verifiedBy} not found`);
    }

    // Build update values
    const updateValues: any = {
      updated_at: sql`now()`
    };

    if (input.action === 'reject') {
      updateValues.status = 'rejected';
      updateValues.rejection_reason = input.rejection_reason;
      if (role === 'sekolah') {
        updateValues.verified_by_sekolah = verifiedBy;
        updateValues.verified_sekolah_at = sql`now()`;
      } else {
        updateValues.verified_by_bank = verifiedBy;
        updateValues.verified_bank_at = sql`now()`;
      }
    } else {
      // Approve
      if (role === 'sekolah') {
        updateValues.status = 'verified_sekolah';
        updateValues.verified_by_sekolah = verifiedBy;
        updateValues.verified_sekolah_at = sql`now()`;
      } else {
        updateValues.status = 'verified_bank';
        updateValues.verified_by_bank = verifiedBy;
        updateValues.verified_bank_at = sql`now()`;

        // Update student balance and streak when bank approves
        const amount = parseFloat(transaction.amount);
        
        await db.update(studentsTable)
          .set({
            balance: sql`${studentsTable.balance} + ${amount}`,
            savings_streak: sql`${studentsTable.savings_streak} + 1`,
            last_savings_date: sql`now()`,
            updated_at: sql`now()`
          })
          .where(eq(studentsTable.id, transaction.student_id))
          .execute();
      }
    }

    // Update transaction
    const results = await db.update(savingsTransactionsTable)
      .set(updateValues)
      .where(eq(savingsTransactionsTable.id, input.transaction_id))
      .returning()
      .execute();

    const updatedTransaction = results[0];
    return {
      ...updatedTransaction,
      amount: parseFloat(updatedTransaction.amount)
    };
  } catch (error) {
    console.error('Failed to verify savings transaction:', error);
    throw error;
  }
}

export async function getSavingsHistory(studentId: number): Promise<SavingsTransaction[]> {
  try {
    // Verify student exists
    const students = await db.select()
      .from(studentsTable)
      .where(eq(studentsTable.id, studentId))
      .execute();

    if (students.length === 0) {
      throw new Error(`Student with ID ${studentId} not found`);
    }

    const results = await db.select()
      .from(savingsTransactionsTable)
      .where(eq(savingsTransactionsTable.student_id, studentId))
      .orderBy(desc(savingsTransactionsTable.transaction_date))
      .execute();

    return results.map(transaction => ({
      ...transaction,
      amount: parseFloat(transaction.amount)
    }));
  } catch (error) {
    console.error('Failed to get savings history:', error);
    throw error;
  }
}