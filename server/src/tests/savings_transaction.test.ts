import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  savingsTransactionsTable, 
  studentsTable, 
  usersTable, 
  schoolsTable, 
  teachersTable,
  classesTable 
} from '../db/schema';
import { 
  type CreateSavingsTransactionInput, 
  type UpdateSavingsTransactionInput,
  type VerifySavingsTransactionInput 
} from '../schema';
import {
  getSavingsTransactions,
  getSavingsTransaction,
  createSavingsTransaction,
  updateSavingsTransaction,
  deleteSavingsTransaction,
  verifySavingsTransaction,
  getSavingsHistory
} from '../handlers/savings_transaction';
import { eq } from 'drizzle-orm';

// Test data setup
let testSchoolId: number;
let testTeacherId: number;
let testClassId: number;
let testStudentId: number;
let testUserId: number;
let testBankUserId: number;

const testCreateInput: CreateSavingsTransactionInput = {
  student_id: 0, // Will be set in beforeEach
  amount: 50000,
  payment_method: 'tunai',
  notes: 'Test savings transaction'
};

describe('savingsTransaction handlers', () => {
  beforeEach(async () => {
    await createDB();

    // Create test school
    const schools = await db.insert(schoolsTable)
      .values({
        name: 'Test School',
        address: 'Test Address'
      })
      .returning()
      .execute();
    testSchoolId = schools[0].id;

    // Create test teacher
    const teachers = await db.insert(teachersTable)
      .values({
        school_id: testSchoolId,
        name: 'Test Teacher'
      })
      .returning()
      .execute();
    testTeacherId = teachers[0].id;

    // Create test class
    const classes = await db.insert(classesTable)
      .values({
        school_id: testSchoolId,
        name: '7A',
        grade: 7,
        wali_kelas_id: testTeacherId
      })
      .returning()
      .execute();
    testClassId = classes[0].id;

    // Create test student
    const students = await db.insert(studentsTable)
      .values({
        class_id: testClassId,
        name: 'Test Student',
        balance: '100000.00'
      })
      .returning()
      .execute();
    testStudentId = students[0].id;

    // Create test users
    const users = await db.insert(usersTable)
      .values([
        {
          username: 'testuser',
          email: 'test@test.com',
          password_hash: 'hashed',
          role: 'wali_kelas',
          school_id: testSchoolId,
          teacher_id: testTeacherId
        },
        {
          username: 'bankuser',
          email: 'bank@test.com',
          password_hash: 'hashed',
          role: 'admin_bank'
        }
      ])
      .returning()
      .execute();
    testUserId = users[0].id;
    testBankUserId = users[1].id;

    // Update test input with actual student ID
    testCreateInput.student_id = testStudentId;
  });

  afterEach(resetDB);

  describe('createSavingsTransaction', () => {
    it('should create a savings transaction', async () => {
      const result = await createSavingsTransaction(testCreateInput, testUserId);

      expect(result.student_id).toEqual(testStudentId);
      expect(result.amount).toEqual(50000);
      expect(result.payment_method).toEqual('tunai');
      expect(result.status).toEqual('pending');
      expect(result.created_by).toEqual(testUserId);
      expect(result.notes).toEqual('Test savings transaction');
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(typeof result.amount).toBe('number');
    });

    it('should save transaction to database', async () => {
      const result = await createSavingsTransaction(testCreateInput, testUserId);

      const transactions = await db.select()
        .from(savingsTransactionsTable)
        .where(eq(savingsTransactionsTable.id, result.id))
        .execute();

      expect(transactions).toHaveLength(1);
      expect(transactions[0].student_id).toEqual(testStudentId);
      expect(parseFloat(transactions[0].amount)).toEqual(50000);
      expect(transactions[0].status).toEqual('pending');
    });

    it('should throw error for non-existent student', async () => {
      const invalidInput = { ...testCreateInput, student_id: 99999 };
      
      await expect(createSavingsTransaction(invalidInput, testUserId))
        .rejects.toThrow(/Student with ID 99999 not found/);
    });

    it('should throw error for non-existent creator', async () => {
      await expect(createSavingsTransaction(testCreateInput, 99999))
        .rejects.toThrow(/User with ID 99999 not found/);
    });
  });

  describe('getSavingsTransaction', () => {
    it('should get a savings transaction by ID', async () => {
      const created = await createSavingsTransaction(testCreateInput, testUserId);
      const result = await getSavingsTransaction(created.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(created.id);
      expect(result!.amount).toEqual(50000);
      expect(typeof result!.amount).toBe('number');
    });

    it('should return null for non-existent transaction', async () => {
      const result = await getSavingsTransaction(99999);
      expect(result).toBeNull();
    });
  });

  describe('getSavingsTransactions', () => {
    it('should get all transactions without filters', async () => {
      await createSavingsTransaction(testCreateInput, testUserId);
      await createSavingsTransaction({ ...testCreateInput, amount: 75000 }, testUserId);

      const result = await getSavingsTransactions();

      expect(result).toHaveLength(2);
      expect(result[0].amount).toEqual(75000); // Most recent first
      expect(result[1].amount).toEqual(50000);
      expect(typeof result[0].amount).toBe('number');
    });

    it('should filter by student ID', async () => {
      // Create another student for testing
      const otherStudent = await db.insert(studentsTable)
        .values({
          class_id: testClassId,
          name: 'Other Student'
        })
        .returning()
        .execute();

      await createSavingsTransaction(testCreateInput, testUserId);
      await createSavingsTransaction({ ...testCreateInput, student_id: otherStudent[0].id }, testUserId);

      const result = await getSavingsTransactions(testStudentId);

      expect(result).toHaveLength(1);
      expect(result[0].student_id).toEqual(testStudentId);
    });

    it('should filter by status', async () => {
      const transaction = await createSavingsTransaction(testCreateInput, testUserId);
      
      // Verify one transaction to change status
      await verifySavingsTransaction(
        { transaction_id: transaction.id, action: 'approve', rejection_reason: null }, 
        testUserId, 
        'sekolah'
      );

      await createSavingsTransaction({ ...testCreateInput, amount: 75000 }, testUserId);

      const pendingResults = await getSavingsTransactions(undefined, 'pending');
      const verifiedResults = await getSavingsTransactions(undefined, 'verified_sekolah');

      expect(pendingResults).toHaveLength(1);
      expect(verifiedResults).toHaveLength(1);
    });

    it('should filter by both student ID and status', async () => {
      const transaction = await createSavingsTransaction(testCreateInput, testUserId);
      await createSavingsTransaction({ ...testCreateInput, amount: 75000 }, testUserId);

      // Verify first transaction
      await verifySavingsTransaction(
        { transaction_id: transaction.id, action: 'approve', rejection_reason: null }, 
        testUserId, 
        'sekolah'
      );

      const result = await getSavingsTransactions(testStudentId, 'pending');

      expect(result).toHaveLength(1);
      expect(result[0].amount).toEqual(75000);
      expect(result[0].status).toEqual('pending');
    });
  });

  describe('updateSavingsTransaction', () => {
    it('should update a pending transaction', async () => {
      const created = await createSavingsTransaction(testCreateInput, testUserId);
      
      const updateInput: UpdateSavingsTransactionInput = {
        id: created.id,
        amount: 60000,
        payment_method: 'transfer',
        notes: 'Updated notes'
      };

      const result = await updateSavingsTransaction(updateInput);

      expect(result.amount).toEqual(60000);
      expect(result.payment_method).toEqual('transfer');
      expect(result.notes).toEqual('Updated notes');
      expect(typeof result.amount).toBe('number');
    });

    it('should throw error for non-existent transaction', async () => {
      const updateInput: UpdateSavingsTransactionInput = {
        id: 99999,
        amount: 60000
      };

      await expect(updateSavingsTransaction(updateInput))
        .rejects.toThrow(/Transaction with ID 99999 not found/);
    });

    it('should throw error for non-pending transaction', async () => {
      const created = await createSavingsTransaction(testCreateInput, testUserId);
      
      // Verify the transaction first
      await verifySavingsTransaction(
        { transaction_id: created.id, action: 'approve', rejection_reason: null }, 
        testUserId, 
        'sekolah'
      );

      const updateInput: UpdateSavingsTransactionInput = {
        id: created.id,
        amount: 60000
      };

      await expect(updateSavingsTransaction(updateInput))
        .rejects.toThrow(/Cannot update transaction that is not pending/);
    });
  });

  describe('deleteSavingsTransaction', () => {
    it('should delete a pending transaction', async () => {
      const created = await createSavingsTransaction(testCreateInput, testUserId);
      
      const result = await deleteSavingsTransaction(created.id);
      expect(result.success).toBe(true);

      // Verify transaction is deleted
      const check = await getSavingsTransaction(created.id);
      expect(check).toBeNull();
    });

    it('should throw error for non-existent transaction', async () => {
      await expect(deleteSavingsTransaction(99999))
        .rejects.toThrow(/Transaction with ID 99999 not found/);
    });

    it('should throw error for non-pending transaction', async () => {
      const created = await createSavingsTransaction(testCreateInput, testUserId);
      
      // Verify the transaction first
      await verifySavingsTransaction(
        { transaction_id: created.id, action: 'approve', rejection_reason: null }, 
        testUserId, 
        'sekolah'
      );

      await expect(deleteSavingsTransaction(created.id))
        .rejects.toThrow(/Cannot delete transaction that is not pending/);
    });
  });

  describe('verifySavingsTransaction', () => {
    it('should verify transaction by sekolah', async () => {
      const created = await createSavingsTransaction(testCreateInput, testUserId);
      
      const verifyInput: VerifySavingsTransactionInput = {
        transaction_id: created.id,
        action: 'approve',
        rejection_reason: null
      };

      const result = await verifySavingsTransaction(verifyInput, testUserId, 'sekolah');

      expect(result.status).toEqual('verified_sekolah');
      expect(result.verified_by_sekolah).toEqual(testUserId);
      expect(result.verified_sekolah_at).toBeInstanceOf(Date);
    });

    it('should verify transaction by bank and update student balance', async () => {
      const created = await createSavingsTransaction(testCreateInput, testUserId);
      
      // First verify by sekolah
      await verifySavingsTransaction(
        { transaction_id: created.id, action: 'approve', rejection_reason: null },
        testUserId,
        'sekolah'
      );

      // Get initial student balance
      const initialStudent = await db.select()
        .from(studentsTable)
        .where(eq(studentsTable.id, testStudentId))
        .execute();
      const initialBalance = parseFloat(initialStudent[0].balance);

      // Then verify by bank
      const result = await verifySavingsTransaction(
        { transaction_id: created.id, action: 'approve', rejection_reason: null },
        testBankUserId,
        'bank'
      );

      expect(result.status).toEqual('verified_bank');
      expect(result.verified_by_bank).toEqual(testBankUserId);
      expect(result.verified_bank_at).toBeInstanceOf(Date);

      // Check student balance was updated
      const updatedStudent = await db.select()
        .from(studentsTable)
        .where(eq(studentsTable.id, testStudentId))
        .execute();
      
      const newBalance = parseFloat(updatedStudent[0].balance);
      expect(newBalance).toEqual(initialBalance + 50000);
      expect(updatedStudent[0].savings_streak).toEqual(1);
    });

    it('should reject transaction', async () => {
      const created = await createSavingsTransaction(testCreateInput, testUserId);
      
      const verifyInput: VerifySavingsTransactionInput = {
        transaction_id: created.id,
        action: 'reject',
        rejection_reason: 'Invalid payment proof'
      };

      const result = await verifySavingsTransaction(verifyInput, testUserId, 'sekolah');

      expect(result.status).toEqual('rejected');
      expect(result.rejection_reason).toEqual('Invalid payment proof');
      expect(result.verified_by_sekolah).toEqual(testUserId);
    });

    it('should throw error for wrong verification stage', async () => {
      const created = await createSavingsTransaction(testCreateInput, testUserId);
      
      // Try to verify by bank without sekolah verification first
      await expect(verifySavingsTransaction(
        { transaction_id: created.id, action: 'approve', rejection_reason: null },
        testBankUserId,
        'bank'
      )).rejects.toThrow(/Transaction cannot be verified by bank at this stage/);
    });

    it('should throw error for non-existent transaction', async () => {
      await expect(verifySavingsTransaction(
        { transaction_id: 99999, action: 'approve', rejection_reason: null },
        testUserId,
        'sekolah'
      )).rejects.toThrow(/Transaction with ID 99999 not found/);
    });
  });

  describe('getSavingsHistory', () => {
    it('should get savings history for a student', async () => {
      await createSavingsTransaction(testCreateInput, testUserId);
      await createSavingsTransaction({ ...testCreateInput, amount: 75000 }, testUserId);

      const result = await getSavingsHistory(testStudentId);

      expect(result).toHaveLength(2);
      expect(result[0].amount).toEqual(75000); // Most recent first
      expect(result[1].amount).toEqual(50000);
      expect(typeof result[0].amount).toBe('number');
    });

    it('should throw error for non-existent student', async () => {
      await expect(getSavingsHistory(99999))
        .rejects.toThrow(/Student with ID 99999 not found/);
    });

    it('should return empty array for student with no transactions', async () => {
      // Create another student
      const newStudent = await db.insert(studentsTable)
        .values({
          class_id: testClassId,
          name: 'New Student'
        })
        .returning()
        .execute();

      const result = await getSavingsHistory(newStudent[0].id);
      expect(result).toHaveLength(0);
    });
  });
});