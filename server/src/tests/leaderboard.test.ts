import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  schoolsTable, 
  teachersTable, 
  classesTable, 
  studentsTable, 
  usersTable,
  savingsTransactionsTable 
} from '../db/schema';
import { 
  getLeaderboard,
  getTopStudents,
  getTopClasses,
  getStudentRanking,
  getClassRanking
} from '../handlers/leaderboard';

describe('Leaderboard Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('getTopStudents', () => {
    it('should return top students ordered by total savings', async () => {
      // Create test data
      const school = await db.insert(schoolsTable)
        .values({
          name: 'Test School',
          address: 'Test Address'
        })
        .returning()
        .execute();

      const class1 = await db.insert(classesTable)
        .values({
          school_id: school[0].id,
          name: 'Class 7A',
          grade: 7
        })
        .returning()
        .execute();

      const students = await db.insert(studentsTable)
        .values([
          {
            class_id: class1[0].id,
            name: 'Student A',
            savings_streak: 5
          },
          {
            class_id: class1[0].id,
            name: 'Student B',
            savings_streak: 3
          },
          {
            class_id: class1[0].id,
            name: 'Student C',
            savings_streak: 1
          }
        ])
        .returning()
        .execute();

      const user = await db.insert(usersTable)
        .values({
          username: 'testuser',
          email: 'test@example.com',
          password_hash: 'hashedpassword',
          role: 'admin_sekolah',
          school_id: school[0].id
        })
        .returning()
        .execute();

      // Create verified transactions with different amounts
      await db.insert(savingsTransactionsTable)
        .values([
          {
            student_id: students[0].id,
            amount: '100000.00', // Student A - highest savings
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          {
            student_id: students[1].id,
            amount: '50000.00', // Student B - medium savings
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          {
            student_id: students[2].id,
            amount: '25000.00', // Student C - lowest savings
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          }
        ])
        .execute();

      const result = await getTopStudents(10);

      expect(result).toHaveLength(3);
      expect(result[0].student.name).toEqual('Student A');
      expect(result[0].total_savings).toEqual(100000);
      expect(result[0].transaction_count).toEqual(1);
      expect(result[0].savings_streak).toEqual(5);

      expect(result[1].student.name).toEqual('Student B');
      expect(result[1].total_savings).toEqual(50000);

      expect(result[2].student.name).toEqual('Student C');
      expect(result[2].total_savings).toEqual(25000);
    });

    it('should filter by school when schoolId is provided', async () => {
      // Create two schools
      const schools = await db.insert(schoolsTable)
        .values([
          {
            name: 'School 1',
            address: 'Address 1'
          },
          {
            name: 'School 2',
            address: 'Address 2'
          }
        ])
        .returning()
        .execute();

      // Create classes for both schools
      const classes = await db.insert(classesTable)
        .values([
          {
            school_id: schools[0].id,
            name: 'Class 7A School 1',
            grade: 7
          },
          {
            school_id: schools[1].id,
            name: 'Class 7A School 2',
            grade: 7
          }
        ])
        .returning()
        .execute();

      // Create students in both schools
      const students = await db.insert(studentsTable)
        .values([
          {
            class_id: classes[0].id,
            name: 'Student School 1'
          },
          {
            class_id: classes[1].id,
            name: 'Student School 2'
          }
        ])
        .returning()
        .execute();

      const user = await db.insert(usersTable)
        .values({
          username: 'testuser',
          email: 'test@example.com',
          password_hash: 'hashedpassword',
          role: 'admin_sekolah',
          school_id: schools[0].id
        })
        .returning()
        .execute();

      // Create transactions for both students
      await db.insert(savingsTransactionsTable)
        .values([
          {
            student_id: students[0].id,
            amount: '50000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          {
            student_id: students[1].id,
            amount: '75000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          }
        ])
        .execute();

      // Filter by school 1
      const school1Result = await getTopStudents(10, schools[0].id);
      expect(school1Result).toHaveLength(1);
      expect(school1Result[0].student.name).toEqual('Student School 1');

      // Filter by school 2
      const school2Result = await getTopStudents(10, schools[1].id);
      expect(school2Result).toHaveLength(1);
      expect(school2Result[0].student.name).toEqual('Student School 2');
    });

    it('should only include verified_bank transactions', async () => {
      const school = await db.insert(schoolsTable)
        .values({
          name: 'Test School',
          address: 'Test Address'
        })
        .returning()
        .execute();

      const class1 = await db.insert(classesTable)
        .values({
          school_id: school[0].id,
          name: 'Class 7A',
          grade: 7
        })
        .returning()
        .execute();

      const student = await db.insert(studentsTable)
        .values({
          class_id: class1[0].id,
          name: 'Test Student'
        })
        .returning()
        .execute();

      const user = await db.insert(usersTable)
        .values({
          username: 'testuser',
          email: 'test@example.com',
          password_hash: 'hashedpassword',
          role: 'admin_sekolah',
          school_id: school[0].id
        })
        .returning()
        .execute();

      // Create transactions with different statuses
      await db.insert(savingsTransactionsTable)
        .values([
          {
            student_id: student[0].id,
            amount: '50000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          {
            student_id: student[0].id,
            amount: '30000.00',
            payment_method: 'tunai',
            status: 'pending',
            created_by: user[0].id
          },
          {
            student_id: student[0].id,
            amount: '20000.00',
            payment_method: 'tunai',
            status: 'rejected',
            created_by: user[0].id
          }
        ])
        .execute();

      const result = await getTopStudents(10);

      expect(result).toHaveLength(1);
      expect(result[0].total_savings).toEqual(50000); // Only verified_bank transaction
      expect(result[0].transaction_count).toEqual(1);
    });
  });

  describe('getTopClasses', () => {
    it('should return top classes ordered by total savings', async () => {
      const school = await db.insert(schoolsTable)
        .values({
          name: 'Test School',
          address: 'Test Address'
        })
        .returning()
        .execute();

      const classes = await db.insert(classesTable)
        .values([
          {
            school_id: school[0].id,
            name: 'Class 7A',
            grade: 7
          },
          {
            school_id: school[0].id,
            name: 'Class 7B',
            grade: 7
          }
        ])
        .returning()
        .execute();

      // Create students for each class
      const studentsClass1 = await db.insert(studentsTable)
        .values([
          { class_id: classes[0].id, name: 'Student A1' },
          { class_id: classes[0].id, name: 'Student A2' }
        ])
        .returning()
        .execute();

      const studentsClass2 = await db.insert(studentsTable)
        .values([
          { class_id: classes[1].id, name: 'Student B1' }
        ])
        .returning()
        .execute();

      const user = await db.insert(usersTable)
        .values({
          username: 'testuser',
          email: 'test@example.com',
          password_hash: 'hashedpassword',
          role: 'admin_sekolah',
          school_id: school[0].id
        })
        .returning()
        .execute();

      // Create transactions - Class A should have higher total
      await db.insert(savingsTransactionsTable)
        .values([
          {
            student_id: studentsClass1[0].id,
            amount: '60000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          {
            student_id: studentsClass1[1].id,
            amount: '40000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          {
            student_id: studentsClass2[0].id,
            amount: '50000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          }
        ])
        .execute();

      const result = await getTopClasses(10);

      expect(result).toHaveLength(2);
      expect(result[0].class.name).toEqual('Class 7A');
      expect(result[0].total_savings).toEqual(100000); // 60k + 40k
      expect(result[0].active_students).toEqual(2);
      expect(result[0].avg_savings_per_student).toEqual(50000); // 100k / 2 students

      expect(result[1].class.name).toEqual('Class 7B');
      expect(result[1].total_savings).toEqual(50000);
      expect(result[1].active_students).toEqual(1);
      expect(result[1].avg_savings_per_student).toEqual(50000); // 50k / 1 student
    });

    it('should handle classes with no savings transactions', async () => {
      const school = await db.insert(schoolsTable)
        .values({
          name: 'Test School',
          address: 'Test Address'
        })
        .returning()
        .execute();

      const class1 = await db.insert(classesTable)
        .values({
          school_id: school[0].id,
          name: 'Empty Class',
          grade: 7
        })
        .returning()
        .execute();

      // Create students but no transactions
      await db.insert(studentsTable)
        .values([
          { class_id: class1[0].id, name: 'Student 1' },
          { class_id: class1[0].id, name: 'Student 2' }
        ])
        .execute();

      const result = await getTopClasses(10);

      expect(result).toHaveLength(1);
      expect(result[0].class.name).toEqual('Empty Class');
      expect(result[0].total_savings).toEqual(0);
      expect(result[0].active_students).toEqual(0);
      expect(result[0].avg_savings_per_student).toEqual(0);
    });
  });

  describe('getStudentRanking', () => {
    it('should return correct rank and total students', async () => {
      const school = await db.insert(schoolsTable)
        .values({
          name: 'Test School',
          address: 'Test Address'
        })
        .returning()
        .execute();

      const class1 = await db.insert(classesTable)
        .values({
          school_id: school[0].id,
          name: 'Class 7A',
          grade: 7
        })
        .returning()
        .execute();

      const students = await db.insert(studentsTable)
        .values([
          { class_id: class1[0].id, name: 'Top Student', savings_streak: 10 },
          { class_id: class1[0].id, name: 'Middle Student', savings_streak: 5 },
          { class_id: class1[0].id, name: 'Bottom Student', savings_streak: 1 }
        ])
        .returning()
        .execute();

      const user = await db.insert(usersTable)
        .values({
          username: 'testuser',
          email: 'test@example.com',
          password_hash: 'hashedpassword',
          role: 'admin_sekolah',
          school_id: school[0].id
        })
        .returning()
        .execute();

      // Create transactions with different amounts
      await db.insert(savingsTransactionsTable)
        .values([
          {
            student_id: students[0].id,
            amount: '100000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          {
            student_id: students[1].id,
            amount: '50000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          {
            student_id: students[2].id,
            amount: '25000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          }
        ])
        .execute();

      const middleStudentRanking = await getStudentRanking(students[1].id);

      expect(middleStudentRanking.rank).toEqual(2);
      expect(middleStudentRanking.total_students).toEqual(3);

      const topStudentRanking = await getStudentRanking(students[0].id);
      expect(topStudentRanking.rank).toEqual(1);

      const bottomStudentRanking = await getStudentRanking(students[2].id);
      expect(bottomStudentRanking.rank).toEqual(3);
    });

    it('should return 0 rank for non-existent student', async () => {
      const result = await getStudentRanking(999);

      expect(result.rank).toEqual(0);
      expect(result.total_students).toEqual(0);
    });
  });

  describe('getClassRanking', () => {
    it('should return correct rank and total classes', async () => {
      const school = await db.insert(schoolsTable)
        .values({
          name: 'Test School',
          address: 'Test Address'
        })
        .returning()
        .execute();

      const classes = await db.insert(classesTable)
        .values([
          { school_id: school[0].id, name: 'Top Class', grade: 7 },
          { school_id: school[0].id, name: 'Middle Class', grade: 8 },
          { school_id: school[0].id, name: 'Bottom Class', grade: 9 }
        ])
        .returning()
        .execute();

      // Create students for each class
      const allStudents = [];
      for (const cls of classes) {
        const students = await db.insert(studentsTable)
          .values([
            { class_id: cls.id, name: `Student 1 - ${cls.name}` },
            { class_id: cls.id, name: `Student 2 - ${cls.name}` }
          ])
          .returning()
          .execute();
        allStudents.push(...students);
      }

      const user = await db.insert(usersTable)
        .values({
          username: 'testuser',
          email: 'test@example.com',
          password_hash: 'hashedpassword',
          role: 'admin_sekolah',
          school_id: school[0].id
        })
        .returning()
        .execute();

      // Create transactions with different totals per class
      await db.insert(savingsTransactionsTable)
        .values([
          // Top class - 150k total
          {
            student_id: allStudents[0].id,
            amount: '100000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          {
            student_id: allStudents[1].id,
            amount: '50000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          // Middle class - 80k total
          {
            student_id: allStudents[2].id,
            amount: '80000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          // Bottom class - 30k total
          {
            student_id: allStudents[4].id,
            amount: '30000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          }
        ])
        .execute();

      const middleClassRanking = await getClassRanking(classes[1].id);

      expect(middleClassRanking.rank).toEqual(2);
      expect(middleClassRanking.total_classes).toEqual(3);

      const topClassRanking = await getClassRanking(classes[0].id);
      expect(topClassRanking.rank).toEqual(1);

      const bottomClassRanking = await getClassRanking(classes[2].id);
      expect(bottomClassRanking.rank).toEqual(3);
    });
  });

  describe('getLeaderboard', () => {
    it('should return combined leaderboard data', async () => {
      const school = await db.insert(schoolsTable)
        .values({
          name: 'Test School',
          address: 'Test Address'
        })
        .returning()
        .execute();

      const class1 = await db.insert(classesTable)
        .values({
          school_id: school[0].id,
          name: 'Test Class',
          grade: 7
        })
        .returning()
        .execute();

      const student = await db.insert(studentsTable)
        .values({
          class_id: class1[0].id,
          name: 'Test Student'
        })
        .returning()
        .execute();

      const user = await db.insert(usersTable)
        .values({
          username: 'testuser',
          email: 'test@example.com',
          password_hash: 'hashedpassword',
          role: 'admin_sekolah',
          school_id: school[0].id
        })
        .returning()
        .execute();

      await db.insert(savingsTransactionsTable)
        .values({
          student_id: student[0].id,
          amount: '50000.00',
          payment_method: 'tunai',
          status: 'verified_bank',
          created_by: user[0].id
        })
        .execute();

      const result = await getLeaderboard();

      expect(result).toHaveProperty('top_students');
      expect(result).toHaveProperty('top_classes');
      expect(Array.isArray(result.top_students)).toBe(true);
      expect(Array.isArray(result.top_classes)).toBe(true);
      expect(result.top_students).toHaveLength(1);
      expect(result.top_classes).toHaveLength(1);

      expect(result.top_students[0].student.name).toEqual('Test Student');
      expect(result.top_students[0].total_savings).toEqual(50000);
      
      expect(result.top_classes[0].class.name).toEqual('Test Class');
      expect(result.top_classes[0].total_savings).toEqual(50000);
    });

    it('should filter by school when schoolId provided', async () => {
      const schools = await db.insert(schoolsTable)
        .values([
          { name: 'School 1', address: 'Address 1' },
          { name: 'School 2', address: 'Address 2' }
        ])
        .returning()
        .execute();

      const classes = await db.insert(classesTable)
        .values([
          { school_id: schools[0].id, name: 'Class S1', grade: 7 },
          { school_id: schools[1].id, name: 'Class S2', grade: 7 }
        ])
        .returning()
        .execute();

      const students = await db.insert(studentsTable)
        .values([
          { class_id: classes[0].id, name: 'Student S1' },
          { class_id: classes[1].id, name: 'Student S2' }
        ])
        .returning()
        .execute();

      const user = await db.insert(usersTable)
        .values({
          username: 'testuser',
          email: 'test@example.com',
          password_hash: 'hashedpassword',
          role: 'admin_sekolah',
          school_id: schools[0].id
        })
        .returning()
        .execute();

      await db.insert(savingsTransactionsTable)
        .values([
          {
            student_id: students[0].id,
            amount: '50000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          },
          {
            student_id: students[1].id,
            amount: '30000.00',
            payment_method: 'tunai',
            status: 'verified_bank',
            created_by: user[0].id
          }
        ])
        .execute();

      const school1Result = await getLeaderboard(schools[0].id);

      expect(school1Result.top_students).toHaveLength(1);
      expect(school1Result.top_students[0].student.name).toEqual('Student S1');
      expect(school1Result.top_classes).toHaveLength(1);
      expect(school1Result.top_classes[0].class.name).toEqual('Class S1');
    });
  });
});