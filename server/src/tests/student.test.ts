import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { schoolsTable, teachersTable, classesTable, studentsTable } from '../db/schema';
import { type CreateStudentInput, type UpdateStudentInput } from '../schema';
import { 
  getStudents, 
  getStudent, 
  searchStudents, 
  createStudent, 
  updateStudent, 
  deleteStudent 
} from '../handlers/student';
import { eq } from 'drizzle-orm';

// Test data
const testSchoolData = {
  name: 'Test School',
  address: 'Test Address',
  phone: '1234567890',
  email: 'test@school.com',
  logo_url: null,
  description: 'Test school'
};

const testTeacherData = {
  name: 'Test Teacher',
  nip: '123456789',
  phone: '0987654321',
  email: 'teacher@test.com',
  address: 'Teacher Address'
};

const testClassData = {
  name: '7A',
  grade: 7
};

const testStudentInput: CreateStudentInput = {
  class_id: 0, // Will be set dynamically
  name: 'Test Student',
  nisn: '1234567890',
  nis: '12345',
  phone: '0811111111',
  email: 'student@test.com',
  address: 'Student Address',
  parent_name: 'Parent Name',
  parent_phone: '0822222222'
};

describe('Student Handlers', () => {
  let schoolId: number;
  let teacherId: number;
  let classId: number;
  let secondClassId: number;

  beforeEach(async () => {
    await createDB();
    
    // Create test school
    const schoolResult = await db.insert(schoolsTable)
      .values(testSchoolData)
      .returning()
      .execute();
    schoolId = schoolResult[0].id;

    // Create test teacher
    const teacherResult = await db.insert(teachersTable)
      .values({
        ...testTeacherData,
        school_id: schoolId
      })
      .returning()
      .execute();
    teacherId = teacherResult[0].id;

    // Create test classes
    const classResult = await db.insert(classesTable)
      .values({
        ...testClassData,
        school_id: schoolId,
        wali_kelas_id: teacherId
      })
      .returning()
      .execute();
    classId = classResult[0].id;

    const secondClassResult = await db.insert(classesTable)
      .values({
        name: '7B',
        grade: 7,
        school_id: schoolId,
        wali_kelas_id: teacherId
      })
      .returning()
      .execute();
    secondClassId = secondClassResult[0].id;

    // Update test input with actual class ID
    testStudentInput.class_id = classId;
  });

  afterEach(resetDB);

  describe('createStudent', () => {
    it('should create a student successfully', async () => {
      const result = await createStudent(testStudentInput);

      expect(result.name).toEqual('Test Student');
      expect(result.class_id).toEqual(classId);
      expect(result.nisn).toEqual('1234567890');
      expect(result.nis).toEqual('12345');
      expect(result.phone).toEqual('0811111111');
      expect(result.email).toEqual('student@test.com');
      expect(result.address).toEqual('Student Address');
      expect(result.parent_name).toEqual('Parent Name');
      expect(result.parent_phone).toEqual('0822222222');
      expect(result.balance).toEqual(0);
      expect(result.savings_streak).toEqual(0);
      expect(result.last_savings_date).toBeNull();
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should save student to database', async () => {
      const result = await createStudent(testStudentInput);

      const students = await db.select()
        .from(studentsTable)
        .where(eq(studentsTable.id, result.id))
        .execute();

      expect(students).toHaveLength(1);
      expect(students[0].name).toEqual('Test Student');
      expect(students[0].class_id).toEqual(classId);
      expect(parseFloat(students[0].balance)).toEqual(0);
    });

    it('should handle nullable fields correctly', async () => {
      const minimalInput: CreateStudentInput = {
        class_id: classId,
        name: 'Minimal Student',
        nisn: null,
        nis: null,
        phone: null,
        email: null,
        address: null,
        parent_name: null,
        parent_phone: null
      };

      const result = await createStudent(minimalInput);

      expect(result.name).toEqual('Minimal Student');
      expect(result.nisn).toBeNull();
      expect(result.nis).toBeNull();
      expect(result.phone).toBeNull();
      expect(result.email).toBeNull();
      expect(result.address).toBeNull();
      expect(result.parent_name).toBeNull();
      expect(result.parent_phone).toBeNull();
    });

    it('should fail with invalid class_id', async () => {
      const invalidInput = {
        ...testStudentInput,
        class_id: 99999
      };

      await expect(createStudent(invalidInput)).rejects.toThrow(/violates foreign key constraint/i);
    });
  });

  describe('getStudent', () => {
    it('should get student by id', async () => {
      const created = await createStudent(testStudentInput);
      const result = await getStudent(created.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(created.id);
      expect(result!.name).toEqual('Test Student');
      expect(result!.class_id).toEqual(classId);
      expect(typeof result!.balance).toEqual('number');
    });

    it('should return null for non-existent student', async () => {
      const result = await getStudent(99999);
      expect(result).toBeNull();
    });
  });

  describe('getStudents', () => {
    it('should get all students when no classId provided', async () => {
      const student1 = await createStudent(testStudentInput);
      const student2 = await createStudent({
        ...testStudentInput,
        name: 'Second Student',
        class_id: secondClassId
      });

      const results = await getStudents();

      expect(results).toHaveLength(2);
      expect(results.map(s => s.id)).toContain(student1.id);
      expect(results.map(s => s.id)).toContain(student2.id);
      expect(results.every(s => typeof s.balance === 'number')).toBe(true);
    });

    it('should filter students by class when classId provided', async () => {
      const student1 = await createStudent(testStudentInput);
      await createStudent({
        ...testStudentInput,
        name: 'Second Student',
        class_id: secondClassId
      });

      const results = await getStudents(classId);

      expect(results).toHaveLength(1);
      expect(results[0].id).toEqual(student1.id);
      expect(results[0].class_id).toEqual(classId);
    });

    it('should return empty array when no students found', async () => {
      const results = await getStudents();
      expect(results).toHaveLength(0);
    });
  });

  describe('searchStudents', () => {
    beforeEach(async () => {
      // Create test students with different data
      await createStudent({
        ...testStudentInput,
        name: 'John Doe',
        nisn: '1111111111',
        nis: '11111'
      });
      await createStudent({
        ...testStudentInput,
        name: 'Jane Smith',
        nisn: '2222222222',
        nis: '22222',
        class_id: secondClassId
      });
      await createStudent({
        ...testStudentInput,
        name: 'Bob Johnson',
        nisn: '3333333333',
        nis: '33333'
      });
    });

    it('should search students by name', async () => {
      const results = await searchStudents('John');

      expect(results).toHaveLength(2); // John Doe and Bob Johnson
      expect(results.map(s => s.name)).toContain('John Doe');
      expect(results.map(s => s.name)).toContain('Bob Johnson');
    });

    it('should search students by NISN', async () => {
      const results = await searchStudents('2222222222');

      expect(results).toHaveLength(1);
      expect(results[0].name).toEqual('Jane Smith');
    });

    it('should search students by NIS', async () => {
      const results = await searchStudents('33333');

      expect(results).toHaveLength(1);
      expect(results[0].name).toEqual('Bob Johnson');
    });

    it('should filter search results by class', async () => {
      const results = await searchStudents('Jane', secondClassId);

      expect(results).toHaveLength(1); // Jane Smith is in secondClassId
      expect(results[0].name).toEqual('Jane Smith');
    });

    it('should return empty array when no matches found', async () => {
      const results = await searchStudents('NonExistent');
      expect(results).toHaveLength(0);
    });

    it('should be case insensitive', async () => {
      const results = await searchStudents('jane');

      expect(results).toHaveLength(1);
      expect(results[0].name).toEqual('Jane Smith');
    });
  });

  describe('updateStudent', () => {
    let studentId: number;

    beforeEach(async () => {
      const created = await createStudent(testStudentInput);
      studentId = created.id;
    });

    it('should update student successfully', async () => {
      const updateInput: UpdateStudentInput = {
        id: studentId,
        name: 'Updated Student',
        phone: '0899999999',
        email: 'updated@test.com'
      };

      const result = await updateStudent(updateInput);

      expect(result.id).toEqual(studentId);
      expect(result.name).toEqual('Updated Student');
      expect(result.phone).toEqual('0899999999');
      expect(result.email).toEqual('updated@test.com');
      expect(result.nisn).toEqual('1234567890'); // Unchanged
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should update only provided fields', async () => {
      const updateInput: UpdateStudentInput = {
        id: studentId,
        name: 'Partially Updated'
      };

      const result = await updateStudent(updateInput);

      expect(result.name).toEqual('Partially Updated');
      expect(result.phone).toEqual('0811111111'); // Should remain unchanged
      expect(result.email).toEqual('student@test.com'); // Should remain unchanged
    });

    it('should handle nullable field updates', async () => {
      const updateInput: UpdateStudentInput = {
        id: studentId,
        phone: null,
        parent_name: null
      };

      const result = await updateStudent(updateInput);

      expect(result.phone).toBeNull();
      expect(result.parent_name).toBeNull();
      expect(result.name).toEqual('Test Student'); // Should remain unchanged
    });

    it('should fail with non-existent student id', async () => {
      const updateInput: UpdateStudentInput = {
        id: 99999,
        name: 'Non-existent'
      };

      await expect(updateStudent(updateInput)).rejects.toThrow(/not found/i);
    });
  });

  describe('deleteStudent', () => {
    let studentId: number;

    beforeEach(async () => {
      const created = await createStudent(testStudentInput);
      studentId = created.id;
    });

    it('should delete student successfully', async () => {
      const result = await deleteStudent(studentId);

      expect(result.success).toBe(true);

      // Verify student is deleted
      const deletedStudent = await getStudent(studentId);
      expect(deletedStudent).toBeNull();
    });

    it('should fail with non-existent student id', async () => {
      await expect(deleteStudent(99999)).rejects.toThrow(/not found/i);
    });

    it('should remove student from database', async () => {
      await deleteStudent(studentId);

      const students = await db.select()
        .from(studentsTable)
        .where(eq(studentsTable.id, studentId))
        .execute();

      expect(students).toHaveLength(0);
    });
  });
});