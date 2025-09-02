import { db } from '../db';
import { teachersTable, schoolsTable } from '../db/schema';
import { type Teacher, type CreateTeacherInput, type UpdateTeacherInput } from '../schema';
import { eq } from 'drizzle-orm';

export async function getTeachers(schoolId?: number): Promise<Teacher[]> {
  try {
    const baseQuery = db.select().from(teachersTable);
    
    const query = schoolId !== undefined 
      ? baseQuery.where(eq(teachersTable.school_id, schoolId))
      : baseQuery;
    
    const results = await query.execute();
    
    return results.map(teacher => ({
      ...teacher,
      // No numeric conversions needed - all fields are text, integer, or timestamp
    }));
  } catch (error) {
    console.error('Failed to fetch teachers:', error);
    throw error;
  }
}

export async function getTeacher(id: number): Promise<Teacher | null> {
  try {
    const results = await db.select()
      .from(teachersTable)
      .where(eq(teachersTable.id, id))
      .execute();
    
    if (results.length === 0) {
      return null;
    }
    
    return results[0];
  } catch (error) {
    console.error('Failed to fetch teacher:', error);
    throw error;
  }
}

export async function createTeacher(input: CreateTeacherInput): Promise<Teacher> {
  try {
    // Verify school exists
    const school = await db.select()
      .from(schoolsTable)
      .where(eq(schoolsTable.id, input.school_id))
      .execute();
    
    if (school.length === 0) {
      throw new Error('School not found');
    }
    
    // Insert teacher record
    const result = await db.insert(teachersTable)
      .values({
        school_id: input.school_id,
        name: input.name,
        nip: input.nip,
        phone: input.phone,
        email: input.email,
        address: input.address
      })
      .returning()
      .execute();
    
    return result[0];
  } catch (error) {
    console.error('Teacher creation failed:', error);
    throw error;
  }
}

export async function updateTeacher(input: UpdateTeacherInput): Promise<Teacher> {
  try {
    // Build update values object excluding undefined fields
    const updateValues: Partial<typeof teachersTable.$inferInsert> = {};
    
    if (input.name !== undefined) updateValues.name = input.name;
    if (input.nip !== undefined) updateValues.nip = input.nip;
    if (input.phone !== undefined) updateValues.phone = input.phone;
    if (input.email !== undefined) updateValues.email = input.email;
    if (input.address !== undefined) updateValues.address = input.address;
    
    // Only proceed if there are fields to update
    if (Object.keys(updateValues).length === 0) {
      // No fields to update, just return current record
      const current = await getTeacher(input.id);
      if (!current) {
        throw new Error('Teacher not found');
      }
      return current;
    }
    
    updateValues.updated_at = new Date();
    
    const result = await db.update(teachersTable)
      .set(updateValues)
      .where(eq(teachersTable.id, input.id))
      .returning()
      .execute();
    
    if (result.length === 0) {
      throw new Error('Teacher not found');
    }
    
    return result[0];
  } catch (error) {
    console.error('Teacher update failed:', error);
    throw error;
  }
}

export async function deleteTeacher(id: number): Promise<{ success: boolean }> {
  try {
    const result = await db.delete(teachersTable)
      .where(eq(teachersTable.id, id))
      .returning({ id: teachersTable.id })
      .execute();
    
    if (result.length === 0) {
      throw new Error('Teacher not found');
    }
    
    return { success: true };
  } catch (error) {
    console.error('Teacher deletion failed:', error);
    throw error;
  }
}