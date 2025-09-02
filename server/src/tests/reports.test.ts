import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  schoolsTable, 
  teachersTable, 
  classesTable, 
  studentsTable, 
  savingsTransactionsTable,
  studentHopesTable,
  bankDepositsTable,
  usersTable
} from '../db/schema';
import { 
  generateClassReport, 
  generateSchoolReport, 
  generateBankReport, 
  generateStudentReport 
} from '../handlers/reports';

// Test data setup
const createTestData = async () => {
  // Create school
  const schoolResult = await db.insert(schoolsTable)
    .values({
      name: 'Test School',
      address: 'Test Address',
      phone: '123456789',
      email: 'test@school.com'
    })
    .returning()
    .execute();
  
  const school = schoolResult[0];

  // Create teacher
  const teacherResult = await db.insert(teachersTable)
    .values({
      school_id: school.id,
      name: 'Test Teacher',
      nip: '123456'
    })
    .returning()
    .execute();

  const teacher = teacherResult[0];

  // Create class
  const classResult = await db.insert(classesTable)
    .values({
      school_id: school.id,
      name: 'VII A',
      grade: 7,
      wali_kelas_id: teacher.id
    })
    .returning()
    .execute();

  const classItem = classResult[0];

  // Create user for transaction creation
  const userResult = await db.insert(usersTable)
    .values({
      username: 'testuser',
      email: 'test@user.com',
      password_hash: 'hashedpassword',
      role: 'wali_kelas',
      school_id: school.id,
      teacher_id: teacher.id
    })
    .returning()
    .execute();

  const user = userResult[0];

  // Create students
  const student1Result = await db.insert(studentsTable)
    .values({
      class_id: classItem.id,
      name: 'Student One',
      nisn: '001',
      balance: '50000.00'
    })
    .returning()
    .execute();

  const student2Result = await db.insert(studentsTable)
    .values({
      class_id: classItem.id,
      name: 'Student Two',
      nisn: '002',
      balance: '75000.00'
    })
    .returning()
    .execute();

  const student1 = student1Result[0];
  const student2 = student2Result[0];

  // Create savings transactions
  const baseDate = new Date('2024-01-15');
  await db.insert(savingsTransactionsTable)
    .values([
      {
        student_id: student1.id,
        amount: '10000.00',
        payment_method: 'tunai',
        status: 'verified_bank',
        created_by: user.id,
        transaction_date: baseDate
      },
      {
        student_id: student1.id,
        amount: '15000.00',
        payment_method: 'transfer',
        status: 'verified_bank',
        created_by: user.id,
        transaction_date: new Date('2024-02-15')
      },
      {
        student_id: student2.id,
        amount: '25000.00',
        payment_method: 'tunai',
        status: 'verified_bank',
        created_by: user.id,
        transaction_date: baseDate
      },
      {
        student_id: student2.id,
        amount: '30000.00',
        payment_method: 'e_wallet',
        status: 'pending',
        created_by: user.id,
        transaction_date: new Date('2024-03-15')
      }
    ])
    .execute();

  // Create student hopes
  await db.insert(studentHopesTable)
    .values([
      {
        student_id: student1.id,
        title: 'Buy a laptop',
        description: 'For online learning',
        target_amount: '5000000.00'
      },
      {
        student_id: student2.id,
        title: 'Save for college',
        target_amount: '10000000.00',
        is_achieved: false
      }
    ])
    .execute();

  // Create bank deposit
  await db.insert(bankDepositsTable)
    .values({
      school_id: school.id,
      total_amount: '100000.00',
      deposit_date: new Date('2024-02-01'),
      status: 'verified',
      notes: 'Monthly deposit'
    })
    .execute();

  return {
    school,
    teacher,
    class: classItem,
    user,
    student1,
    student2
  };
};

describe('Reports Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('generateClassReport', () => {
    it('should generate class report successfully', async () => {
      const testData = await createTestData();
      
      const result = await generateClassReport(testData.class.id);

      expect(result.filename).toMatch(/class_report_\d+_\d{4}-\d{2}-\d{2}\.pdf/);
      expect(result.data).toBeDefined();
      expect(result.data.class_info).toBeDefined();
      expect(result.data.class_info.name).toBe('VII A');
      expect(result.data.class_info.school.name).toBe('Test School');
      expect(result.data.statistics.total_students).toBe(2);
      expect(result.data.statistics.active_students).toBe(2);
      expect(result.data.statistics.total_savings).toBe(80000); // 25000 + 55000
      expect(result.data.student_summaries).toHaveLength(2);
      expect(result.data.recent_transactions.length).toBeGreaterThan(0);
      expect(result.data.generated_at).toBeInstanceOf(Date);
    });

    it('should generate class report with date filters', async () => {
      const testData = await createTestData();
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');
      
      const result = await generateClassReport(testData.class.id, startDate, endDate);

      expect(result.data.period.start_date).toEqual(startDate);
      expect(result.data.period.end_date).toEqual(endDate);
      // Should only include January transactions (35000 total)
      expect(result.data.statistics.total_savings).toBe(35000);
    });

    it('should handle non-existent class', async () => {
      await createTestData();
      
      await expect(generateClassReport(999)).rejects.toThrow(/Class with ID 999 not found/);
    });

    it('should handle class with no students', async () => {
      const testData = await createTestData();
      
      // Create empty class
      const emptyClassResult = await db.insert(classesTable)
        .values({
          school_id: testData.school.id,
          name: 'Empty Class',
          grade: 8
        })
        .returning()
        .execute();

      const result = await generateClassReport(emptyClassResult[0].id);

      expect(result.data.statistics.total_students).toBe(0);
      expect(result.data.statistics.active_students).toBe(0);
      expect(result.data.statistics.total_savings).toBe(0);
      expect(result.data.student_summaries).toHaveLength(0);
    });
  });

  describe('generateSchoolReport', () => {
    it('should generate school report successfully', async () => {
      const testData = await createTestData();
      
      const result = await generateSchoolReport(testData.school.id);

      expect(result.filename).toMatch(/school_report_\d+_\d{4}-\d{2}-\d{2}\.pdf/);
      expect(result.data).toBeDefined();
      expect(result.data.school_info.name).toBe('Test School');
      expect(result.data.statistics.total_classes).toBe(1);
      expect(result.data.statistics.total_students).toBe(2);
      expect(result.data.statistics.total_savings).toBe(80000);
      expect(result.data.class_summaries).toHaveLength(1);
      expect(result.data.top_students.length).toBeGreaterThan(0);
      expect(result.data.recent_deposits).toHaveLength(1);
      expect(result.data.generated_at).toBeInstanceOf(Date);
    });

    it('should generate school report with date filters', async () => {
      const testData = await createTestData();
      const startDate = new Date('2024-02-01');
      const endDate = new Date('2024-02-28');
      
      const result = await generateSchoolReport(testData.school.id, startDate, endDate);

      expect(result.data.period.start_date).toEqual(startDate);
      expect(result.data.period.end_date).toEqual(endDate);
      // Should only include February transactions (15000 total)
      expect(result.data.statistics.total_savings).toBe(15000);
    });

    it('should handle non-existent school', async () => {
      await createTestData();
      
      await expect(generateSchoolReport(999)).rejects.toThrow(/School with ID 999 not found/);
    });

    it('should handle school with no classes', async () => {
      // Create school without classes
      const schoolResult = await db.insert(schoolsTable)
        .values({
          name: 'Empty School',
          address: 'Empty Address'
        })
        .returning()
        .execute();

      const result = await generateSchoolReport(schoolResult[0].id);

      expect(result.data.statistics.total_classes).toBe(0);
      expect(result.data.statistics.total_students).toBe(0);
      expect(result.data.statistics.total_savings).toBe(0);
      expect(result.data.class_summaries).toHaveLength(0);
    });
  });

  describe('generateBankReport', () => {
    it('should generate bank report successfully', async () => {
      await createTestData();
      
      const result = await generateBankReport();

      expect(result.filename).toMatch(/bank_report_\d{4}-\d{2}-\d{2}\.pdf/);
      expect(result.data).toBeDefined();
      expect(result.data.system_statistics.total_schools).toBe(1);
      expect(result.data.system_statistics.total_transactions).toBe(4);
      expect(result.data.system_statistics.total_savings).toBe(80000);
      expect(result.data.system_statistics.pending_transactions).toBe(1);
      expect(result.data.system_statistics.verified_transactions).toBe(3);
      expect(result.data.school_breakdown).toHaveLength(1);
      expect(result.data.generated_at).toBeInstanceOf(Date);
    });

    it('should generate bank report with date filters', async () => {
      await createTestData();
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');
      
      const result = await generateBankReport(startDate, endDate);

      expect(result.data.period.start_date).toEqual(startDate);
      expect(result.data.period.end_date).toEqual(endDate);
      // Should only include January transactions
      expect(result.data.system_statistics.total_savings).toBe(35000);
      expect(result.data.system_statistics.total_transactions).toBe(2);
    });

    it('should handle system with no data', async () => {
      const result = await generateBankReport();

      expect(result.data.system_statistics.total_schools).toBe(0);
      expect(result.data.system_statistics.total_transactions).toBe(0);
      expect(result.data.system_statistics.total_savings).toBe(0);
      expect(result.data.school_breakdown).toHaveLength(0);
    });

    it('should include pending transactions for bank verification', async () => {
      const testData = await createTestData();
      
      // Create additional transaction that needs bank verification
      await db.insert(savingsTransactionsTable)
        .values({
          student_id: testData.student1.id,
          amount: '20000.00',
          payment_method: 'transfer',
          status: 'verified_sekolah',
          created_by: testData.user.id
        })
        .execute();

      const result = await generateBankReport();

      expect(result.data.pending_transactions.length).toBeGreaterThan(0);
      expect(result.data.pending_transactions[0].transaction.status).toBe('verified_sekolah');
    });
  });

  describe('generateStudentReport', () => {
    it('should generate student report successfully', async () => {
      const testData = await createTestData();
      
      const result = await generateStudentReport(testData.student1.id);

      expect(result.filename).toMatch(/student_report_\d+_\d{4}-\d{2}-\d{2}\.pdf/);
      expect(result.data).toBeDefined();
      expect(result.data.student_info.student.name).toBe('Student One');
      expect(result.data.student_info.class.name).toBe('VII A');
      expect(result.data.student_info.school.name).toBe('Test School');
      expect(result.data.statistics.transaction_count).toBe(2);
      expect(result.data.statistics.total_savings).toBe(25000);
      expect(result.data.statistics.current_balance).toBe(50000);
      expect(result.data.transactions).toHaveLength(2);
      expect(result.data.hopes).toHaveLength(1);
      expect(result.data.balance_progression.length).toBeGreaterThan(0);
      expect(result.data.monthly_breakdown.length).toBeGreaterThan(0);
      expect(result.data.generated_at).toBeInstanceOf(Date);
    });

    it('should generate student report with date filters', async () => {
      const testData = await createTestData();
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');
      
      const result = await generateStudentReport(testData.student1.id, startDate, endDate);

      expect(result.data.period.start_date).toEqual(startDate);
      expect(result.data.period.end_date).toEqual(endDate);
      // Should only include January transaction (10000)
      expect(result.data.statistics.total_savings).toBe(10000);
      expect(result.data.statistics.transaction_count).toBe(1);
    });

    it('should handle non-existent student', async () => {
      await createTestData();
      
      await expect(generateStudentReport(999)).rejects.toThrow(/Student with ID 999 not found/);
    });

    it('should calculate goal progress correctly', async () => {
      const testData = await createTestData();
      
      const result = await generateStudentReport(testData.student1.id);

      expect(result.data.goal_progress.total_target_amount).toBe(5000000);
      expect(result.data.goal_progress.progress_percentage).toBe(1); // 50000 / 5000000 * 100 = 1%
      expect(result.data.goal_progress.achieved_goals).toBe(0);
      expect(result.data.goal_progress.active_goals).toBe(1);
    });

    it('should handle student with no transactions', async () => {
      const testData = await createTestData();
      
      // Create student with no transactions
      const studentResult = await db.insert(studentsTable)
        .values({
          class_id: testData.class.id,
          name: 'New Student',
          nisn: '003',
          balance: '0.00'
        })
        .returning()
        .execute();

      const result = await generateStudentReport(studentResult[0].id);

      expect(result.data.statistics.transaction_count).toBe(0);
      expect(result.data.statistics.total_savings).toBe(0);
      expect(result.data.statistics.average_transaction).toBe(0);
      expect(result.data.transactions).toHaveLength(0);
      expect(result.data.balance_progression).toHaveLength(0);
      expect(result.data.monthly_breakdown).toHaveLength(0);
    });

    it('should calculate balance progression correctly', async () => {
      const testData = await createTestData();
      
      const result = await generateStudentReport(testData.student1.id);

      expect(result.data.balance_progression).toHaveLength(2);
      // First transaction: 10000
      expect(result.data.balance_progression[0].running_balance).toBe(10000);
      // Second transaction: 10000 + 15000 = 25000
      expect(result.data.balance_progression[1].running_balance).toBe(25000);
    });

    it('should group transactions by month correctly', async () => {
      const testData = await createTestData();
      
      const result = await generateStudentReport(testData.student1.id);

      expect(result.data.monthly_breakdown.length).toBeGreaterThan(0);
      const janBreakdown = result.data.monthly_breakdown.find((m: any) => m.month === '2024-01');
      const febBreakdown = result.data.monthly_breakdown.find((m: any) => m.month === '2024-02');
      
      expect(janBreakdown?.amount).toBe(10000);
      expect(janBreakdown?.transaction_count).toBe(1);
      expect(febBreakdown?.amount).toBe(15000);
      expect(febBreakdown?.transaction_count).toBe(1);
    });
  });
});