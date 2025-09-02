import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { schoolsTable, bankDepositsTable, usersTable } from '../db/schema';
import { type CreateBankDepositInput } from '../schema';
import { 
  getBankDeposits, 
  getBankDeposit, 
  createBankDeposit, 
  verifyBankDepositBySekolah, 
  verifyBankDepositByBank 
} from '../handlers/bank_deposit';
import { eq } from 'drizzle-orm';

// Test data
const testSchool = {
  name: 'Test School',
  address: 'Test Address',
  phone: '123456789',
  email: 'school@test.com',
  logo_url: null,
  description: 'Test school'
};

const testUser = {
  username: 'testuser',
  email: 'user@test.com',
  password_hash: 'hashedpassword',
  role: 'admin_sekolah' as const,
  is_active: true
};

const testBankUser = {
  username: 'bankuser',
  email: 'bank@test.com',
  password_hash: 'hashedpassword',
  role: 'admin_bank' as const,
  is_active: true
};

const testDepositInput: CreateBankDepositInput = {
  school_id: 1,
  total_amount: 1000000,
  deposit_date: new Date('2024-01-15'),
  notes: 'Test deposit'
};

describe('Bank Deposit Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createBankDeposit', () => {
    it('should create a bank deposit', async () => {
      // Create school first
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const schoolId = schools[0].id;
      const depositInput = { ...testDepositInput, school_id: schoolId };

      const result = await createBankDeposit(depositInput);

      expect(result.school_id).toEqual(schoolId);
      expect(result.total_amount).toEqual(1000000);
      expect(result.deposit_date).toEqual(new Date('2024-01-15'));
      expect(result.status).toEqual('pending_sekolah');
      expect(result.notes).toEqual('Test deposit');
      expect(result.verified_by_sekolah).toBeNull();
      expect(result.verified_by_bank).toBeNull();
      expect(result.rejection_reason).toBeNull();
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should save deposit to database', async () => {
      // Create school first
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const schoolId = schools[0].id;
      const depositInput = { ...testDepositInput, school_id: schoolId };

      const result = await createBankDeposit(depositInput);

      const deposits = await db.select()
        .from(bankDepositsTable)
        .where(eq(bankDepositsTable.id, result.id))
        .execute();

      expect(deposits).toHaveLength(1);
      expect(deposits[0].school_id).toEqual(schoolId);
      expect(parseFloat(deposits[0].total_amount)).toEqual(1000000);
      expect(deposits[0].status).toEqual('pending_sekolah');
    });

    it('should throw error for non-existent school', async () => {
      await expect(createBankDeposit(testDepositInput)).rejects.toThrow(/school.*not found/i);
    });

    it('should handle numeric conversion correctly', async () => {
      // Create school first
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const schoolId = schools[0].id;
      const depositInput = { 
        ...testDepositInput, 
        school_id: schoolId,
        total_amount: 1500.50 
      };

      const result = await createBankDeposit(depositInput);

      expect(typeof result.total_amount).toEqual('number');
      expect(result.total_amount).toEqual(1500.50);
    });
  });

  describe('getBankDeposit', () => {
    it('should get a specific bank deposit', async () => {
      // Create school and deposit first
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const schoolId = schools[0].id;
      const depositInput = { ...testDepositInput, school_id: schoolId };
      const createdDeposit = await createBankDeposit(depositInput);

      const result = await getBankDeposit(createdDeposit.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(createdDeposit.id);
      expect(result!.school_id).toEqual(schoolId);
      expect(result!.total_amount).toEqual(1000000);
      expect(typeof result!.total_amount).toEqual('number');
    });

    it('should return null for non-existent deposit', async () => {
      const result = await getBankDeposit(999);
      expect(result).toBeNull();
    });
  });

  describe('getBankDeposits', () => {
    it('should get all bank deposits without filters', async () => {
      // Create school and deposits first
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const schoolId = schools[0].id;
      
      await createBankDeposit({ ...testDepositInput, school_id: schoolId });
      await createBankDeposit({ 
        ...testDepositInput, 
        school_id: schoolId, 
        total_amount: 2000000 
      });

      const result = await getBankDeposits();

      expect(result).toHaveLength(2);
      result.forEach(deposit => {
        expect(typeof deposit.total_amount).toEqual('number');
        expect(deposit.school_id).toEqual(schoolId);
      });
    });

    it('should filter by school_id', async () => {
      // Create two schools and deposits
      const school1 = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const school2 = await db.insert(schoolsTable)
        .values({ ...testSchool, name: 'School 2', email: 'school2@test.com' })
        .returning()
        .execute();

      await createBankDeposit({ ...testDepositInput, school_id: school1[0].id });
      await createBankDeposit({ ...testDepositInput, school_id: school2[0].id });

      const result = await getBankDeposits(school1[0].id);

      expect(result).toHaveLength(1);
      expect(result[0].school_id).toEqual(school1[0].id);
    });

    it('should filter by status', async () => {
      // Create school and deposit
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const schoolId = schools[0].id;
      await createBankDeposit({ ...testDepositInput, school_id: schoolId });

      const result = await getBankDeposits(undefined, 'pending_sekolah');

      expect(result).toHaveLength(1);
      expect(result[0].status).toEqual('pending_sekolah');
    });

    it('should filter by both school_id and status', async () => {
      // Create school and deposits with different statuses
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const schoolId = schools[0].id;
      const deposit1 = await createBankDeposit({ ...testDepositInput, school_id: schoolId });
      
      // Manually update one deposit to have different status
      await db.update(bankDepositsTable)
        .set({ status: 'verified' })
        .where(eq(bankDepositsTable.id, deposit1.id))
        .execute();

      await createBankDeposit({ ...testDepositInput, school_id: schoolId });

      const pendingResult = await getBankDeposits(schoolId, 'pending_sekolah');
      const verifiedResult = await getBankDeposits(schoolId, 'verified');

      expect(pendingResult).toHaveLength(1);
      expect(verifiedResult).toHaveLength(1);
      expect(pendingResult[0].status).toEqual('pending_sekolah');
      expect(verifiedResult[0].status).toEqual('verified');
    });
  });

  describe('verifyBankDepositBySekolah', () => {
    it('should approve a deposit by school', async () => {
      // Create prerequisites
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const users = await db.insert(usersTable)
        .values({ ...testUser, school_id: schools[0].id })
        .returning()
        .execute();

      const deposit = await createBankDeposit({ 
        ...testDepositInput, 
        school_id: schools[0].id 
      });

      const result = await verifyBankDepositBySekolah(
        deposit.id, 
        users[0].id, 
        'approve'
      );

      expect(result.status).toEqual('pending_bank');
      expect(result.verified_by_sekolah).toEqual(users[0].id);
      expect(result.rejection_reason).toBeNull();
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should reject a deposit by school', async () => {
      // Create prerequisites
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const users = await db.insert(usersTable)
        .values({ ...testUser, school_id: schools[0].id })
        .returning()
        .execute();

      const deposit = await createBankDeposit({ 
        ...testDepositInput, 
        school_id: schools[0].id 
      });

      const result = await verifyBankDepositBySekolah(
        deposit.id, 
        users[0].id, 
        'reject', 
        'Insufficient documentation'
      );

      expect(result.status).toEqual('rejected');
      expect(result.verified_by_sekolah).toEqual(users[0].id);
      expect(result.rejection_reason).toEqual('Insufficient documentation');
    });

    it('should throw error for non-existent deposit', async () => {
      await expect(verifyBankDepositBySekolah(999, 1, 'approve'))
        .rejects.toThrow(/deposit.*not found/i);
    });

    it('should throw error for non-existent user', async () => {
      // Create school and deposit
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();

      const deposit = await createBankDeposit({ 
        ...testDepositInput, 
        school_id: schools[0].id 
      });

      await expect(verifyBankDepositBySekolah(deposit.id, 999, 'approve'))
        .rejects.toThrow(/user.*not found/i);
    });

    it('should throw error for wrong status', async () => {
      // Create prerequisites and deposit
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const users = await db.insert(usersTable)
        .values({ ...testUser, school_id: schools[0].id })
        .returning()
        .execute();

      const deposit = await createBankDeposit({ 
        ...testDepositInput, 
        school_id: schools[0].id 
      });

      // First verification to change status
      await verifyBankDepositBySekolah(deposit.id, users[0].id, 'approve');

      // Try to verify again - should fail
      await expect(verifyBankDepositBySekolah(deposit.id, users[0].id, 'approve'))
        .rejects.toThrow(/cannot be verified.*status/i);
    });
  });

  describe('verifyBankDepositByBank', () => {
    it('should approve a deposit by bank', async () => {
      // Create prerequisites
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const schoolUsers = await db.insert(usersTable)
        .values({ ...testUser, school_id: schools[0].id })
        .returning()
        .execute();

      const bankUsers = await db.insert(usersTable)
        .values(testBankUser)
        .returning()
        .execute();

      const deposit = await createBankDeposit({ 
        ...testDepositInput, 
        school_id: schools[0].id 
      });

      // First approve by school
      await verifyBankDepositBySekolah(deposit.id, schoolUsers[0].id, 'approve');

      const result = await verifyBankDepositByBank(
        deposit.id, 
        bankUsers[0].id, 
        'approve'
      );

      expect(result.status).toEqual('verified');
      expect(result.verified_by_bank).toEqual(bankUsers[0].id);
      expect(result.rejection_reason).toBeNull();
    });

    it('should reject a deposit by bank', async () => {
      // Create prerequisites
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const schoolUsers = await db.insert(usersTable)
        .values({ ...testUser, school_id: schools[0].id })
        .returning()
        .execute();

      const bankUsers = await db.insert(usersTable)
        .values(testBankUser)
        .returning()
        .execute();

      const deposit = await createBankDeposit({ 
        ...testDepositInput, 
        school_id: schools[0].id 
      });

      // First approve by school
      await verifyBankDepositBySekolah(deposit.id, schoolUsers[0].id, 'approve');

      const result = await verifyBankDepositByBank(
        deposit.id, 
        bankUsers[0].id, 
        'reject',
        'Invalid bank account'
      );

      expect(result.status).toEqual('rejected');
      expect(result.verified_by_bank).toEqual(bankUsers[0].id);
      expect(result.rejection_reason).toEqual('Invalid bank account');
    });

    it('should throw error for wrong status', async () => {
      // Create prerequisites
      const schools = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const bankUsers = await db.insert(usersTable)
        .values(testBankUser)
        .returning()
        .execute();

      const deposit = await createBankDeposit({ 
        ...testDepositInput, 
        school_id: schools[0].id 
      });

      // Try to verify by bank without school verification first
      await expect(verifyBankDepositByBank(deposit.id, bankUsers[0].id, 'approve'))
        .rejects.toThrow(/cannot be verified.*bank.*status/i);
    });
  });
});