import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { schoolsTable, teachersTable, classesTable, studentsTable } from '../db/schema';
import { type CreateClassInput, type UpdateClassInput } from '../schema';
import { getClasses, getClass, createClass, updateClass, deleteClass } from '../handlers/class';
import { eq } from 'drizzle-orm';

describe('Class Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create test school
  const createTestSchool = async () => {
    const result = await db.insert(schoolsTable)
      .values({
        name: 'Test School',
        address: '123 Test Street'
      })
      .returning()
      .execute();
    return result[0];
  };

  // Helper function to create test teacher
  const createTestTeacher = async (schoolId: number) => {
    const result = await db.insert(teachersTable)
      .values({
        school_id: schoolId,
        name: 'Test Teacher',
        nip: '12345'
      })
      .returning()
      .execute();
    return result[0];
  };

  // Helper function to create test class
  const createTestClass = async (schoolId: number, waliKelasId?: number) => {
    const result = await db.insert(classesTable)
      .values({
        school_id: schoolId,
        name: 'Test Class',
        grade: 7,
        wali_kelas_id: waliKelasId || null
      })
      .returning()
      .execute();
    return result[0];
  };

  describe('getClasses', () => {
    it('should return empty array when no classes exist', async () => {
      const result = await getClasses();
      expect(result).toEqual([]);
    });

    it('should return all classes', async () => {
      const school = await createTestSchool();
      const teacher = await createTestTeacher(school.id);
      await createTestClass(school.id, teacher.id);

      const result = await getClasses();
      expect(result).toHaveLength(1);
      expect(result[0].name).toEqual('Test Class');
      expect(result[0].school_id).toEqual(school.id);
      expect(result[0].grade).toEqual(7);
      expect(result[0].wali_kelas_id).toEqual(teacher.id);
    });

    it('should filter classes by school_id', async () => {
      const school1 = await createTestSchool();
      const school2 = await createTestSchool();
      
      await createTestClass(school1.id);
      await createTestClass(school2.id);

      const result = await getClasses(school1.id);
      expect(result).toHaveLength(1);
      expect(result[0].school_id).toEqual(school1.id);
    });

    it('should return empty array for non-existent school', async () => {
      const result = await getClasses(999);
      expect(result).toEqual([]);
    });
  });

  describe('getClass', () => {
    it('should return null for non-existent class', async () => {
      const result = await getClass(999);
      expect(result).toBeNull();
    });

    it('should return class by id', async () => {
      const school = await createTestSchool();
      const teacher = await createTestTeacher(school.id);
      const testClass = await createTestClass(school.id, teacher.id);

      const result = await getClass(testClass.id);
      expect(result).not.toBeNull();
      expect(result!.id).toEqual(testClass.id);
      expect(result!.name).toEqual('Test Class');
      expect(result!.school_id).toEqual(school.id);
      expect(result!.wali_kelas_id).toEqual(teacher.id);
      expect(result!.created_at).toBeInstanceOf(Date);
    });
  });

  describe('createClass', () => {
    it('should create class with valid input', async () => {
      const school = await createTestSchool();
      const teacher = await createTestTeacher(school.id);

      const input: CreateClassInput = {
        school_id: school.id,
        name: '7A',
        grade: 7,
        wali_kelas_id: teacher.id
      };

      const result = await createClass(input);

      expect(result.name).toEqual('7A');
      expect(result.school_id).toEqual(school.id);
      expect(result.grade).toEqual(7);
      expect(result.wali_kelas_id).toEqual(teacher.id);
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should create class without wali_kelas', async () => {
      const school = await createTestSchool();

      const input: CreateClassInput = {
        school_id: school.id,
        name: '7B',
        grade: 7,
        wali_kelas_id: null
      };

      const result = await createClass(input);

      expect(result.name).toEqual('7B');
      expect(result.wali_kelas_id).toBeNull();
    });

    it('should throw error for non-existent school', async () => {
      const input: CreateClassInput = {
        school_id: 999,
        name: 'Invalid Class',
        grade: 7,
        wali_kelas_id: null
      };

      await expect(createClass(input)).rejects.toThrow(/School with id 999 does not exist/i);
    });

    it('should throw error for non-existent teacher', async () => {
      const school = await createTestSchool();

      const input: CreateClassInput = {
        school_id: school.id,
        name: 'Invalid Class',
        grade: 7,
        wali_kelas_id: 999
      };

      await expect(createClass(input)).rejects.toThrow(/Teacher with id 999 does not exist/i);
    });

    it('should throw error for teacher from different school', async () => {
      const school1 = await createTestSchool();
      const school2 = await createTestSchool();
      const teacher = await createTestTeacher(school2.id);

      const input: CreateClassInput = {
        school_id: school1.id,
        name: 'Invalid Class',
        grade: 7,
        wali_kelas_id: teacher.id
      };

      await expect(createClass(input)).rejects.toThrow(/Teacher with id .* does not exist in this school/i);
    });

    it('should save class to database', async () => {
      const school = await createTestSchool();
      const input: CreateClassInput = {
        school_id: school.id,
        name: '8A',
        grade: 8,
        wali_kelas_id: null
      };

      const result = await createClass(input);

      const savedClass = await db.select()
        .from(classesTable)
        .where(eq(classesTable.id, result.id))
        .execute();

      expect(savedClass).toHaveLength(1);
      expect(savedClass[0].name).toEqual('8A');
      expect(savedClass[0].grade).toEqual(8);
    });
  });

  describe('updateClass', () => {
    it('should update class with valid input', async () => {
      const school = await createTestSchool();
      const teacher1 = await createTestTeacher(school.id);
      const teacher2 = await createTestTeacher(school.id);
      const testClass = await createTestClass(school.id, teacher1.id);

      const input: UpdateClassInput = {
        id: testClass.id,
        name: 'Updated Class',
        grade: 9,
        wali_kelas_id: teacher2.id
      };

      const result = await updateClass(input);

      expect(result.name).toEqual('Updated Class');
      expect(result.grade).toEqual(9);
      expect(result.wali_kelas_id).toEqual(teacher2.id);
      expect(result.updated_at.getTime()).toBeGreaterThan(testClass.updated_at.getTime());
    });

    it('should update only provided fields', async () => {
      const school = await createTestSchool();
      const testClass = await createTestClass(school.id);

      const input: UpdateClassInput = {
        id: testClass.id,
        name: 'Partially Updated'
      };

      const result = await updateClass(input);

      expect(result.name).toEqual('Partially Updated');
      expect(result.grade).toEqual(testClass.grade); // Unchanged
      expect(result.wali_kelas_id).toEqual(testClass.wali_kelas_id); // Unchanged
    });

    it('should set wali_kelas_id to null', async () => {
      const school = await createTestSchool();
      const teacher = await createTestTeacher(school.id);
      const testClass = await createTestClass(school.id, teacher.id);

      const input: UpdateClassInput = {
        id: testClass.id,
        wali_kelas_id: null
      };

      const result = await updateClass(input);

      expect(result.wali_kelas_id).toBeNull();
    });

    it('should throw error for non-existent class', async () => {
      const input: UpdateClassInput = {
        id: 999,
        name: 'Non-existent'
      };

      await expect(updateClass(input)).rejects.toThrow(/Class with id 999 does not exist/i);
    });

    it('should throw error for invalid teacher', async () => {
      const school = await createTestSchool();
      const testClass = await createTestClass(school.id);

      const input: UpdateClassInput = {
        id: testClass.id,
        wali_kelas_id: 999
      };

      await expect(updateClass(input)).rejects.toThrow(/Teacher with id 999 does not exist/i);
    });

    it('should save updates to database', async () => {
      const school = await createTestSchool();
      const testClass = await createTestClass(school.id);

      const input: UpdateClassInput = {
        id: testClass.id,
        name: 'Database Updated'
      };

      await updateClass(input);

      const savedClass = await db.select()
        .from(classesTable)
        .where(eq(classesTable.id, testClass.id))
        .execute();

      expect(savedClass[0].name).toEqual('Database Updated');
    });
  });

  describe('deleteClass', () => {
    it('should delete existing class', async () => {
      const school = await createTestSchool();
      const testClass = await createTestClass(school.id);

      const result = await deleteClass(testClass.id);
      expect(result.success).toBe(true);

      // Verify class is deleted
      const deletedClass = await getClass(testClass.id);
      expect(deletedClass).toBeNull();
    });

    it('should throw error for non-existent class', async () => {
      await expect(deleteClass(999)).rejects.toThrow(/Class with id 999 does not exist/i);
    });

    it('should cascade delete students', async () => {
      const school = await createTestSchool();
      const testClass = await createTestClass(school.id);

      // Create student in the class
      await db.insert(studentsTable)
        .values({
          class_id: testClass.id,
          name: 'Test Student'
        })
        .execute();

      // Delete class
      await deleteClass(testClass.id);

      // Verify students are also deleted (cascade)
      const students = await db.select()
        .from(studentsTable)
        .where(eq(studentsTable.class_id, testClass.id))
        .execute();

      expect(students).toHaveLength(0);
    });
  });
});