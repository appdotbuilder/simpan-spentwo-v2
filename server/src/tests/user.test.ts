import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, schoolsTable, teachersTable, studentsTable, classesTable } from '../db/schema';
import { type CreateUserInput, type UpdateUserInput, type ResetPasswordInput } from '../schema';
import { getUsers, getUser, createUser, updateUser, deleteUser, resetPassword } from '../handlers/user';
import { eq } from 'drizzle-orm';
// Using Bun's built-in password verification
const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
  return await Bun.password.verify(password, hash);
};

// Test input data
const testUserInput: CreateUserInput = {
  username: 'testuser',
  email: 'test@example.com',
  password: 'password123',
  role: 'siswa',
  school_id: null,
  teacher_id: null,
  student_id: null,
  is_active: true
};

const testAdminInput: CreateUserInput = {
  username: 'admin',
  email: 'admin@school.com',
  password: 'adminpass123',
  role: 'admin_sekolah',
  school_id: null, // Will be set dynamically in tests
  teacher_id: null,
  student_id: null,
  is_active: true
};

describe('User Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createUser', () => {
    it('should create a user successfully', async () => {
      const result = await createUser(testUserInput);

      expect(result.username).toEqual('testuser');
      expect(result.email).toEqual('test@example.com');
      expect(result.role).toEqual('siswa');
      expect(result.is_active).toEqual(true);
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.password_hash).toBeDefined();
      expect(result.password_hash).not.toEqual('password123');
    });

    it('should hash the password correctly', async () => {
      const result = await createUser(testUserInput);

      // Verify password was hashed
      const isValidPassword = await verifyPassword('password123', result.password_hash);
      expect(isValidPassword).toBe(true);

      const isInvalidPassword = await verifyPassword('wrongpassword', result.password_hash);
      expect(isInvalidPassword).toBe(false);
    });

    it('should save user to database', async () => {
      const result = await createUser(testUserInput);

      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, result.id))
        .execute();

      expect(users).toHaveLength(1);
      expect(users[0].username).toEqual('testuser');
      expect(users[0].email).toEqual('test@example.com');
      expect(users[0].role).toEqual('siswa');
    });

    it('should throw error for duplicate username', async () => {
      await createUser(testUserInput);

      const duplicateInput = {
        ...testUserInput,
        email: 'different@email.com'
      };

      await expect(createUser(duplicateInput)).rejects.toThrow(/username already exists/i);
    });

    it('should throw error for duplicate email', async () => {
      await createUser(testUserInput);

      const duplicateInput = {
        ...testUserInput,
        username: 'differentuser'
      };

      await expect(createUser(duplicateInput)).rejects.toThrow(/email already exists/i);
    });

    it('should create user with foreign key references', async () => {
      // Create prerequisite data
      const school = await db.insert(schoolsTable)
        .values({
          name: 'Test School',
          address: 'Test Address'
        })
        .returning()
        .execute();

      const teacher = await db.insert(teachersTable)
        .values({
          school_id: school[0].id,
          name: 'Test Teacher'
        })
        .returning()
        .execute();

      const userWithReferences: CreateUserInput = {
        ...testUserInput,
        username: 'teacher_user',
        email: 'teacher@school.com',
        role: 'wali_kelas',
        school_id: school[0].id,
        teacher_id: teacher[0].id,
        student_id: null,
        is_active: true
      };

      const result = await createUser(userWithReferences);

      expect(result.school_id).toEqual(school[0].id);
      expect(result.teacher_id).toEqual(teacher[0].id);
      expect(result.role).toEqual('wali_kelas');
    });
  });

  describe('getUsers', () => {
    it('should return all users when no role filter', async () => {
      await createUser(testUserInput);
      await createUser(testAdminInput);

      const result = await getUsers();

      expect(result).toHaveLength(2);
      expect(result.map(u => u.username)).toContain('testuser');
      expect(result.map(u => u.username)).toContain('admin');
    });

    it('should filter users by role', async () => {
      await createUser(testUserInput);
      await createUser(testAdminInput);

      const students = await getUsers('siswa');
      expect(students).toHaveLength(1);
      expect(students[0].role).toEqual('siswa');

      const admins = await getUsers('admin_sekolah');
      expect(admins).toHaveLength(1);
      expect(admins[0].role).toEqual('admin_sekolah');
    });

    it('should return empty array when no users match role', async () => {
      const result = await getUsers('super_admin');
      expect(result).toHaveLength(0);
    });
  });

  describe('getUser', () => {
    it('should return user by id', async () => {
      const created = await createUser(testUserInput);
      const result = await getUser(created.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(created.id);
      expect(result!.username).toEqual('testuser');
      expect(result!.email).toEqual('test@example.com');
    });

    it('should return null for non-existent user', async () => {
      const result = await getUser(999);
      expect(result).toBeNull();
    });
  });

  describe('updateUser', () => {
    it('should update user fields', async () => {
      const created = await createUser(testUserInput);

      const updateInput: UpdateUserInput = {
        id: created.id,
        username: 'updateduser',
        email: 'updated@example.com',
        role: 'admin_sekolah',
        is_active: false
      };

      const result = await updateUser(updateInput);

      expect(result.username).toEqual('updateduser');
      expect(result.email).toEqual('updated@example.com');
      expect(result.role).toEqual('admin_sekolah');
      expect(result.is_active).toEqual(false);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should update only provided fields', async () => {
      const created = await createUser(testUserInput);

      const updateInput: UpdateUserInput = {
        id: created.id,
        username: 'partialupdate'
      };

      const result = await updateUser(updateInput);

      expect(result.username).toEqual('partialupdate');
      expect(result.email).toEqual(created.email); // Should remain unchanged
      expect(result.role).toEqual(created.role); // Should remain unchanged
    });

    it('should throw error for non-existent user', async () => {
      const updateInput: UpdateUserInput = {
        id: 999,
        username: 'nonexistent'
      };

      await expect(updateUser(updateInput)).rejects.toThrow(/user not found/i);
    });

    it('should throw error when updating to existing username', async () => {
      const user1 = await createUser(testUserInput);
      const user2Input = {
        username: 'user2',
        email: 'user2@example.com',
        password: 'password123',
        role: 'siswa' as const,
        school_id: null,
        teacher_id: null,
        student_id: null,
        is_active: true
      };
      const user2 = await createUser(user2Input);

      const updateInput: UpdateUserInput = {
        id: user2.id,
        username: user1.username // Try to use existing username
      };

      await expect(updateUser(updateInput)).rejects.toThrow(/username already exists/i);
    });

    it('should throw error when updating to existing email', async () => {
      const user1 = await createUser(testUserInput);
      const user2Input = {
        username: 'user2',
        email: 'user2@example.com',
        password: 'password123',
        role: 'siswa' as const,
        school_id: null,
        teacher_id: null,
        student_id: null,
        is_active: true
      };
      const user2 = await createUser(user2Input);

      const updateInput: UpdateUserInput = {
        id: user2.id,
        email: user1.email // Try to use existing email
      };

      await expect(updateUser(updateInput)).rejects.toThrow(/email already exists/i);
    });

    it('should allow updating user with same username/email', async () => {
      const created = await createUser(testUserInput);

      const updateInput: UpdateUserInput = {
        id: created.id,
        username: created.username, // Same username
        email: created.email, // Same email
        is_active: false
      };

      const result = await updateUser(updateInput);
      expect(result.is_active).toEqual(false);
    });
  });

  describe('deleteUser', () => {
    it('should delete user successfully', async () => {
      const created = await createUser(testUserInput);

      const result = await deleteUser(created.id);
      expect(result.success).toBe(true);

      // Verify user is deleted
      const deletedUser = await getUser(created.id);
      expect(deletedUser).toBeNull();
    });

    it('should throw error for non-existent user', async () => {
      await expect(deleteUser(999)).rejects.toThrow(/user not found/i);
    });

    it('should remove user from database', async () => {
      const created = await createUser(testUserInput);

      await deleteUser(created.id);

      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, created.id))
        .execute();

      expect(users).toHaveLength(0);
    });
  });

  describe('resetPassword', () => {
    it('should reset user password successfully', async () => {
      const created = await createUser(testUserInput);

      const resetInput: ResetPasswordInput = {
        user_id: created.id,
        new_password: 'newpassword123'
      };

      const result = await resetPassword(resetInput);
      expect(result.success).toBe(true);

      // Verify password was changed
      const updatedUser = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, created.id))
        .execute();

      const isNewPasswordValid = await verifyPassword('newpassword123', updatedUser[0].password_hash);
      expect(isNewPasswordValid).toBe(true);

      const isOldPasswordValid = await verifyPassword('password123', updatedUser[0].password_hash);
      expect(isOldPasswordValid).toBe(false);
    });

    it('should throw error for non-existent user', async () => {
      const resetInput: ResetPasswordInput = {
        user_id: 999,
        new_password: 'newpassword123'
      };

      await expect(resetPassword(resetInput)).rejects.toThrow(/user not found/i);
    });

    it('should hash the new password', async () => {
      const created = await createUser(testUserInput);

      const resetInput: ResetPasswordInput = {
        user_id: created.id,
        new_password: 'verysecurepassword'
      };

      await resetPassword(resetInput);

      const updatedUser = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, created.id))
        .execute();

      // Password should be hashed, not plain text
      expect(updatedUser[0].password_hash).not.toEqual('verysecurepassword');
      expect(updatedUser[0].password_hash.length).toBeGreaterThan(20);
    });

    it('should update the updated_at timestamp', async () => {
      const created = await createUser(testUserInput);
      const originalUpdatedAt = created.updated_at;

      // Wait a bit to ensure timestamp difference
      await new Promise(resolve => setTimeout(resolve, 10));

      const resetInput: ResetPasswordInput = {
        user_id: created.id,
        new_password: 'newpassword123'
      };

      await resetPassword(resetInput);

      const updatedUser = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, created.id))
        .execute();

      expect(updatedUser[0].updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
    });
  });
});