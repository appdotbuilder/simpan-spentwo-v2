import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, schoolsTable } from '../db/schema';
import { type LoginInput } from '../schema';
import { login, logout } from '../handlers/auth';
import { eq } from 'drizzle-orm';

const JWT_SECRET = process.env['JWT_SECRET'] || 'your-secret-key';

// Helper function to hash password for tests
const hashPassword = async (password: string): Promise<string> => {
  return await Bun.password.hash(password);
};

// Helper function to decode our simple token
const decodeToken = (token: string) => {
  const parts = token.split('.');
  if (parts.length !== 2) throw new Error('Invalid token');
  return JSON.parse(atob(parts[0]));
};

describe('auth handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('login', () => {
    let schoolId: number;
    let userId: number;
    let hashedPassword: string;

    beforeEach(async () => {
      // Hash password for tests
      hashedPassword = await hashPassword('password123');
      // Create test school
      const schoolResult = await db.insert(schoolsTable)
        .values({
          name: 'Test School',
          address: 'Test Address'
        })
        .returning()
        .execute();
      schoolId = schoolResult[0].id;

      // Create test user
      const userResult = await db.insert(usersTable)
        .values({
          username: 'testuser',
          email: 'test@example.com',
          password_hash: hashedPassword,
          role: 'siswa',
          school_id: schoolId,
          teacher_id: null,
          student_id: null,
          is_active: true
        })
        .returning()
        .execute();
      userId = userResult[0].id;
    });

    it('should authenticate valid user successfully', async () => {
      const input: LoginInput = {
        username: 'testuser',
        password: 'password123'
      };

      const result = await login(input);

      expect(result.user.id).toBe(userId);
      expect(result.user.username).toBe('testuser');
      expect(result.user.email).toBe('test@example.com');
      expect(result.user.role).toBe('siswa');
      expect(result.user.school_id).toBe(schoolId);
      expect(result.user.is_active).toBe(true);
      expect(result.user.last_login).toBeInstanceOf(Date);
      expect(result.token).toBeDefined();
      expect(typeof result.token).toBe('string');

      // Verify password_hash is not included in response
      expect('password_hash' in result.user).toBe(false);
    });

    it('should generate valid token', async () => {
      const input: LoginInput = {
        username: 'testuser',
        password: 'password123'
      };

      const result = await login(input);
      
      // Verify token can be decoded
      const decoded = decodeToken(result.token);
      expect(decoded.userId).toBe(userId);
      expect(decoded.username).toBe('testuser');
      expect(decoded.role).toBe('siswa');
      expect(decoded.school_id).toBe(schoolId);
      expect(decoded.exp).toBeDefined();
    });

    it('should update last_login timestamp', async () => {
      const input: LoginInput = {
        username: 'testuser',
        password: 'password123'
      };

      const beforeLogin = new Date();
      await login(input);

      // Check database was updated
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .execute();

      expect(users[0].last_login).toBeInstanceOf(Date);
      expect(users[0].last_login!.getTime()).toBeGreaterThanOrEqual(beforeLogin.getTime());
    });

    it('should reject invalid username', async () => {
      const input: LoginInput = {
        username: 'wronguser',
        password: 'password123'
      };

      await expect(login(input)).rejects.toThrow(/invalid username or password/i);
    });

    it('should reject invalid password', async () => {
      const input: LoginInput = {
        username: 'testuser',
        password: 'wrongpassword'
      };

      await expect(login(input)).rejects.toThrow(/invalid username or password/i);
    });

    it('should reject deactivated user', async () => {
      // Deactivate user
      await db.update(usersTable)
        .set({ is_active: false })
        .where(eq(usersTable.id, userId))
        .execute();

      const input: LoginInput = {
        username: 'testuser',
        password: 'password123'
      };

      await expect(login(input)).rejects.toThrow(/account is deactivated/i);
    });

    it('should handle different user roles', async () => {
      // Create admin user
      const adminPassword = await hashPassword('password123');
      const adminResult = await db.insert(usersTable)
        .values({
          username: 'admin',
          email: 'admin@example.com',
          password_hash: adminPassword,
          role: 'admin_sekolah',
          school_id: schoolId,
          teacher_id: null,
          student_id: null,
          is_active: true
        })
        .returning()
        .execute();

      const input: LoginInput = {
        username: 'admin',
        password: 'password123'
      };

      const result = await login(input);
      expect(result.user.role).toBe('admin_sekolah');
      expect(result.user.id).toBe(adminResult[0].id);
    });

    it('should handle user with null school_id', async () => {
      // Create super admin without school
      const superAdminPassword = await hashPassword('password123');
      const superAdminResult = await db.insert(usersTable)
        .values({
          username: 'superadmin',
          email: 'superadmin@example.com',
          password_hash: superAdminPassword,
          role: 'super_admin',
          school_id: null,
          teacher_id: null,
          student_id: null,
          is_active: true
        })
        .returning()
        .execute();

      const input: LoginInput = {
        username: 'superadmin',
        password: 'password123'
      };

      const result = await login(input);
      expect(result.user.role).toBe('super_admin');
      expect(result.user.school_id).toBeNull();
      expect(result.user.id).toBe(superAdminResult[0].id);
    });
  });

  describe('logout', () => {
    let userId: number;

    beforeEach(async () => {
      // Create test school
      const schoolResult = await db.insert(schoolsTable)
        .values({
          name: 'Test School',
          address: 'Test Address'
        })
        .returning()
        .execute();

      // Create test user
      const userResult = await db.insert(usersTable)
        .values({
          username: 'testuser',
          email: 'test@example.com',
          password_hash: 'hashedpassword',
          role: 'siswa',
          school_id: schoolResult[0].id,
          teacher_id: null,
          student_id: null,
          is_active: true
        })
        .returning()
        .execute();
      userId = userResult[0].id;
    });

    it('should logout user successfully', async () => {
      const result = await logout(userId);
      expect(result.success).toBe(true);
    });

    it('should update user timestamp on logout', async () => {
      const beforeLogout = new Date();
      
      await logout(userId);

      // Check database was updated
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .execute();

      expect(users[0].updated_at).toBeInstanceOf(Date);
      expect(users[0].updated_at.getTime()).toBeGreaterThanOrEqual(beforeLogout.getTime());
    });

    it('should handle logout for non-existent user gracefully', async () => {
      // This should not throw an error - logout should be idempotent
      const result = await logout(99999);
      expect(result.success).toBe(true);
    });

    it('should handle multiple logout calls for same user', async () => {
      const result1 = await logout(userId);
      const result2 = await logout(userId);
      
      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
    });
  });
});