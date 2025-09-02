import { db } from '../db';
import { classesTable, schoolsTable, teachersTable } from '../db/schema';
import { type Class, type CreateClassInput, type UpdateClassInput } from '../schema';
import { eq, and } from 'drizzle-orm';
import { SQL } from 'drizzle-orm';

export async function getClasses(schoolId?: number): Promise<Class[]> {
  try {
    const results = schoolId !== undefined 
      ? await db.select()
          .from(classesTable)
          .where(eq(classesTable.school_id, schoolId))
          .execute()
      : await db.select()
          .from(classesTable)
          .execute();

    return results.map(classData => ({
      ...classData,
      wali_kelas_id: classData.wali_kelas_id
    }));
  } catch (error) {
    console.error('Failed to fetch classes:', error);
    throw error;
  }
}

export async function getClass(id: number): Promise<Class | null> {
  try {
    const results = await db.select()
      .from(classesTable)
      .where(eq(classesTable.id, id))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const classData = results[0];
    return {
      ...classData,
      wali_kelas_id: classData.wali_kelas_id
    };
  } catch (error) {
    console.error('Failed to fetch class:', error);
    throw error;
  }
}

export async function createClass(input: CreateClassInput): Promise<Class> {
  try {
    // Verify school exists
    const schoolExists = await db.select()
      .from(schoolsTable)
      .where(eq(schoolsTable.id, input.school_id))
      .execute();

    if (schoolExists.length === 0) {
      throw new Error(`School with id ${input.school_id} does not exist`);
    }

    // Verify teacher exists if provided
    if (input.wali_kelas_id !== null) {
      const teacherExists = await db.select()
        .from(teachersTable)
        .where(and(
          eq(teachersTable.id, input.wali_kelas_id),
          eq(teachersTable.school_id, input.school_id)
        ))
        .execute();

      if (teacherExists.length === 0) {
        throw new Error(`Teacher with id ${input.wali_kelas_id} does not exist in this school`);
      }
    }

    const result = await db.insert(classesTable)
      .values({
        school_id: input.school_id,
        name: input.name,
        grade: input.grade,
        wali_kelas_id: input.wali_kelas_id
      })
      .returning()
      .execute();

    const classData = result[0];
    return {
      ...classData,
      wali_kelas_id: classData.wali_kelas_id
    };
  } catch (error) {
    console.error('Class creation failed:', error);
    throw error;
  }
}

export async function updateClass(input: UpdateClassInput): Promise<Class> {
  try {
    // Verify class exists
    const existingClass = await getClass(input.id);
    if (!existingClass) {
      throw new Error(`Class with id ${input.id} does not exist`);
    }

    // Verify teacher exists if provided
    if (input.wali_kelas_id !== undefined && input.wali_kelas_id !== null) {
      const teacherExists = await db.select()
        .from(teachersTable)
        .where(and(
          eq(teachersTable.id, input.wali_kelas_id),
          eq(teachersTable.school_id, existingClass.school_id)
        ))
        .execute();

      if (teacherExists.length === 0) {
        throw new Error(`Teacher with id ${input.wali_kelas_id} does not exist in this school`);
      }
    }

    // Build update values, only include fields that are provided
    const updateValues: any = {
      updated_at: new Date()
    };

    if (input.name !== undefined) {
      updateValues.name = input.name;
    }
    if (input.grade !== undefined) {
      updateValues.grade = input.grade;
    }
    if (input.wali_kelas_id !== undefined) {
      updateValues.wali_kelas_id = input.wali_kelas_id;
    }

    const result = await db.update(classesTable)
      .set(updateValues)
      .where(eq(classesTable.id, input.id))
      .returning()
      .execute();

    const classData = result[0];
    return {
      ...classData,
      wali_kelas_id: classData.wali_kelas_id
    };
  } catch (error) {
    console.error('Class update failed:', error);
    throw error;
  }
}

export async function deleteClass(id: number): Promise<{ success: boolean }> {
  try {
    // Verify class exists
    const existingClass = await getClass(id);
    if (!existingClass) {
      throw new Error(`Class with id ${id} does not exist`);
    }

    await db.delete(classesTable)
      .where(eq(classesTable.id, id))
      .execute();

    return { success: true };
  } catch (error) {
    console.error('Class deletion failed:', error);
    throw error;
  }
}