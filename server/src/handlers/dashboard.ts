import { db } from '../db';
import { 
  schoolsTable, 
  teachersTable, 
  studentsTable, 
  savingsTransactionsTable, 
  classesTable,
  studentHopesTable,
  bankDepositsTable
} from '../db/schema';
import { 
  type SuperAdminDashboard, 
  type WaliKelasDashboard, 
  type StudentDashboard, 
  type AdminBankDashboard 
} from '../schema';
import { count, sum, eq, and, gte, isNotNull, desc, SQL } from 'drizzle-orm';

export async function getSuperAdminDashboard(): Promise<SuperAdminDashboard> {
  try {
    // Get basic counts
    const [schoolsCount] = await db.select({ count: count() })
      .from(schoolsTable)
      .execute();

    const [teachersCount] = await db.select({ count: count() })
      .from(teachersTable)
      .execute();

    const [studentsCount] = await db.select({ count: count() })
      .from(studentsTable)
      .execute();

    // Get total savings (sum of all student balances)
    const [totalSavings] = await db.select({ 
      total: sum(studentsTable.balance) 
    })
      .from(studentsTable)
      .execute();

    // Get pending transactions count
    const [pendingCount] = await db.select({ count: count() })
      .from(savingsTransactionsTable)
      .where(eq(savingsTransactionsTable.status, 'pending'))
      .execute();

    // Get monthly savings for the last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyTransactions = await db.select({
      month: savingsTransactionsTable.transaction_date,
      amount: savingsTransactionsTable.amount
    })
      .from(savingsTransactionsTable)
      .where(
        and(
          gte(savingsTransactionsTable.transaction_date, sixMonthsAgo),
          eq(savingsTransactionsTable.status, 'verified_bank')
        )
      )
      .execute();

    // Group by month and sum amounts
    const monthlyMap = new Map<string, number>();
    monthlyTransactions.forEach(transaction => {
      const monthKey = transaction.month.toISOString().substring(0, 7); // YYYY-MM format
      const amount = parseFloat(transaction.amount);
      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + amount);
    });

    const monthly_savings = Array.from(monthlyMap.entries()).map(([month, amount]) => ({
      month,
      amount
    }));

    return {
      total_schools: schoolsCount.count,
      total_teachers: teachersCount.count,
      total_students: studentsCount.count,
      total_savings: parseFloat(totalSavings.total || '0'),
      pending_transactions: pendingCount.count,
      monthly_savings
    };
  } catch (error) {
    console.error('Super admin dashboard fetch failed:', error);
    throw error;
  }
}

export async function getWaliKelasDashboard(teacherId: number): Promise<WaliKelasDashboard> {
  try {
    // Get class info for this teacher
    const classes = await db.select()
      .from(classesTable)
      .where(eq(classesTable.wali_kelas_id, teacherId))
      .limit(1)
      .execute();

    if (classes.length === 0) {
      throw new Error('No class found for this teacher');
    }

    const classInfo = classes[0];

    // Get total students in the class
    const [studentsCount] = await db.select({ count: count() })
      .from(studentsTable)
      .where(eq(studentsTable.class_id, classInfo.id))
      .execute();

    // Get class total savings (sum of balances for students in this class)
    const [classTotalSavings] = await db.select({ 
      total: sum(studentsTable.balance) 
    })
      .from(studentsTable)
      .where(eq(studentsTable.class_id, classInfo.id))
      .execute();

    // Get active savers (students with balance > 0)
    const [activeSavers] = await db.select({ count: count() })
      .from(studentsTable)
      .where(
        and(
          eq(studentsTable.class_id, classInfo.id),
          gte(studentsTable.balance, '0.01')
        )
      )
      .execute();

    // Get monthly class savings for the last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyTransactions = await db.select({
      month: savingsTransactionsTable.transaction_date,
      amount: savingsTransactionsTable.amount
    })
      .from(savingsTransactionsTable)
      .innerJoin(studentsTable, eq(savingsTransactionsTable.student_id, studentsTable.id))
      .where(
        and(
          eq(studentsTable.class_id, classInfo.id),
          gte(savingsTransactionsTable.transaction_date, sixMonthsAgo),
          eq(savingsTransactionsTable.status, 'verified_bank')
        )
      )
      .execute();

    // Group by month and sum amounts
    const monthlyMap = new Map<string, number>();
    monthlyTransactions.forEach(transaction => {
      const monthKey = transaction.month.toISOString().substring(0, 7);
      const amount = parseFloat(transaction.amount);
      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + amount);
    });

    const monthly_class_savings = Array.from(monthlyMap.entries()).map(([month, amount]) => ({
      month,
      amount
    }));

    return {
      class_info: classInfo,
      total_students: studentsCount.count,
      class_total_savings: parseFloat(classTotalSavings.total || '0'),
      active_savers: activeSavers.count,
      monthly_class_savings
    };
  } catch (error) {
    console.error('Wali kelas dashboard fetch failed:', error);
    throw error;
  }
}

export async function getStudentDashboard(studentId: number): Promise<StudentDashboard> {
  try {
    // Get student info
    const students = await db.select()
      .from(studentsTable)
      .where(eq(studentsTable.id, studentId))
      .limit(1)
      .execute();

    if (students.length === 0) {
      throw new Error('Student not found');
    }

    const studentInfo = {
      ...students[0],
      balance: parseFloat(students[0].balance)
    };

    // Get recent transactions (last 10)
    const recentTransactions = await db.select()
      .from(savingsTransactionsTable)
      .where(eq(savingsTransactionsTable.student_id, studentId))
      .orderBy(desc(savingsTransactionsTable.transaction_date))
      .limit(10)
      .execute();

    const formattedTransactions = recentTransactions.map(transaction => ({
      ...transaction,
      amount: parseFloat(transaction.amount)
    }));

    // Get student hopes
    const hopes = await db.select()
      .from(studentHopesTable)
      .where(eq(studentHopesTable.student_id, studentId))
      .orderBy(desc(studentHopesTable.created_at))
      .execute();

    const formattedHopes = hopes.map(hope => ({
      ...hope,
      target_amount: hope.target_amount ? parseFloat(hope.target_amount) : null
    }));

    // Get monthly savings for the last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyTransactions = await db.select({
      month: savingsTransactionsTable.transaction_date,
      amount: savingsTransactionsTable.amount
    })
      .from(savingsTransactionsTable)
      .where(
        and(
          eq(savingsTransactionsTable.student_id, studentId),
          gte(savingsTransactionsTable.transaction_date, sixMonthsAgo),
          eq(savingsTransactionsTable.status, 'verified_bank')
        )
      )
      .execute();

    // Group by month and sum amounts
    const monthlyMap = new Map<string, number>();
    monthlyTransactions.forEach(transaction => {
      const monthKey = transaction.month.toISOString().substring(0, 7);
      const amount = parseFloat(transaction.amount);
      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + amount);
    });

    const monthly_savings = Array.from(monthlyMap.entries()).map(([month, amount]) => ({
      month,
      amount
    }));

    return {
      student_info: studentInfo,
      recent_transactions: formattedTransactions,
      hopes: formattedHopes,
      monthly_savings
    };
  } catch (error) {
    console.error('Student dashboard fetch failed:', error);
    throw error;
  }
}

export async function getAdminBankDashboard(): Promise<AdminBankDashboard> {
  try {
    // Get total managed savings (sum of all student balances)
    const [totalSavings] = await db.select({ 
      total: sum(studentsTable.balance) 
    })
      .from(studentsTable)
      .execute();

    // Get pending verifications count (transactions needing bank verification)
    const [pendingCount] = await db.select({ count: count() })
      .from(savingsTransactionsTable)
      .where(eq(savingsTransactionsTable.status, 'verified_sekolah'))
      .execute();

    // Get recent deposits (last 10)
    const recentDeposits = await db.select()
      .from(bankDepositsTable)
      .orderBy(desc(bankDepositsTable.created_at))
      .limit(10)
      .execute();

    const formattedDeposits = recentDeposits.map(deposit => ({
      ...deposit,
      total_amount: parseFloat(deposit.total_amount)
    }));

    // Get monthly deposits for the last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyDeposits = await db.select({
      month: bankDepositsTable.deposit_date,
      amount: bankDepositsTable.total_amount
    })
      .from(bankDepositsTable)
      .where(
        and(
          gte(bankDepositsTable.deposit_date, sixMonthsAgo),
          eq(bankDepositsTable.status, 'verified')
        )
      )
      .execute();

    // Group by month and sum amounts
    const monthlyMap = new Map<string, number>();
    monthlyDeposits.forEach(deposit => {
      const monthKey = deposit.month.toISOString().substring(0, 7);
      const amount = parseFloat(deposit.amount);
      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + amount);
    });

    const monthly_deposits = Array.from(monthlyMap.entries()).map(([month, amount]) => ({
      month,
      amount
    }));

    return {
      total_managed_savings: parseFloat(totalSavings.total || '0'),
      pending_verifications: pendingCount.count,
      recent_deposits: formattedDeposits,
      monthly_deposits
    };
  } catch (error) {
    console.error('Admin bank dashboard fetch failed:', error);
    throw error;
  }
}

export async function getAdminSekolahDashboard(schoolId: number): Promise<SuperAdminDashboard> {
  try {
    // Get teachers count for this school
    const [teachersCount] = await db.select({ count: count() })
      .from(teachersTable)
      .where(eq(teachersTable.school_id, schoolId))
      .execute();

    // Get students count for this school (via classes)
    const [studentsCount] = await db.select({ count: count() })
      .from(studentsTable)
      .innerJoin(classesTable, eq(studentsTable.class_id, classesTable.id))
      .where(eq(classesTable.school_id, schoolId))
      .execute();

    // Get total savings for this school
    const [totalSavings] = await db.select({ 
      total: sum(studentsTable.balance) 
    })
      .from(studentsTable)
      .innerJoin(classesTable, eq(studentsTable.class_id, classesTable.id))
      .where(eq(classesTable.school_id, schoolId))
      .execute();

    // Get pending transactions count for this school
    const [pendingCount] = await db.select({ count: count() })
      .from(savingsTransactionsTable)
      .innerJoin(studentsTable, eq(savingsTransactionsTable.student_id, studentsTable.id))
      .innerJoin(classesTable, eq(studentsTable.class_id, classesTable.id))
      .where(
        and(
          eq(classesTable.school_id, schoolId),
          eq(savingsTransactionsTable.status, 'pending')
        )
      )
      .execute();

    // Get monthly savings for the last 6 months for this school
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyTransactions = await db.select({
      month: savingsTransactionsTable.transaction_date,
      amount: savingsTransactionsTable.amount
    })
      .from(savingsTransactionsTable)
      .innerJoin(studentsTable, eq(savingsTransactionsTable.student_id, studentsTable.id))
      .innerJoin(classesTable, eq(studentsTable.class_id, classesTable.id))
      .where(
        and(
          eq(classesTable.school_id, schoolId),
          gte(savingsTransactionsTable.transaction_date, sixMonthsAgo),
          eq(savingsTransactionsTable.status, 'verified_bank')
        )
      )
      .execute();

    // Group by month and sum amounts
    const monthlyMap = new Map<string, number>();
    monthlyTransactions.forEach(transaction => {
      const monthKey = transaction.month.toISOString().substring(0, 7);
      const amount = parseFloat(transaction.amount);
      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + amount);
    });

    const monthly_savings = Array.from(monthlyMap.entries()).map(([month, amount]) => ({
      month,
      amount
    }));

    return {
      total_schools: 1, // Always 1 for school admin dashboard
      total_teachers: teachersCount.count,
      total_students: studentsCount.count,
      total_savings: parseFloat(totalSavings.total || '0'),
      pending_transactions: pendingCount.count,
      monthly_savings
    };
  } catch (error) {
    console.error('Admin sekolah dashboard fetch failed:', error);
    throw error;
  }
}