import { db } from '../db';
import { bankDepositsTable, schoolsTable, usersTable } from '../db/schema';
import { type BankDeposit, type CreateBankDepositInput } from '../schema';
import { eq, and, SQL } from 'drizzle-orm';

export async function getBankDeposits(schoolId?: number, status?: string): Promise<BankDeposit[]> {
  try {
    const conditions: SQL<unknown>[] = [];

    if (schoolId !== undefined) {
      conditions.push(eq(bankDepositsTable.school_id, schoolId));
    }

    if (status) {
      conditions.push(eq(bankDepositsTable.status, status as any));
    }

    const baseQuery = db.select().from(bankDepositsTable);
    
    const results = conditions.length > 0
      ? await baseQuery.where(conditions.length === 1 ? conditions[0] : and(...conditions)).execute()
      : await baseQuery.execute();

    // Convert numeric fields back to numbers
    return results.map(deposit => ({
      ...deposit,
      total_amount: parseFloat(deposit.total_amount)
    }));
  } catch (error) {
    console.error('Failed to get bank deposits:', error);
    throw error;
  }
}

export async function getBankDeposit(id: number): Promise<BankDeposit | null> {
  try {
    const results = await db.select()
      .from(bankDepositsTable)
      .where(eq(bankDepositsTable.id, id))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const deposit = results[0];
    return {
      ...deposit,
      total_amount: parseFloat(deposit.total_amount)
    };
  } catch (error) {
    console.error('Failed to get bank deposit:', error);
    throw error;
  }
}

export async function createBankDeposit(input: CreateBankDepositInput): Promise<BankDeposit> {
  try {
    // Verify that the school exists
    const schools = await db.select()
      .from(schoolsTable)
      .where(eq(schoolsTable.id, input.school_id))
      .execute();

    if (schools.length === 0) {
      throw new Error(`School with id ${input.school_id} not found`);
    }

    const results = await db.insert(bankDepositsTable)
      .values({
        school_id: input.school_id,
        total_amount: input.total_amount.toString(),
        deposit_date: input.deposit_date,
        notes: input.notes
      })
      .returning()
      .execute();

    const deposit = results[0];
    return {
      ...deposit,
      total_amount: parseFloat(deposit.total_amount)
    };
  } catch (error) {
    console.error('Bank deposit creation failed:', error);
    throw error;
  }
}

export async function verifyBankDepositBySekolah(depositId: number, verifiedBy: number, action: 'approve' | 'reject', rejectionReason?: string): Promise<BankDeposit> {
  try {
    // Verify that the deposit exists and is in the correct status
    const deposits = await db.select()
      .from(bankDepositsTable)
      .where(eq(bankDepositsTable.id, depositId))
      .execute();

    if (deposits.length === 0) {
      throw new Error(`Bank deposit with id ${depositId} not found`);
    }

    if (deposits[0].status !== 'pending_sekolah') {
      throw new Error(`Bank deposit cannot be verified by school in status: ${deposits[0].status}`);
    }

    // Verify that the user exists
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, verifiedBy))
      .execute();

    if (users.length === 0) {
      throw new Error(`User with id ${verifiedBy} not found`);
    }

    const newStatus = action === 'approve' ? 'pending_bank' : 'rejected';
    
    const results = await db.update(bankDepositsTable)
      .set({
        status: newStatus,
        verified_by_sekolah: verifiedBy,
        rejection_reason: action === 'reject' ? rejectionReason : null,
        updated_at: new Date()
      })
      .where(eq(bankDepositsTable.id, depositId))
      .returning()
      .execute();

    const deposit = results[0];
    return {
      ...deposit,
      total_amount: parseFloat(deposit.total_amount)
    };
  } catch (error) {
    console.error('Bank deposit school verification failed:', error);
    throw error;
  }
}

export async function verifyBankDepositByBank(depositId: number, verifiedBy: number, action: 'approve' | 'reject', rejectionReason?: string): Promise<BankDeposit> {
  try {
    // Verify that the deposit exists and is in the correct status
    const deposits = await db.select()
      .from(bankDepositsTable)
      .where(eq(bankDepositsTable.id, depositId))
      .execute();

    if (deposits.length === 0) {
      throw new Error(`Bank deposit with id ${depositId} not found`);
    }

    if (deposits[0].status !== 'pending_bank') {
      throw new Error(`Bank deposit cannot be verified by bank in status: ${deposits[0].status}`);
    }

    // Verify that the user exists
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, verifiedBy))
      .execute();

    if (users.length === 0) {
      throw new Error(`User with id ${verifiedBy} not found`);
    }

    const newStatus = action === 'approve' ? 'verified' : 'rejected';
    
    const results = await db.update(bankDepositsTable)
      .set({
        status: newStatus,
        verified_by_bank: verifiedBy,
        rejection_reason: action === 'reject' ? rejectionReason : null,
        updated_at: new Date()
      })
      .where(eq(bankDepositsTable.id, depositId))
      .returning()
      .execute();

    const deposit = results[0];
    return {
      ...deposit,
      total_amount: parseFloat(deposit.total_amount)
    };
  } catch (error) {
    console.error('Bank deposit bank verification failed:', error);
    throw error;
  }
}