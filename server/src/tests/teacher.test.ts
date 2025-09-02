import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { schoolsTable, teachersTable } from '../db/schema';
import { type CreateTeacherInput, type UpdateTeacherInput } from '../schema';
import { getTeachers, getTeacher, createTeacher, updateTeacher, deleteTeacher } from '../handlers/teacher';
import { eq } from 'drizzle-orm';

// Test data
const testSchool = {
  name: 'Test School',
  address: '123 Test St',
  phone: '123456789',
  email: 'test@school.edu',
  logo_url: null,
  description: 'A test school'
};

const testTeacherInput: CreateTeacherInput = {
  school_id: 1, // Will be set after school creation
  name: 'John Doe',
  nip: '123456789',
  phone: '987654321',
  email: 'john.doe@school.edu',
  address: '456 Teacher Ave'
};

const testTeacherInput2: CreateTeacherInput = {
  school_id: 1,
  name: 'Jane Smith',
  nip: '987654321',
  phone: '123456789',
  email: 'jane.smith@school.edu',
  address: '789 Educator St'
};

describe('teacher handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createTeacher', () => {
    it('should create a teacher', async () => {
      // Create prerequisite school
      const school = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const input = { ...testTeacherInput, school_id: school[0].id };
      const result = await createTeacher(input);

      expect(result.name).toEqual('John Doe');
      expect(result.nip).toEqual('123456789');
      expect(result.phone).toEqual('987654321');
      expect(result.email).toEqual('john.doe@school.edu');
      expect(result.address).toEqual('456 Teacher Ave');
      expect(result.school_id).toEqual(school[0].id);
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should save teacher to database', async () => {
      // Create prerequisite school
      const school = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const input = { ...testTeacherInput, school_id: school[0].id };
      const result = await createTeacher(input);

      const teachers = await db.select()
        .from(teachersTable)
        .where(eq(teachersTable.id, result.id))
        .execute();

      expect(teachers).toHaveLength(1);
      expect(teachers[0].name).toEqual('John Doe');
      expect(teachers[0].school_id).toEqual(school[0].id);
      expect(teachers[0].created_at).toBeInstanceOf(Date);
    });

    it('should handle nullable fields correctly', async () => {
      // Create prerequisite school
      const school = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const input: CreateTeacherInput = {
        school_id: school[0].id,
        name: 'Minimal Teacher',
        nip: null,
        phone: null,
        email: null,
        address: null
      };
      
      const result = await createTeacher(input);

      expect(result.name).toEqual('Minimal Teacher');
      expect(result.nip).toBeNull();
      expect(result.phone).toBeNull();
      expect(result.email).toBeNull();
      expect(result.address).toBeNull();
    });

    it('should throw error for non-existent school', async () => {
      const input = { ...testTeacherInput, school_id: 999 };
      
      await expect(createTeacher(input)).rejects.toThrow(/school not found/i);
    });
  });

  describe('getTeacher', () => {
    it('should return teacher by id', async () => {
      // Create prerequisite school and teacher
      const school = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const input = { ...testTeacherInput, school_id: school[0].id };
      const created = await createTeacher(input);
      
      const result = await getTeacher(created.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(created.id);
      expect(result!.name).toEqual('John Doe');
      expect(result!.school_id).toEqual(school[0].id);
    });

    it('should return null for non-existent teacher', async () => {
      const result = await getTeacher(999);
      expect(result).toBeNull();
    });
  });

  describe('getTeachers', () => {
    it('should return all teachers when no school filter', async () => {
      // Create prerequisite school
      const school = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      // Create multiple teachers
      const input1 = { ...testTeacherInput, school_id: school[0].id };
      const input2 = { ...testTeacherInput2, school_id: school[0].id };
      
      await createTeacher(input1);
      await createTeacher(input2);

      const result = await getTeachers();

      expect(result).toHaveLength(2);
      expect(result.map(t => t.name)).toContain('John Doe');
      expect(result.map(t => t.name)).toContain('Jane Smith');
    });

    it('should filter teachers by school_id', async () => {
      // Create two schools
      const school1 = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const school2 = await db.insert(schoolsTable)
        .values({ ...testSchool, name: 'Second School' })
        .returning()
        .execute();
      
      // Create teachers for different schools
      await createTeacher({ ...testTeacherInput, school_id: school1[0].id });
      await createTeacher({ ...testTeacherInput2, school_id: school2[0].id });

      const result = await getTeachers(school1[0].id);

      expect(result).toHaveLength(1);
      expect(result[0].name).toEqual('John Doe');
      expect(result[0].school_id).toEqual(school1[0].id);
    });

    it('should return empty array for school with no teachers', async () => {
      // Create school but no teachers
      const school = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();

      const result = await getTeachers(school[0].id);

      expect(result).toHaveLength(0);
    });
  });

  describe('updateTeacher', () => {
    it('should update teacher fields', async () => {
      // Create prerequisite school and teacher
      const school = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const input = { ...testTeacherInput, school_id: school[0].id };
      const created = await createTeacher(input);

      const updateInput: UpdateTeacherInput = {
        id: created.id,
        name: 'Updated Name',
        phone: '999888777'
      };

      const result = await updateTeacher(updateInput);

      expect(result.name).toEqual('Updated Name');
      expect(result.phone).toEqual('999888777');
      expect(result.email).toEqual('john.doe@school.edu'); // Unchanged
      expect(result.updated_at).toBeInstanceOf(Date);
      expect(result.updated_at.getTime()).toBeGreaterThan(created.updated_at.getTime());
    });

    it('should handle nullable field updates', async () => {
      // Create prerequisite school and teacher
      const school = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const input = { ...testTeacherInput, school_id: school[0].id };
      const created = await createTeacher(input);

      const updateInput: UpdateTeacherInput = {
        id: created.id,
        phone: null,
        address: null
      };

      const result = await updateTeacher(updateInput);

      expect(result.phone).toBeNull();
      expect(result.address).toBeNull();
      expect(result.name).toEqual('John Doe'); // Unchanged
    });

    it('should persist updates to database', async () => {
      // Create prerequisite school and teacher
      const school = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const input = { ...testTeacherInput, school_id: school[0].id };
      const created = await createTeacher(input);

      await updateTeacher({
        id: created.id,
        name: 'Database Updated Name'
      });

      const fromDb = await db.select()
        .from(teachersTable)
        .where(eq(teachersTable.id, created.id))
        .execute();

      expect(fromDb[0].name).toEqual('Database Updated Name');
    });

    it('should return current record when no fields to update', async () => {
      // Create prerequisite school and teacher
      const school = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const input = { ...testTeacherInput, school_id: school[0].id };
      const created = await createTeacher(input);

      const updateInput: UpdateTeacherInput = {
        id: created.id
        // No fields to update
      };

      const result = await updateTeacher(updateInput);

      expect(result.id).toEqual(created.id);
      expect(result.name).toEqual(created.name);
    });

    it('should throw error for non-existent teacher', async () => {
      const updateInput: UpdateTeacherInput = {
        id: 999,
        name: 'Does not exist'
      };

      await expect(updateTeacher(updateInput)).rejects.toThrow(/teacher not found/i);
    });
  });

  describe('deleteTeacher', () => {
    it('should delete teacher successfully', async () => {
      // Create prerequisite school and teacher
      const school = await db.insert(schoolsTable)
        .values(testSchool)
        .returning()
        .execute();
      
      const input = { ...testTeacherInput, school_id: school[0].id };
      const created = await createTeacher(input);

      const result = await deleteTeacher(created.id);

      expect(result.success).toBe(true);

      // Verify deletion from database
      const teachers = await db.select()
        .from(teachersTable)
        .where(eq(teachersTable.id, created.id))
        .execute();

      expect(teachers).toHaveLength(0);
    });

    it('should throw error for non-existent teacher', async () => {
      await expect(deleteTeacher(999)).rejects.toThrow(/teacher not found/i);
    });
  });
});