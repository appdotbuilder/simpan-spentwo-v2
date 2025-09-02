import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { schoolsTable, classesTable, studentsTable, studentHopesTable } from '../db/schema';
import { type CreateStudentHopeInput, type UpdateStudentHopeInput } from '../schema';
import {
  getStudentHopes,
  getStudentHope,
  createStudentHope,
  updateStudentHope,
  deleteStudentHope,
  markHopeAsAchieved
} from '../handlers/student_hope';
import { eq } from 'drizzle-orm';

// Test data setup
const testSchool = {
  name: 'Test School',
  address: 'Test Address',
  phone: '123456789',
  email: 'test@school.com',
  logo_url: null,
  description: null
};

const testClass = {
  name: 'Test Class 7A',
  grade: 7,
  wali_kelas_id: null
};

const testStudent = {
  name: 'Test Student',
  nisn: '1234567890',
  nis: '12345',
  phone: '081234567890',
  email: 'student@test.com',
  address: 'Student Address',
  parent_name: 'Parent Name',
  parent_phone: '081987654321'
};

const testHopeInput: CreateStudentHopeInput = {
  student_id: 0, // Will be set after creating student
  title: 'Buy a new laptop',
  description: 'I want to buy a laptop for my studies',
  target_amount: 5000000
};

describe('Student Hope Handlers', () => {
  let schoolId: number;
  let classId: number;
  let studentId: number;

  beforeEach(async () => {
    await createDB();

    // Create test school
    const schools = await db.insert(schoolsTable)
      .values(testSchool)
      .returning()
      .execute();
    schoolId = schools[0].id;

    // Create test class
    const classes = await db.insert(classesTable)
      .values({
        ...testClass,
        school_id: schoolId
      })
      .returning()
      .execute();
    classId = classes[0].id;

    // Create test student
    const students = await db.insert(studentsTable)
      .values({
        ...testStudent,
        class_id: classId
      })
      .returning()
      .execute();
    studentId = students[0].id;

    // Update test input with actual student ID
    testHopeInput.student_id = studentId;
  });

  afterEach(resetDB);

  describe('createStudentHope', () => {
    it('should create a student hope with all fields', async () => {
      const result = await createStudentHope(testHopeInput);

      expect(result.id).toBeDefined();
      expect(result.student_id).toEqual(studentId);
      expect(result.title).toEqual('Buy a new laptop');
      expect(result.description).toEqual('I want to buy a laptop for my studies');
      expect(result.target_amount).toEqual(5000000);
      expect(typeof result.target_amount).toBe('number');
      expect(result.is_achieved).toBe(false);
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should create a student hope with minimal fields', async () => {
      const minimalInput: CreateStudentHopeInput = {
        student_id: studentId,
        title: 'Simple Hope',
        description: null,
        target_amount: null
      };

      const result = await createStudentHope(minimalInput);

      expect(result.title).toEqual('Simple Hope');
      expect(result.description).toBeNull();
      expect(result.target_amount).toBeNull();
      expect(result.is_achieved).toBe(false);
    });

    it('should save hope to database', async () => {
      const result = await createStudentHope(testHopeInput);

      const hopes = await db.select()
        .from(studentHopesTable)
        .where(eq(studentHopesTable.id, result.id))
        .execute();

      expect(hopes).toHaveLength(1);
      expect(hopes[0].title).toEqual('Buy a new laptop');
      expect(hopes[0].student_id).toEqual(studentId);
      expect(parseFloat(hopes[0].target_amount!)).toEqual(5000000);
    });

    it('should throw error for non-existent student', async () => {
      const invalidInput: CreateStudentHopeInput = {
        student_id: 99999,
        title: 'Invalid Hope',
        description: null,
        target_amount: null
      };

      await expect(createStudentHope(invalidInput)).rejects.toThrow(/Student with id 99999 not found/i);
    });
  });

  describe('getStudentHope', () => {
    it('should get a specific student hope', async () => {
      const created = await createStudentHope(testHopeInput);
      const result = await getStudentHope(created.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(created.id);
      expect(result!.title).toEqual('Buy a new laptop');
      expect(result!.target_amount).toEqual(5000000);
      expect(typeof result!.target_amount).toBe('number');
    });

    it('should return null for non-existent hope', async () => {
      const result = await getStudentHope(99999);
      expect(result).toBeNull();
    });

    it('should handle hope with null target_amount', async () => {
      const hopeWithoutTarget: CreateStudentHopeInput = {
        student_id: studentId,
        title: 'Simple Hope',
        description: null,
        target_amount: null
      };

      const created = await createStudentHope(hopeWithoutTarget);
      const result = await getStudentHope(created.id);

      expect(result).not.toBeNull();
      expect(result!.target_amount).toBeNull();
    });
  });

  describe('getStudentHopes', () => {
    it('should get all hopes for a student', async () => {
      // Create multiple hopes for the student
      await createStudentHope(testHopeInput);
      await createStudentHope({
        student_id: studentId,
        title: 'Second Hope',
        description: 'Another aspiration',
        target_amount: 2000000
      });

      const results = await getStudentHopes(studentId);

      expect(results).toHaveLength(2);
      expect(results.some(h => h.title === 'Buy a new laptop')).toBe(true);
      expect(results.some(h => h.title === 'Second Hope')).toBe(true);
      
      // Check numeric conversion
      results.forEach(hope => {
        if (hope.target_amount !== null) {
          expect(typeof hope.target_amount).toBe('number');
        }
      });
    });

    it('should return empty array for student with no hopes', async () => {
      const results = await getStudentHopes(studentId);
      expect(results).toHaveLength(0);
    });

    it('should return empty array for non-existent student', async () => {
      const results = await getStudentHopes(99999);
      expect(results).toHaveLength(0);
    });
  });

  describe('updateStudentHope', () => {
    it('should update all fields of a student hope', async () => {
      const created = await createStudentHope(testHopeInput);

      const updateInput: UpdateStudentHopeInput = {
        id: created.id,
        title: 'Updated Laptop Goal',
        description: 'Updated description for laptop purchase',
        target_amount: 6000000,
        is_achieved: true
      };

      const result = await updateStudentHope(updateInput);

      expect(result.id).toEqual(created.id);
      expect(result.title).toEqual('Updated Laptop Goal');
      expect(result.description).toEqual('Updated description for laptop purchase');
      expect(result.target_amount).toEqual(6000000);
      expect(typeof result.target_amount).toBe('number');
      expect(result.is_achieved).toBe(true);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should update partial fields only', async () => {
      const created = await createStudentHope(testHopeInput);

      const updateInput: UpdateStudentHopeInput = {
        id: created.id,
        title: 'Partially Updated Title'
      };

      const result = await updateStudentHope(updateInput);

      expect(result.title).toEqual('Partially Updated Title');
      expect(result.description).toEqual(created.description); // Should remain unchanged
      expect(result.target_amount).toEqual(created.target_amount);
      expect(result.is_achieved).toBe(false); // Should remain unchanged
    });

    it('should update target_amount to null', async () => {
      const created = await createStudentHope(testHopeInput);

      const updateInput: UpdateStudentHopeInput = {
        id: created.id,
        target_amount: null
      };

      const result = await updateStudentHope(updateInput);

      expect(result.target_amount).toBeNull();
    });

    it('should save updated hope to database', async () => {
      const created = await createStudentHope(testHopeInput);

      const updateInput: UpdateStudentHopeInput = {
        id: created.id,
        title: 'Database Updated Title'
      };

      await updateStudentHope(updateInput);

      const hopes = await db.select()
        .from(studentHopesTable)
        .where(eq(studentHopesTable.id, created.id))
        .execute();

      expect(hopes).toHaveLength(1);
      expect(hopes[0].title).toEqual('Database Updated Title');
    });

    it('should throw error for non-existent hope', async () => {
      const updateInput: UpdateStudentHopeInput = {
        id: 99999,
        title: 'Non-existent Hope'
      };

      await expect(updateStudentHope(updateInput)).rejects.toThrow(/Student hope with id 99999 not found/i);
    });
  });

  describe('deleteStudentHope', () => {
    it('should delete an existing student hope', async () => {
      const created = await createStudentHope(testHopeInput);

      const result = await deleteStudentHope(created.id);

      expect(result.success).toBe(true);

      // Verify deletion from database
      const hopes = await db.select()
        .from(studentHopesTable)
        .where(eq(studentHopesTable.id, created.id))
        .execute();

      expect(hopes).toHaveLength(0);
    });

    it('should return false for non-existent hope', async () => {
      const result = await deleteStudentHope(99999);
      expect(result.success).toBe(false);
    });
  });

  describe('markHopeAsAchieved', () => {
    it('should mark hope as achieved', async () => {
      const created = await createStudentHope(testHopeInput);

      const result = await markHopeAsAchieved(created.id);

      expect(result.id).toEqual(created.id);
      expect(result.is_achieved).toBe(true);
      expect(result.updated_at).toBeInstanceOf(Date);
      expect(result.updated_at.getTime()).toBeGreaterThan(created.updated_at.getTime());
    });

    it('should save achieved status to database', async () => {
      const created = await createStudentHope(testHopeInput);

      await markHopeAsAchieved(created.id);

      const hopes = await db.select()
        .from(studentHopesTable)
        .where(eq(studentHopesTable.id, created.id))
        .execute();

      expect(hopes).toHaveLength(1);
      expect(hopes[0].is_achieved).toBe(true);
    });

    it('should preserve other fields when marking as achieved', async () => {
      const created = await createStudentHope(testHopeInput);

      const result = await markHopeAsAchieved(created.id);

      expect(result.title).toEqual(created.title);
      expect(result.description).toEqual(created.description);
      expect(result.target_amount).toEqual(created.target_amount);
      expect(result.student_id).toEqual(created.student_id);
    });

    it('should throw error for non-existent hope', async () => {
      await expect(markHopeAsAchieved(99999)).rejects.toThrow(/Student hope with id 99999 not found/i);
    });
  });
});