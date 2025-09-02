import { db } from '../db';
import { schoolsTable } from '../db/schema';
import { type School, type CreateSchoolInput, type UpdateSchoolInput } from '../schema';
import { eq } from 'drizzle-orm';

export async function getSchools(): Promise<School[]> {
  try {
    const result = await db.select()
      .from(schoolsTable)
      .execute();

    return result;
  } catch (error) {
    console.error('Get schools failed:', error);
    throw error;
  }
}

export async function getSchool(id: number): Promise<School | null> {
  try {
    const result = await db.select()
      .from(schoolsTable)
      .where(eq(schoolsTable.id, id))
      .execute();

    return result[0] || null;
  } catch (error) {
    console.error('Get school failed:', error);
    throw error;
  }
}

export async function createSchool(input: CreateSchoolInput): Promise<School> {
  try {
    const result = await db.insert(schoolsTable)
      .values({
        name: input.name,
        address: input.address,
        phone: input.phone,
        email: input.email,
        logo_url: input.logo_url,
        description: input.description
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('School creation failed:', error);
    throw error;
  }
}

export async function updateSchool(input: UpdateSchoolInput): Promise<School> {
  try {
    // Build update object only with defined fields
    const updateData: Partial<CreateSchoolInput> = {};
    
    if (input.name !== undefined) updateData.name = input.name;
    if (input.address !== undefined) updateData.address = input.address;
    if (input.phone !== undefined) updateData.phone = input.phone;
    if (input.email !== undefined) updateData.email = input.email;
    if (input.logo_url !== undefined) updateData.logo_url = input.logo_url;
    if (input.description !== undefined) updateData.description = input.description;

    const result = await db.update(schoolsTable)
      .set({
        ...updateData,
        updated_at: new Date()
      })
      .where(eq(schoolsTable.id, input.id))
      .returning()
      .execute();

    if (!result[0]) {
      throw new Error('School not found');
    }

    return result[0];
  } catch (error) {
    console.error('School update failed:', error);
    throw error;
  }
}

export async function deleteSchool(id: number): Promise<{ success: boolean }> {
  try {
    const result = await db.delete(schoolsTable)
      .where(eq(schoolsTable.id, id))
      .returning()
      .execute();

    return { success: result.length > 0 };
  } catch (error) {
    console.error('School deletion failed:', error);
    throw error;
  }
}