import { db } from '../db';
import { studentsTable } from '../db/schema';
import { type Student, type CreateStudentInput, type UpdateStudentInput } from '../schema';
import { eq, or, like, and, sql, SQL } from 'drizzle-orm';

export async function getStudents(classId?: number): Promise<Student[]> {
  try {
    const baseQuery = db.select().from(studentsTable);
    
    const results = classId !== undefined 
      ? await baseQuery.where(eq(studentsTable.class_id, classId)).execute()
      : await baseQuery.execute();
    
    return results.map(student => ({
      ...student,
      balance: parseFloat(student.balance)
    }));
  } catch (error) {
    console.error('Failed to get students:', error);
    throw error;
  }
}

export async function getStudent(id: number): Promise<Student | null> {
  try {
    const results = await db.select()
      .from(studentsTable)
      .where(eq(studentsTable.id, id))
      .execute();
    
    if (results.length === 0) {
      return null;
    }
    
    const student = results[0];
    return {
      ...student,
      balance: parseFloat(student.balance)
    };
  } catch (error) {
    console.error('Failed to get student:', error);
    throw error;
  }
}

export async function searchStudents(query: string, classId?: number): Promise<Student[]> {
  try {
    const baseQuery = db.select().from(studentsTable);
    
    const conditions: SQL<unknown>[] = [];
    
    // Add search conditions for name, NISN, or NIS (case insensitive)
    const searchPattern = `%${query.toLowerCase()}%`;
    conditions.push(
      or(
        like(sql`LOWER(${studentsTable.name})`, searchPattern),
        like(sql`LOWER(${studentsTable.nisn})`, searchPattern),
        like(sql`LOWER(${studentsTable.nis})`, searchPattern)
      )!
    );
    
    // Add class filter if provided
    if (classId !== undefined) {
      conditions.push(eq(studentsTable.class_id, classId));
    }
    
    // Apply all conditions
    const finalQuery = conditions.length === 1 
      ? baseQuery.where(conditions[0])
      : baseQuery.where(and(...conditions));
    
    const results = await finalQuery.execute();
    
    return results.map(student => ({
      ...student,
      balance: parseFloat(student.balance)
    }));
  } catch (error) {
    console.error('Failed to search students:', error);
    throw error;
  }
}

export async function createStudent(input: CreateStudentInput): Promise<Student> {
  try {
    const result = await db.insert(studentsTable)
      .values({
        class_id: input.class_id,
        name: input.name,
        nisn: input.nisn,
        nis: input.nis,
        phone: input.phone,
        email: input.email,
        address: input.address,
        parent_name: input.parent_name,
        parent_phone: input.parent_phone,
        balance: '0.00', // Convert number to string for numeric column
        savings_streak: 0,
        last_savings_date: null
      })
      .returning()
      .execute();
    
    const student = result[0];
    return {
      ...student,
      balance: parseFloat(student.balance)
    };
  } catch (error) {
    console.error('Failed to create student:', error);
    throw error;
  }
}

export async function updateStudent(input: UpdateStudentInput): Promise<Student> {
  try {
    // Build update object with only provided fields
    const updateData: Partial<typeof studentsTable.$inferInsert> = {};
    
    if (input.name !== undefined) updateData.name = input.name;
    if (input.nisn !== undefined) updateData.nisn = input.nisn;
    if (input.nis !== undefined) updateData.nis = input.nis;
    if (input.phone !== undefined) updateData.phone = input.phone;
    if (input.email !== undefined) updateData.email = input.email;
    if (input.address !== undefined) updateData.address = input.address;
    if (input.parent_name !== undefined) updateData.parent_name = input.parent_name;
    if (input.parent_phone !== undefined) updateData.parent_phone = input.parent_phone;
    
    // Always update the updated_at timestamp - remove this line as it causes type issues
    
    const result = await db.update(studentsTable)
      .set(updateData)
      .where(eq(studentsTable.id, input.id))
      .returning()
      .execute();
    
    if (result.length === 0) {
      throw new Error(`Student with id ${input.id} not found`);
    }
    
    const student = result[0];
    return {
      ...student,
      balance: parseFloat(student.balance)
    };
  } catch (error) {
    console.error('Failed to update student:', error);
    throw error;
  }
}

export async function deleteStudent(id: number): Promise<{ success: boolean }> {
  try {
    const result = await db.delete(studentsTable)
      .where(eq(studentsTable.id, id))
      .returning()
      .execute();
    
    if (result.length === 0) {
      throw new Error(`Student with id ${id} not found`);
    }
    
    return { success: true };
  } catch (error) {
    console.error('Failed to delete student:', error);
    throw error;
  }
}