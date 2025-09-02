import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  schoolsTable, 
  teachersTable, 
  studentsTable, 
  savingsTransactionsTable, 
  classesTable,
  studentHopesTable,
  bankDepositsTable,
  usersTable
} from '../db/schema';
import { 
  getSuperAdminDashboard,
  getWaliKelasDashboard,
  getStudentDashboard,
  getAdminBankDashboard,
  getAdminSekolahDashboard
} from '../handlers/dashboard';

describe('Dashboard handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('getSuperAdminDashboard', () => {
    it('should return comprehensive statistics for super admin', async () => {
      // Create test data
      const [school] = await db.insert(schoolsTable).values({
        name: 'Test School',
        address: 'Test Address'
      }).returning().execute();

      const [teacher] = await db.insert(teachersTable).values({
        school_id: school.id,
        name: 'Test Teacher'
      }).returning().execute();

      const [classData] = await db.insert(classesTable).values({
        school_id: school.id,
        name: 'Class 7A',
        grade: 7,
        wali_kelas_id: teacher.id
      }).returning().execute();

      const [student] = await db.insert(studentsTable).values({
        class_id: classData.id,
        name: 'Test Student',
        balance: '1000.50'
      }).returning().execute();

      const [user] = await db.insert(usersTable).values({
        username: 'testuser',
        email: 'test@test.com',
        password_hash: 'hashedpassword',
        role: 'siswa',
        student_id: student.id
      }).returning().execute();

      // Create transactions
      await db.insert(savingsTransactionsTable).values([
        {
          student_id: student.id,
          amount: '50.00',
          payment_method: 'tunai',
          status: 'pending',
          created_by: user.id
        },
        {
          student_id: student.id,
          amount: '100.00',
          payment_method: 'transfer',
          status: 'verified_bank',
          created_by: user.id,
          transaction_date: new Date()
        }
      ]).execute();

      const result = await getSuperAdminDashboard();

      expect(result.total_schools).toEqual(1);
      expect(result.total_teachers).toEqual(1);
      expect(result.total_students).toEqual(1);
      expect(result.total_savings).toEqual(1000.50);
      expect(result.pending_transactions).toEqual(1);
      expect(Array.isArray(result.monthly_savings)).toBe(true);
    });

    it('should handle empty database correctly', async () => {
      const result = await getSuperAdminDashboard();

      expect(result.total_schools).toEqual(0);
      expect(result.total_teachers).toEqual(0);
      expect(result.total_students).toEqual(0);
      expect(result.total_savings).toEqual(0);
      expect(result.pending_transactions).toEqual(0);
      expect(result.monthly_savings).toEqual([]);
    });

    it('should calculate monthly savings correctly', async () => {
      // Create test data
      const [school] = await db.insert(schoolsTable).values({
        name: 'Test School',
        address: 'Test Address'
      }).returning().execute();

      const [teacher] = await db.insert(teachersTable).values({
        school_id: school.id,
        name: 'Test Teacher'
      }).returning().execute();

      const [classData] = await db.insert(classesTable).values({
        school_id: school.id,
        name: 'Class 7A',
        grade: 7,
        wali_kelas_id: teacher.id
      }).returning().execute();

      const [student] = await db.insert(studentsTable).values({
        class_id: classData.id,
        name: 'Test Student',
        balance: '500.00'
      }).returning().execute();

      const [user] = await db.insert(usersTable).values({
        username: 'testuser',
        email: 'test@test.com',
        password_hash: 'hashedpassword',
        role: 'siswa',
        student_id: student.id
      }).returning().execute();

      // Create transactions for current month
      const currentDate = new Date();
      await db.insert(savingsTransactionsTable).values([
        {
          student_id: student.id,
          amount: '100.00',
          payment_method: 'transfer',
          status: 'verified_bank',
          created_by: user.id,
          transaction_date: currentDate
        },
        {
          student_id: student.id,
          amount: '150.00',
          payment_method: 'tunai',
          status: 'verified_bank',
          created_by: user.id,
          transaction_date: currentDate
        }
      ]).execute();

      const result = await getSuperAdminDashboard();
      const currentMonth = currentDate.toISOString().substring(0, 7);
      const monthlyData = result.monthly_savings.find(m => m.month === currentMonth);

      expect(monthlyData).toBeDefined();
      expect(monthlyData!.amount).toEqual(250.00);
    });
  });

  describe('getWaliKelasDashboard', () => {
    it('should return class-specific statistics for wali kelas', async () => {
      // Create test data
      const [school] = await db.insert(schoolsTable).values({
        name: 'Test School',
        address: 'Test Address'
      }).returning().execute();

      const [teacher] = await db.insert(teachersTable).values({
        school_id: school.id,
        name: 'Test Teacher'
      }).returning().execute();

      const [classData] = await db.insert(classesTable).values({
        school_id: school.id,
        name: 'Class 7A',
        grade: 7,
        wali_kelas_id: teacher.id
      }).returning().execute();

      const [student1] = await db.insert(studentsTable).values({
        class_id: classData.id,
        name: 'Student 1',
        balance: '500.00'
      }).returning().execute();

      const [student2] = await db.insert(studentsTable).values({
        class_id: classData.id,
        name: 'Student 2',
        balance: '300.50'
      }).returning().execute();

      const result = await getWaliKelasDashboard(teacher.id);

      expect(result.class_info.id).toEqual(classData.id);
      expect(result.class_info.name).toEqual('Class 7A');
      expect(result.class_info.grade).toEqual(7);
      expect(result.total_students).toEqual(2);
      expect(result.class_total_savings).toEqual(800.50);
      expect(result.active_savers).toEqual(2);
      expect(Array.isArray(result.monthly_class_savings)).toBe(true);
    });

    it('should throw error when teacher has no class', async () => {
      // Create teacher without assigned class
      const [school] = await db.insert(schoolsTable).values({
        name: 'Test School',
        address: 'Test Address'
      }).returning().execute();

      const [teacher] = await db.insert(teachersTable).values({
        school_id: school.id,
        name: 'Test Teacher'
      }).returning().execute();

      await expect(getWaliKelasDashboard(teacher.id)).rejects.toThrow(/No class found/i);
    });

    it('should count active savers correctly', async () => {
      // Create test data
      const [school] = await db.insert(schoolsTable).values({
        name: 'Test School',
        address: 'Test Address'
      }).returning().execute();

      const [teacher] = await db.insert(teachersTable).values({
        school_id: school.id,
        name: 'Test Teacher'
      }).returning().execute();

      const [classData] = await db.insert(classesTable).values({
        school_id: school.id,
        name: 'Class 7A',
        grade: 7,
        wali_kelas_id: teacher.id
      }).returning().execute();

      // Create students with different balance amounts
      await db.insert(studentsTable).values([
        {
          class_id: classData.id,
          name: 'Student 1',
          balance: '100.00' // Active saver
        },
        {
          class_id: classData.id,
          name: 'Student 2',
          balance: '0.00' // Not active
        },
        {
          class_id: classData.id,
          name: 'Student 3',
          balance: '0.50' // Active saver
        }
      ]).execute();

      const result = await getWaliKelasDashboard(teacher.id);

      expect(result.total_students).toEqual(3);
      expect(result.active_savers).toEqual(2);
      expect(result.class_total_savings).toEqual(100.50);
    });
  });

  describe('getStudentDashboard', () => {
    it('should return personal savings data for student', async () => {
      // Create test data
      const [school] = await db.insert(schoolsTable).values({
        name: 'Test School',
        address: 'Test Address'
      }).returning().execute();

      const [teacher] = await db.insert(teachersTable).values({
        school_id: school.id,
        name: 'Test Teacher'
      }).returning().execute();

      const [classData] = await db.insert(classesTable).values({
        school_id: school.id,
        name: 'Class 7A',
        grade: 7,
        wali_kelas_id: teacher.id
      }).returning().execute();

      const [student] = await db.insert(studentsTable).values({
        class_id: classData.id,
        name: 'Test Student',
        balance: '750.25',
        savings_streak: 5
      }).returning().execute();

      const [user] = await db.insert(usersTable).values({
        username: 'testuser',
        email: 'test@test.com',
        password_hash: 'hashedpassword',
        role: 'siswa',
        student_id: student.id
      }).returning().execute();

      // Create transaction
      await db.insert(savingsTransactionsTable).values({
        student_id: student.id,
        amount: '50.00',
        payment_method: 'tunai',
        status: 'verified_bank',
        created_by: user.id
      }).execute();

      // Create hope
      await db.insert(studentHopesTable).values({
        student_id: student.id,
        title: 'Buy Laptop',
        description: 'Save for new laptop',
        target_amount: '5000000.00'
      }).execute();

      const result = await getStudentDashboard(student.id);

      expect(result.student_info.id).toEqual(student.id);
      expect(result.student_info.name).toEqual('Test Student');
      expect(typeof result.student_info.balance).toBe('number');
      expect(result.student_info.balance).toEqual(750.25);
      expect(result.recent_transactions).toHaveLength(1);
      expect(typeof result.recent_transactions[0].amount).toBe('number');
      expect(result.recent_transactions[0].amount).toEqual(50.00);
      expect(result.hopes).toHaveLength(1);
      expect(result.hopes[0].title).toEqual('Buy Laptop');
      expect(typeof result.hopes[0].target_amount).toBe('number');
      expect(result.hopes[0].target_amount).toEqual(5000000.00);
    });

    it('should throw error when student not found', async () => {
      await expect(getStudentDashboard(999)).rejects.toThrow(/Student not found/i);
    });

    it('should handle student with no transactions or hopes', async () => {
      // Create test data
      const [school] = await db.insert(schoolsTable).values({
        name: 'Test School',
        address: 'Test Address'
      }).returning().execute();

      const [teacher] = await db.insert(teachersTable).values({
        school_id: school.id,
        name: 'Test Teacher'
      }).returning().execute();

      const [classData] = await db.insert(classesTable).values({
        school_id: school.id,
        name: 'Class 7A',
        grade: 7,
        wali_kelas_id: teacher.id
      }).returning().execute();

      const [student] = await db.insert(studentsTable).values({
        class_id: classData.id,
        name: 'Test Student',
        balance: '0.00'
      }).returning().execute();

      const result = await getStudentDashboard(student.id);

      expect(result.student_info.balance).toEqual(0);
      expect(result.recent_transactions).toEqual([]);
      expect(result.hopes).toEqual([]);
      expect(result.monthly_savings).toEqual([]);
    });
  });

  describe('getAdminBankDashboard', () => {
    it('should return bank-related statistics', async () => {
      // Create test data
      const [school] = await db.insert(schoolsTable).values({
        name: 'Test School',
        address: 'Test Address'
      }).returning().execute();

      const [teacher] = await db.insert(teachersTable).values({
        school_id: school.id,
        name: 'Test Teacher'
      }).returning().execute();

      const [classData] = await db.insert(classesTable).values({
        school_id: school.id,
        name: 'Class 7A',
        grade: 7,
        wali_kelas_id: teacher.id
      }).returning().execute();

      const [student] = await db.insert(studentsTable).values({
        class_id: classData.id,
        name: 'Test Student',
        balance: '2500.75'
      }).returning().execute();

      const [user] = await db.insert(usersTable).values({
        username: 'testuser',
        email: 'test@test.com',
        password_hash: 'hashedpassword',
        role: 'siswa',
        student_id: student.id
      }).returning().execute();

      // Create transaction needing bank verification
      await db.insert(savingsTransactionsTable).values({
        student_id: student.id,
        amount: '100.00',
        payment_method: 'transfer',
        status: 'verified_sekolah',
        created_by: user.id
      }).execute();

      // Create bank deposit
      await db.insert(bankDepositsTable).values({
        school_id: school.id,
        total_amount: '1000.00',
        deposit_date: new Date(),
        status: 'verified'
      }).execute();

      const result = await getAdminBankDashboard();

      expect(result.total_managed_savings).toEqual(2500.75);
      expect(result.pending_verifications).toEqual(1);
      expect(result.recent_deposits).toHaveLength(1);
      expect(typeof result.recent_deposits[0].total_amount).toBe('number');
      expect(result.recent_deposits[0].total_amount).toEqual(1000.00);
      expect(Array.isArray(result.monthly_deposits)).toBe(true);
    });

    it('should handle empty database correctly', async () => {
      const result = await getAdminBankDashboard();

      expect(result.total_managed_savings).toEqual(0);
      expect(result.pending_verifications).toEqual(0);
      expect(result.recent_deposits).toEqual([]);
      expect(result.monthly_deposits).toEqual([]);
    });
  });

  describe('getAdminSekolahDashboard', () => {
    it('should return school-specific statistics', async () => {
      // Create test data
      const [school] = await db.insert(schoolsTable).values({
        name: 'Test School',
        address: 'Test Address'
      }).returning().execute();

      const [teacher] = await db.insert(teachersTable).values({
        school_id: school.id,
        name: 'Test Teacher'
      }).returning().execute();

      const [classData] = await db.insert(classesTable).values({
        school_id: school.id,
        name: 'Class 7A',
        grade: 7,
        wali_kelas_id: teacher.id
      }).returning().execute();

      const [student] = await db.insert(studentsTable).values({
        class_id: classData.id,
        name: 'Test Student',
        balance: '1500.00'
      }).returning().execute();

      const [user] = await db.insert(usersTable).values({
        username: 'testuser',
        email: 'test@test.com',
        password_hash: 'hashedpassword',
        role: 'siswa',
        student_id: student.id
      }).returning().execute();

      // Create pending transaction for this school
      await db.insert(savingsTransactionsTable).values({
        student_id: student.id,
        amount: '75.00',
        payment_method: 'tunai',
        status: 'pending',
        created_by: user.id
      }).execute();

      const result = await getAdminSekolahDashboard(school.id);

      expect(result.total_schools).toEqual(1);
      expect(result.total_teachers).toEqual(1);
      expect(result.total_students).toEqual(1);
      expect(result.total_savings).toEqual(1500.00);
      expect(result.pending_transactions).toEqual(1);
      expect(Array.isArray(result.monthly_savings)).toBe(true);
    });

    it('should filter data by school correctly', async () => {
      // Create two schools
      const [school1] = await db.insert(schoolsTable).values({
        name: 'School 1',
        address: 'Address 1'
      }).returning().execute();

      const [school2] = await db.insert(schoolsTable).values({
        name: 'School 2',
        address: 'Address 2'
      }).returning().execute();

      // Create teachers for both schools
      const [teacher1] = await db.insert(teachersTable).values({
        school_id: school1.id,
        name: 'Teacher 1'
      }).returning().execute();

      const [teacher2] = await db.insert(teachersTable).values({
        school_id: school2.id,
        name: 'Teacher 2'
      }).returning().execute();

      // Create classes for both schools
      const [class1] = await db.insert(classesTable).values({
        school_id: school1.id,
        name: 'Class 1A',
        grade: 7,
        wali_kelas_id: teacher1.id
      }).returning().execute();

      const [class2] = await db.insert(classesTable).values({
        school_id: school2.id,
        name: 'Class 2A',
        grade: 7,
        wali_kelas_id: teacher2.id
      }).returning().execute();

      // Create students for both schools
      await db.insert(studentsTable).values([
        {
          class_id: class1.id,
          name: 'Student 1',
          balance: '1000.00'
        },
        {
          class_id: class2.id,
          name: 'Student 2',
          balance: '2000.00'
        }
      ]).execute();

      // Get dashboard for school1 only
      const result = await getAdminSekolahDashboard(school1.id);

      expect(result.total_teachers).toEqual(1);
      expect(result.total_students).toEqual(1);
      expect(result.total_savings).toEqual(1000.00);
    });
  });
});