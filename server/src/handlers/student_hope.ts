import { db } from '../db';
import { studentHopesTable, studentsTable } from '../db/schema';
import { type StudentHope, type CreateStudentHopeInput, type UpdateStudentHopeInput } from '../schema';
import { eq } from 'drizzle-orm';

export async function getStudentHopes(studentId: number): Promise<StudentHope[]> {
  try {
    const results = await db.select()
      .from(studentHopesTable)
      .where(eq(studentHopesTable.student_id, studentId))
      .execute();

    return results.map(hope => ({
      ...hope,
      target_amount: hope.target_amount ? parseFloat(hope.target_amount) : null
    }));
  } catch (error) {
    console.error('Failed to fetch student hopes:', error);
    throw error;
  }
}

export async function getStudentHope(id: number): Promise<StudentHope | null> {
  try {
    const results = await db.select()
      .from(studentHopesTable)
      .where(eq(studentHopesTable.id, id))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const hope = results[0];
    return {
      ...hope,
      target_amount: hope.target_amount ? parseFloat(hope.target_amount) : null
    };
  } catch (error) {
    console.error('Failed to fetch student hope:', error);
    throw error;
  }
}

export async function createStudentHope(input: CreateStudentHopeInput): Promise<StudentHope> {
  try {
    // Verify student exists
    const students = await db.select()
      .from(studentsTable)
      .where(eq(studentsTable.id, input.student_id))
      .execute();

    if (students.length === 0) {
      throw new Error(`Student with id ${input.student_id} not found`);
    }

    const results = await db.insert(studentHopesTable)
      .values({
        student_id: input.student_id,
        title: input.title,
        description: input.description,
        target_amount: input.target_amount ? input.target_amount.toString() : null
      })
      .returning()
      .execute();

    const hope = results[0];
    return {
      ...hope,
      target_amount: hope.target_amount ? parseFloat(hope.target_amount) : null
    };
  } catch (error) {
    console.error('Failed to create student hope:', error);
    throw error;
  }
}

export async function updateStudentHope(input: UpdateStudentHopeInput): Promise<StudentHope> {
  try {
    // Check if hope exists
    const existingHopes = await db.select()
      .from(studentHopesTable)
      .where(eq(studentHopesTable.id, input.id))
      .execute();

    if (existingHopes.length === 0) {
      throw new Error(`Student hope with id ${input.id} not found`);
    }

    // Build update values object
    const updateValues: any = {
      updated_at: new Date()
    };

    if (input.title !== undefined) {
      updateValues.title = input.title;
    }
    if (input.description !== undefined) {
      updateValues.description = input.description;
    }
    if (input.target_amount !== undefined) {
      updateValues.target_amount = input.target_amount ? input.target_amount.toString() : null;
    }
    if (input.is_achieved !== undefined) {
      updateValues.is_achieved = input.is_achieved;
    }

    const results = await db.update(studentHopesTable)
      .set(updateValues)
      .where(eq(studentHopesTable.id, input.id))
      .returning()
      .execute();

    const hope = results[0];
    return {
      ...hope,
      target_amount: hope.target_amount ? parseFloat(hope.target_amount) : null
    };
  } catch (error) {
    console.error('Failed to update student hope:', error);
    throw error;
  }
}

export async function deleteStudentHope(id: number): Promise<{ success: boolean }> {
  try {
    const results = await db.delete(studentHopesTable)
      .where(eq(studentHopesTable.id, id))
      .returning()
      .execute();

    return { success: results.length > 0 };
  } catch (error) {
    console.error('Failed to delete student hope:', error);
    throw error;
  }
}

export async function markHopeAsAchieved(id: number): Promise<StudentHope> {
  try {
    // Check if hope exists
    const existingHopes = await db.select()
      .from(studentHopesTable)
      .where(eq(studentHopesTable.id, id))
      .execute();

    if (existingHopes.length === 0) {
      throw new Error(`Student hope with id ${id} not found`);
    }

    const results = await db.update(studentHopesTable)
      .set({
        is_achieved: true,
        updated_at: new Date()
      })
      .where(eq(studentHopesTable.id, id))
      .returning()
      .execute();

    const hope = results[0];
    return {
      ...hope,
      target_amount: hope.target_amount ? parseFloat(hope.target_amount) : null
    };
  } catch (error) {
    console.error('Failed to mark hope as achieved:', error);
    throw error;
  }
}