import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginInput, type LoginResponse, type User } from '../schema';
import { eq } from 'drizzle-orm';

// Type for user data without password hash
type SafeUser = Omit<User, 'password_hash'>;

// Simple password hashing using Bun's built-in crypto
const hashPassword = async (password: string): Promise<string> => {
  return await Bun.password.hash(password);
};

const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
  return await Bun.password.verify(password, hash);
};

// Simple JWT-like token generation (in production, use a proper JWT library)
const JWT_SECRET = process.env['JWT_SECRET'] || 'your-secret-key';


export async function login(input: LoginInput): Promise<{ user: SafeUser; token: string }> {
  try {
    // Find user by username
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.username, input.username))
      .execute();

    if (users.length === 0) {
      throw new Error('Invalid username or password');
    }

    const user = users[0];

    // Check if user is active
    if (!user.is_active) {
      throw new Error('Account is deactivated');
    }

    // Verify password
    const isPasswordValid = await verifyPassword(input.password, user.password_hash);
    if (!isPasswordValid) {
      throw new Error('Invalid username or password');
    }

    // Update last login timestamp
    await db.update(usersTable)
      .set({ 
        last_login: new Date(),
        updated_at: new Date()
      })
      .where(eq(usersTable.id, user.id))
      .execute();

    // Generate simple token (in production, use proper JWT)
    const tokenData = {
      userId: user.id,
      username: user.username,
      role: user.role,
      school_id: user.school_id,
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24 hours
    };
    const token = btoa(JSON.stringify(tokenData)) + '.' + btoa(JWT_SECRET);

    // Return user data (without password hash) and token
    const { password_hash, ...userWithoutPassword } = user;
    
    return {
      user: {
        ...userWithoutPassword,
        last_login: new Date() // Use the updated timestamp
      },
      token
    };
  } catch (error) {
    console.error('Login failed:', error);
    throw error;
  }
}

export async function logout(userId: number): Promise<{ success: boolean }> {
  try {
    // Update user's last activity timestamp
    await db.update(usersTable)
      .set({ 
        updated_at: new Date()
      })
      .where(eq(usersTable.id, userId))
      .execute();

    // In a real application, you might want to:
    // 1. Add the token to a blacklist/revocation list
    // 2. Clear session data from cache/Redis
    // 3. Log the logout activity
    
    return { success: true };
  } catch (error) {
    console.error('Logout failed:', error);
    throw error;
  }
}