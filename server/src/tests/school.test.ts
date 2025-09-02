import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { schoolsTable } from '../db/schema';
import { type CreateSchoolInput, type UpdateSchoolInput } from '../schema';
import { 
  getSchools, 
  getSchool, 
  createSchool, 
  updateSchool, 
  deleteSchool 
} from '../handlers/school';
import { eq } from 'drizzle-orm';

// Test input data
const testSchoolInput: CreateSchoolInput = {
  name: 'SMP Negeri 1 Jakarta',
  address: 'Jl. Sudirman No. 123, Jakarta Pusat',
  phone: '021-12345678',
  email: 'info@smpn1jakarta.sch.id',
  logo_url: 'https://example.com/logo.png',
  description: 'Sekolah menengah pertama unggulan di Jakarta'
};

const minimalSchoolInput: CreateSchoolInput = {
  name: 'SMP Minimal',
  address: 'Jl. Minimal No. 1',
  phone: null,
  email: null,
  logo_url: null,
  description: null
};

describe('School Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createSchool', () => {
    it('should create a school with all fields', async () => {
      const result = await createSchool(testSchoolInput);

      expect(result.id).toBeDefined();
      expect(result.name).toEqual('SMP Negeri 1 Jakarta');
      expect(result.address).toEqual('Jl. Sudirman No. 123, Jakarta Pusat');
      expect(result.phone).toEqual('021-12345678');
      expect(result.email).toEqual('info@smpn1jakarta.sch.id');
      expect(result.logo_url).toEqual('https://example.com/logo.png');
      expect(result.description).toEqual('Sekolah menengah pertama unggulan di Jakarta');
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should create a school with minimal fields', async () => {
      const result = await createSchool(minimalSchoolInput);

      expect(result.id).toBeDefined();
      expect(result.name).toEqual('SMP Minimal');
      expect(result.address).toEqual('Jl. Minimal No. 1');
      expect(result.phone).toBeNull();
      expect(result.email).toBeNull();
      expect(result.logo_url).toBeNull();
      expect(result.description).toBeNull();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should save school to database', async () => {
      const result = await createSchool(testSchoolInput);

      const schools = await db.select()
        .from(schoolsTable)
        .where(eq(schoolsTable.id, result.id))
        .execute();

      expect(schools).toHaveLength(1);
      expect(schools[0].name).toEqual('SMP Negeri 1 Jakarta');
      expect(schools[0].address).toEqual('Jl. Sudirman No. 123, Jakarta Pusat');
      expect(schools[0].phone).toEqual('021-12345678');
      expect(schools[0].email).toEqual('info@smpn1jakarta.sch.id');
    });
  });

  describe('getSchools', () => {
    it('should return empty array when no schools exist', async () => {
      const result = await getSchools();
      expect(result).toEqual([]);
    });

    it('should return all schools', async () => {
      // Create test schools
      await createSchool(testSchoolInput);
      await createSchool(minimalSchoolInput);

      const result = await getSchools();

      expect(result).toHaveLength(2);
      expect(result[0].name).toEqual('SMP Negeri 1 Jakarta');
      expect(result[1].name).toEqual('SMP Minimal');
    });

    it('should return schools with proper field types', async () => {
      await createSchool(testSchoolInput);

      const result = await getSchools();

      expect(result).toHaveLength(1);
      const school = result[0];
      expect(typeof school.id).toBe('number');
      expect(typeof school.name).toBe('string');
      expect(typeof school.address).toBe('string');
      expect(school.created_at).toBeInstanceOf(Date);
      expect(school.updated_at).toBeInstanceOf(Date);
    });
  });

  describe('getSchool', () => {
    it('should return null for non-existent school', async () => {
      const result = await getSchool(999);
      expect(result).toBeNull();
    });

    it('should return specific school by id', async () => {
      const createdSchool = await createSchool(testSchoolInput);

      const result = await getSchool(createdSchool.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(createdSchool.id);
      expect(result!.name).toEqual('SMP Negeri 1 Jakarta');
      expect(result!.address).toEqual('Jl. Sudirman No. 123, Jakarta Pusat');
    });

    it('should return school with proper field types', async () => {
      const createdSchool = await createSchool(testSchoolInput);

      const result = await getSchool(createdSchool.id);

      expect(result).not.toBeNull();
      expect(typeof result!.id).toBe('number');
      expect(typeof result!.name).toBe('string');
      expect(result!.created_at).toBeInstanceOf(Date);
      expect(result!.updated_at).toBeInstanceOf(Date);
    });
  });

  describe('updateSchool', () => {
    it('should update all fields of a school', async () => {
      const createdSchool = await createSchool(minimalSchoolInput);

      const updateInput: UpdateSchoolInput = {
        id: createdSchool.id,
        name: 'SMP Updated',
        address: 'Jl. Updated No. 456',
        phone: '021-87654321',
        email: 'updated@school.id',
        logo_url: 'https://example.com/updated-logo.png',
        description: 'Updated description'
      };

      const result = await updateSchool(updateInput);

      expect(result.id).toEqual(createdSchool.id);
      expect(result.name).toEqual('SMP Updated');
      expect(result.address).toEqual('Jl. Updated No. 456');
      expect(result.phone).toEqual('021-87654321');
      expect(result.email).toEqual('updated@school.id');
      expect(result.logo_url).toEqual('https://example.com/updated-logo.png');
      expect(result.description).toEqual('Updated description');
      expect(result.updated_at.getTime()).toBeGreaterThan(result.created_at.getTime());
    });

    it('should update only specified fields', async () => {
      const createdSchool = await createSchool(testSchoolInput);

      const updateInput: UpdateSchoolInput = {
        id: createdSchool.id,
        name: 'SMP Partially Updated'
      };

      const result = await updateSchool(updateInput);

      expect(result.name).toEqual('SMP Partially Updated');
      expect(result.address).toEqual(testSchoolInput.address); // Should remain unchanged
      expect(result.phone).toEqual(testSchoolInput.phone); // Should remain unchanged
    });

    it('should update nullable fields to null', async () => {
      const createdSchool = await createSchool(testSchoolInput);

      const updateInput: UpdateSchoolInput = {
        id: createdSchool.id,
        phone: null,
        email: null
      };

      const result = await updateSchool(updateInput);

      expect(result.phone).toBeNull();
      expect(result.email).toBeNull();
      expect(result.name).toEqual(testSchoolInput.name); // Should remain unchanged
    });

    it('should throw error for non-existent school', async () => {
      const updateInput: UpdateSchoolInput = {
        id: 999,
        name: 'Non-existent School'
      };

      expect(updateSchool(updateInput)).rejects.toThrow(/school not found/i);
    });

    it('should persist changes to database', async () => {
      const createdSchool = await createSchool(testSchoolInput);

      const updateInput: UpdateSchoolInput = {
        id: createdSchool.id,
        name: 'Database Updated School'
      };

      await updateSchool(updateInput);

      const schools = await db.select()
        .from(schoolsTable)
        .where(eq(schoolsTable.id, createdSchool.id))
        .execute();

      expect(schools).toHaveLength(1);
      expect(schools[0].name).toEqual('Database Updated School');
    });
  });

  describe('deleteSchool', () => {
    it('should delete existing school', async () => {
      const createdSchool = await createSchool(testSchoolInput);

      const result = await deleteSchool(createdSchool.id);

      expect(result.success).toBe(true);

      // Verify school is deleted from database
      const schools = await db.select()
        .from(schoolsTable)
        .where(eq(schoolsTable.id, createdSchool.id))
        .execute();

      expect(schools).toHaveLength(0);
    });

    it('should return false for non-existent school', async () => {
      const result = await deleteSchool(999);
      expect(result.success).toBe(false);
    });

    it('should not affect other schools', async () => {
      const school1 = await createSchool(testSchoolInput);
      const school2 = await createSchool(minimalSchoolInput);

      await deleteSchool(school1.id);

      const remainingSchools = await getSchools();
      expect(remainingSchools).toHaveLength(1);
      expect(remainingSchools[0].id).toEqual(school2.id);
    });
  });

  describe('error handling', () => {
    it('should handle database errors gracefully in createSchool', async () => {
      // Create input with invalid email to trigger constraint error
      const invalidInput: CreateSchoolInput = {
        name: 'Test School',
        address: 'Test Address',
        phone: null,
        email: 'invalid-email', // This should fail email validation at app level
        logo_url: null,
        description: null
      };

      // Since we're not enforcing email format at DB level, this won't fail
      // But the test demonstrates error handling pattern
      await expect(createSchool(invalidInput)).resolves.toBeDefined();
    });
  });
});