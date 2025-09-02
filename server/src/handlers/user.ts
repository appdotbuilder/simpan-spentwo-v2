import { db } from '../db';
import { usersTable } from '../db/schema';
import { type User, type CreateUserInput, type UpdateUserInput, type ResetPasswordInput } from '../schema';
import { eq } from 'drizzle-orm';
// Using Bun's built-in password hashing
const hashPassword = async (password: string): Promise<string> => {
  return await Bun.password.hash(password, {
    algorithm: "bcrypt",
    cost: 10,
  });
};

const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
  return await Bun.password.verify(password, hash);
};



export async function getUsers(role?: string): Promise<User[]> {
  try {
    const results = role
      ? await db.select().from(usersTable).where(eq(usersTable.role, role as any)).execute()
      : await db.select().from(usersTable).execute();

    return results.map(user => ({
      ...user,
      role: user.role as any
    }));
  } catch (error) {
    console.error('Failed to fetch users:', error);
    throw error;
  }
}

export async function getUser(id: number): Promise<User | null> {
  try {
    const results = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const user = results[0];
    return {
      ...user,
      role: user.role as any
    };
  } catch (error) {
    console.error('Failed to fetch user:', error);
    throw error;
  }
}

export async function createUser(input: CreateUserInput): Promise<User> {
  try {
    // Hash the password
    const password_hash = await hashPassword(input.password);

    // Check for existing username or email
    const existingUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.username, input.username))
      .execute();

    if (existingUsers.length > 0) {
      throw new Error('Username already exists');
    }

    const existingEmails = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (existingEmails.length > 0) {
      throw new Error('Email already exists');
    }

    // Insert user record
    const result = await db.insert(usersTable)
      .values({
        username: input.username,
        email: input.email,
        password_hash,
        role: input.role,
        school_id: input.school_id,
        teacher_id: input.teacher_id,
        student_id: input.student_id,
        is_active: input.is_active
      })
      .returning()
      .execute();

    const user = result[0];
    return {
      ...user,
      role: user.role as any
    };
  } catch (error) {
    console.error('User creation failed:', error);
    throw error;
  }
}

export async function updateUser(input: UpdateUserInput): Promise<User> {
  try {
    // Check if user exists
    const existingUser = await getUser(input.id);
    if (!existingUser) {
      throw new Error('User not found');
    }

    // Check for username uniqueness if username is being updated
    if (input.username && input.username !== existingUser.username) {
      const otherUsers = await db.select()
        .from(usersTable)
        .where(eq(usersTable.username, input.username))
        .execute();
      
      if (otherUsers.length > 0) {
        throw new Error('Username already exists');
      }
    }

    // Check for email uniqueness if email is being updated
    if (input.email && input.email !== existingUser.email) {
      const otherEmails = await db.select()
        .from(usersTable)
        .where(eq(usersTable.email, input.email))
        .execute();
      
      if (otherEmails.length > 0) {
        throw new Error('Email already exists');
      }
    }

    // Build update object with only provided fields
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.username !== undefined) updateData.username = input.username;
    if (input.email !== undefined) updateData.email = input.email;
    if (input.role !== undefined) updateData.role = input.role;
    if (input.is_active !== undefined) updateData.is_active = input.is_active;

    // Update user record
    const result = await db.update(usersTable)
      .set(updateData)
      .where(eq(usersTable.id, input.id))
      .returning()
      .execute();

    const user = result[0];
    return {
      ...user,
      role: user.role as any
    };
  } catch (error) {
    console.error('User update failed:', error);
    throw error;
  }
}

export async function deleteUser(id: number): Promise<{ success: boolean }> {
  try {
    // Check if user exists
    const existingUser = await getUser(id);
    if (!existingUser) {
      throw new Error('User not found');
    }

    // Delete user record
    await db.delete(usersTable)
      .where(eq(usersTable.id, id))
      .execute();

    return { success: true };
  } catch (error) {
    console.error('User deletion failed:', error);
    throw error;
  }
}

export async function resetPassword(input: ResetPasswordInput): Promise<{ success: boolean }> {
  try {
    // Check if user exists
    const existingUser = await getUser(input.user_id);
    if (!existingUser) {
      throw new Error('User not found');
    }

    // Hash the new password
    const password_hash = await hashPassword(input.new_password);

    // Update user password
    await db.update(usersTable)
      .set({
        password_hash,
        updated_at: new Date()
      })
      .where(eq(usersTable.id, input.user_id))
      .execute();

    return { success: true };
  } catch (error) {
    console.error('Password reset failed:', error);
    throw error;
  }
}