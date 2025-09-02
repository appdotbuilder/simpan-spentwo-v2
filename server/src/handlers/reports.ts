import { db } from '../db';
import { 
  studentsTable, 
  classesTable, 
  schoolsTable, 
  savingsTransactionsTable,
  studentHopesTable,
  bankDepositsTable
} from '../db/schema';
import { eq, gte, lte, and, sum, count, desc, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

// Report generation handlers for different user roles

export async function generateClassReport(classId: number, startDate?: Date, endDate?: Date): Promise<{ data: any; filename: string }> {
  try {
    // Get class information with school details
    const classInfoResult = await db.select()
      .from(classesTable)
      .innerJoin(schoolsTable, eq(classesTable.school_id, schoolsTable.id))
      .where(eq(classesTable.id, classId))
      .execute();

    if (classInfoResult.length === 0) {
      throw new Error(`Class with ID ${classId} not found`);
    }

    const classInfo = {
      ...classInfoResult[0].classes,
      school: classInfoResult[0].schools
    };

    // Get all students in the class
    const students = await db.select()
      .from(studentsTable)
      .where(eq(studentsTable.class_id, classId))
      .execute();

    // Build date filter conditions
    const dateConditions: SQL<unknown>[] = [];
    dateConditions.push(eq(savingsTransactionsTable.student_id, studentsTable.id));

    if (startDate) {
      dateConditions.push(gte(savingsTransactionsTable.transaction_date, startDate));
    }
    if (endDate) {
      dateConditions.push(lte(savingsTransactionsTable.transaction_date, endDate));
    }

    // Get student savings summaries with transactions
    const studentSummaries = await Promise.all(
      students.map(async (student) => {
        // Build transaction query with proper conditions
        const conditions: SQL<unknown>[] = [eq(savingsTransactionsTable.student_id, student.id)];
        
        if (startDate) {
          conditions.push(gte(savingsTransactionsTable.transaction_date, startDate));
        }
        if (endDate) {
          conditions.push(lte(savingsTransactionsTable.transaction_date, endDate));
        }

        const transactionQuery = db.select({
          total_amount: sql<string>`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`,
          transaction_count: count(savingsTransactionsTable.id),
          last_transaction: sql<Date | null>`MAX(${savingsTransactionsTable.transaction_date})`
        })
        .from(savingsTransactionsTable)
        .where(conditions.length === 1 ? conditions[0] : and(...conditions));

        const summaryResult = await transactionQuery.execute();
        const summary = summaryResult[0];

        // Get student hopes
        const hopes = await db.select()
          .from(studentHopesTable)
          .where(eq(studentHopesTable.student_id, student.id))
          .execute();

        return {
          student: {
            ...student,
            balance: parseFloat(student.balance)
          },
          total_savings: parseFloat(summary.total_amount),
          transaction_count: summary.transaction_count,
          last_transaction: summary.last_transaction,
          hopes: hopes.map(hope => ({
            ...hope,
            target_amount: hope.target_amount ? parseFloat(hope.target_amount) : null
          }))
        };
      })
    );

    // Calculate class statistics
    const totalClassSavings = studentSummaries.reduce((sum, s) => sum + s.total_savings, 0);
    const totalTransactions = studentSummaries.reduce((sum, s) => sum + s.transaction_count, 0);
    const activeStudents = studentSummaries.filter(s => s.transaction_count > 0).length;
    const averageSavingsPerStudent = activeStudents > 0 ? totalClassSavings / activeStudents : 0;

    // Get recent transactions for the class
    const transactionConditions: SQL<unknown>[] = [eq(studentsTable.class_id, classId)];
    
    if (startDate) {
      transactionConditions.push(gte(savingsTransactionsTable.transaction_date, startDate));
    }
    if (endDate) {
      transactionConditions.push(lte(savingsTransactionsTable.transaction_date, endDate));
    }

    const recentTransactionsQuery = db.select()
      .from(savingsTransactionsTable)
      .innerJoin(studentsTable, eq(savingsTransactionsTable.student_id, studentsTable.id))
      .where(transactionConditions.length === 1 ? transactionConditions[0] : and(...transactionConditions))
      .orderBy(desc(savingsTransactionsTable.transaction_date))
      .limit(50);

    const recentTransactionsResult = await recentTransactionsQuery.execute();
    const recentTransactions = recentTransactionsResult.map(result => ({
      ...result.savings_transactions,
      amount: parseFloat(result.savings_transactions.amount),
      student_name: result.students.name
    }));

    const reportData = {
      class_info: classInfo,
      period: {
        start_date: startDate,
        end_date: endDate
      },
      statistics: {
        total_students: students.length,
        active_students: activeStudents,
        total_savings: totalClassSavings,
        total_transactions: totalTransactions,
        average_savings_per_student: averageSavingsPerStudent
      },
      student_summaries: studentSummaries,
      recent_transactions: recentTransactions,
      generated_at: new Date()
    };

    const filename = `class_report_${classId}_${new Date().toISOString().split('T')[0]}.pdf`;

    return { data: reportData, filename };
  } catch (error) {
    console.error('Class report generation failed:', error);
    throw error;
  }
}

export async function generateSchoolReport(schoolId: number, startDate?: Date, endDate?: Date): Promise<{ data: any; filename: string }> {
  try {
    // Get school information
    const schoolResult = await db.select()
      .from(schoolsTable)
      .where(eq(schoolsTable.id, schoolId))
      .execute();

    if (schoolResult.length === 0) {
      throw new Error(`School with ID ${schoolId} not found`);
    }

    const school = schoolResult[0];

    // Get all classes for the school
    const classes = await db.select()
      .from(classesTable)
      .where(eq(classesTable.school_id, schoolId))
      .execute();

    // Get class summaries
    const classSummaries = await Promise.all(
      classes.map(async (classItem) => {
        // Get students in this class
        const studentsInClass = await db.select()
          .from(studentsTable)
          .where(eq(studentsTable.class_id, classItem.id))
          .execute();

        // Calculate class savings with date filters
        const savingsConditions: SQL<unknown>[] = [eq(studentsTable.class_id, classItem.id)];
        
        if (startDate) {
          savingsConditions.push(gte(savingsTransactionsTable.transaction_date, startDate));
        }
        if (endDate) {
          savingsConditions.push(lte(savingsTransactionsTable.transaction_date, endDate));
        }

        const savingsQuery = db.select({
          total_savings: sql<string>`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`,
          transaction_count: count(savingsTransactionsTable.id)
        })
        .from(savingsTransactionsTable)
        .innerJoin(studentsTable, eq(savingsTransactionsTable.student_id, studentsTable.id))
        .where(savingsConditions.length === 1 ? savingsConditions[0] : and(...savingsConditions));

        const savingsResult = await savingsQuery.execute();
        const savings = savingsResult[0];

        return {
          class: classItem,
          total_students: studentsInClass.length,
          total_savings: parseFloat(savings.total_savings),
          transaction_count: savings.transaction_count,
          average_savings_per_student: studentsInClass.length > 0 ? parseFloat(savings.total_savings) / studentsInClass.length : 0
        };
      })
    );

    // Calculate school-wide statistics
    const totalStudents = classSummaries.reduce((sum, c) => sum + c.total_students, 0);
    const totalSavings = classSummaries.reduce((sum, c) => sum + c.total_savings, 0);
    const totalTransactions = classSummaries.reduce((sum, c) => sum + c.transaction_count, 0);

    // Get top performing students across the school
    const topStudentsConditions: SQL<unknown>[] = [eq(classesTable.school_id, schoolId)];
    
    if (startDate) {
      topStudentsConditions.push(gte(savingsTransactionsTable.transaction_date, startDate));
    }
    if (endDate) {
      topStudentsConditions.push(lte(savingsTransactionsTable.transaction_date, endDate));
    }

    const topStudentsQuery = db.select({
      student: studentsTable,
      total_savings: sql<string>`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`,
      transaction_count: count(savingsTransactionsTable.id)
    })
    .from(studentsTable)
    .innerJoin(classesTable, eq(studentsTable.class_id, classesTable.id))
    .leftJoin(savingsTransactionsTable, eq(studentsTable.id, savingsTransactionsTable.student_id))
    .where(topStudentsConditions.length === 1 ? topStudentsConditions[0] : and(...topStudentsConditions))
    .groupBy(studentsTable.id)
    .orderBy(desc(sql<string>`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`))
    .limit(10);

    const topStudentsResult = await topStudentsQuery.execute();
    const topStudents = topStudentsResult.map(result => ({
      student: {
        ...result.student,
        balance: parseFloat(result.student.balance)
      },
      total_savings: parseFloat(result.total_savings),
      transaction_count: result.transaction_count
    }));

    // Get recent bank deposits for the school
    const depositConditions: SQL<unknown>[] = [eq(bankDepositsTable.school_id, schoolId)];
    
    if (startDate) {
      depositConditions.push(gte(bankDepositsTable.deposit_date, startDate));
    }
    if (endDate) {
      depositConditions.push(lte(bankDepositsTable.deposit_date, endDate));
    }

    const depositsQuery = db.select()
      .from(bankDepositsTable)
      .where(depositConditions.length === 1 ? depositConditions[0] : and(...depositConditions))
      .orderBy(desc(bankDepositsTable.deposit_date))
      .limit(10);

    const depositsResult = await depositsQuery.execute();
    const recentDeposits = depositsResult.map(deposit => ({
      ...deposit,
      total_amount: parseFloat(deposit.total_amount)
    }));

    const reportData = {
      school_info: school,
      period: {
        start_date: startDate,
        end_date: endDate
      },
      statistics: {
        total_classes: classes.length,
        total_students: totalStudents,
        total_savings: totalSavings,
        total_transactions: totalTransactions,
        average_savings_per_student: totalStudents > 0 ? totalSavings / totalStudents : 0
      },
      class_summaries: classSummaries,
      top_students: topStudents,
      recent_deposits: recentDeposits,
      generated_at: new Date()
    };

    const filename = `school_report_${schoolId}_${new Date().toISOString().split('T')[0]}.pdf`;

    return { data: reportData, filename };
  } catch (error) {
    console.error('School report generation failed:', error);
    throw error;
  }
}

export async function generateBankReport(startDate?: Date, endDate?: Date): Promise<{ data: any; filename: string }> {
  try {
    // Get all schools
    const schools = await db.select()
      .from(schoolsTable)
      .execute();

    // Get system-wide statistics with date filters
    const transactionStatsConditions: SQL<unknown>[] = [];
    
    if (startDate) {
      transactionStatsConditions.push(gte(savingsTransactionsTable.transaction_date, startDate));
    }
    if (endDate) {
      transactionStatsConditions.push(lte(savingsTransactionsTable.transaction_date, endDate));
    }

    const transactionsStatsQuery = db.select({
      total_transactions: count(savingsTransactionsTable.id),
      total_savings: sql<string>`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`,
      pending_transactions: sql<string>`COUNT(CASE WHEN ${savingsTransactionsTable.status} = 'pending' THEN 1 END)`,
      verified_transactions: sql<string>`COUNT(CASE WHEN ${savingsTransactionsTable.status} = 'verified_bank' THEN 1 END)`
    })
    .from(savingsTransactionsTable)
    .where(transactionStatsConditions.length > 0 ? and(...transactionStatsConditions) : sql`TRUE`);

    const transactionsStatsResult = await transactionsStatsQuery.execute();
    const transactionsStats = transactionsStatsResult[0];

    // Get deposits statistics with date filters
    const depositStatsConditions: SQL<unknown>[] = [];
    
    if (startDate) {
      depositStatsConditions.push(gte(bankDepositsTable.deposit_date, startDate));
    }
    if (endDate) {
      depositStatsConditions.push(lte(bankDepositsTable.deposit_date, endDate));
    }

    const depositsStatsQuery = db.select({
      total_deposits: count(bankDepositsTable.id),
      total_deposit_amount: sql<string>`COALESCE(SUM(${bankDepositsTable.total_amount}), 0)`,
      pending_deposits: sql<string>`COUNT(CASE WHEN ${bankDepositsTable.status} IN ('pending_sekolah', 'pending_bank') THEN 1 END)`,
      verified_deposits: sql<string>`COUNT(CASE WHEN ${bankDepositsTable.status} = 'verified' THEN 1 END)`
    })
    .from(bankDepositsTable)
    .where(depositStatsConditions.length > 0 ? and(...depositStatsConditions) : sql`TRUE`);

    const depositsStatsResult = await depositsStatsQuery.execute();
    const depositsStats = depositsStatsResult[0];

    // Get school-wise breakdown
    const schoolBreakdown = await Promise.all(
      schools.map(async (school) => {
        // Get school transactions stats
        const schoolTransactionConditions: SQL<unknown>[] = [eq(classesTable.school_id, school.id)];
        
        if (startDate) {
          schoolTransactionConditions.push(gte(savingsTransactionsTable.transaction_date, startDate));
        }
        if (endDate) {
          schoolTransactionConditions.push(lte(savingsTransactionsTable.transaction_date, endDate));
        }

        const schoolTransactionsQuery = db.select({
          total_savings: sql<string>`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`,
          transaction_count: count(savingsTransactionsTable.id)
        })
        .from(savingsTransactionsTable)
        .innerJoin(studentsTable, eq(savingsTransactionsTable.student_id, studentsTable.id))
        .innerJoin(classesTable, eq(studentsTable.class_id, classesTable.id))
        .where(schoolTransactionConditions.length === 1 ? schoolTransactionConditions[0] : and(...schoolTransactionConditions));

        const schoolTransactionsResult = await schoolTransactionsQuery.execute();
        const schoolTransactions = schoolTransactionsResult[0];

        // Get school deposits stats
        const schoolDepositConditions: SQL<unknown>[] = [eq(bankDepositsTable.school_id, school.id)];
        
        if (startDate) {
          schoolDepositConditions.push(gte(bankDepositsTable.deposit_date, startDate));
        }
        if (endDate) {
          schoolDepositConditions.push(lte(bankDepositsTable.deposit_date, endDate));
        }

        const schoolDepositsQuery = db.select({
          total_deposit_amount: sql<string>`COALESCE(SUM(${bankDepositsTable.total_amount}), 0)`,
          deposit_count: count(bankDepositsTable.id)
        })
        .from(bankDepositsTable)
        .where(schoolDepositConditions.length === 1 ? schoolDepositConditions[0] : and(...schoolDepositConditions));

        const schoolDepositsResult = await schoolDepositsQuery.execute();
        const schoolDeposits = schoolDepositsResult[0];

        return {
          school,
          total_savings: parseFloat(schoolTransactions.total_savings),
          transaction_count: schoolTransactions.transaction_count,
          total_deposits: parseFloat(schoolDeposits.total_deposit_amount),
          deposit_count: schoolDeposits.deposit_count
        };
      })
    );

    // Get recent transactions requiring verification
    const pendingConditions: SQL<unknown>[] = [eq(savingsTransactionsTable.status, 'verified_sekolah')];
    
    if (startDate) {
      pendingConditions.push(gte(savingsTransactionsTable.transaction_date, startDate));
    }
    if (endDate) {
      pendingConditions.push(lte(savingsTransactionsTable.transaction_date, endDate));
    }

    const pendingTransactionsQuery = db.select()
      .from(savingsTransactionsTable)
      .innerJoin(studentsTable, eq(savingsTransactionsTable.student_id, studentsTable.id))
      .innerJoin(classesTable, eq(studentsTable.class_id, classesTable.id))
      .innerJoin(schoolsTable, eq(classesTable.school_id, schoolsTable.id))
      .where(pendingConditions.length === 1 ? pendingConditions[0] : and(...pendingConditions))
      .orderBy(desc(savingsTransactionsTable.transaction_date))
      .limit(20);

    const pendingTransactionsResult = await pendingTransactionsQuery.execute();
    const pendingTransactions = pendingTransactionsResult.map(result => ({
      transaction: {
        ...result.savings_transactions,
        amount: parseFloat(result.savings_transactions.amount)
      },
      student: result.students,
      class: result.classes,
      school: result.schools
    }));

    const reportData = {
      period: {
        start_date: startDate,
        end_date: endDate
      },
      system_statistics: {
        total_schools: schools.length,
        total_transactions: transactionsStats.total_transactions,
        total_savings: parseFloat(transactionsStats.total_savings),
        pending_transactions: parseInt(transactionsStats.pending_transactions),
        verified_transactions: parseInt(transactionsStats.verified_transactions),
        total_deposits: depositsStats.total_deposits,
        total_deposit_amount: parseFloat(depositsStats.total_deposit_amount),
        pending_deposits: parseInt(depositsStats.pending_deposits),
        verified_deposits: parseInt(depositsStats.verified_deposits)
      },
      school_breakdown: schoolBreakdown,
      pending_transactions: pendingTransactions,
      generated_at: new Date()
    };

    const filename = `bank_report_${new Date().toISOString().split('T')[0]}.pdf`;

    return { data: reportData, filename };
  } catch (error) {
    console.error('Bank report generation failed:', error);
    throw error;
  }
}

export async function generateStudentReport(studentId: number, startDate?: Date, endDate?: Date): Promise<{ data: any; filename: string }> {
  try {
    // Get student information with class and school details
    const studentInfoResult = await db.select()
      .from(studentsTable)
      .innerJoin(classesTable, eq(studentsTable.class_id, classesTable.id))
      .innerJoin(schoolsTable, eq(classesTable.school_id, schoolsTable.id))
      .where(eq(studentsTable.id, studentId))
      .execute();

    if (studentInfoResult.length === 0) {
      throw new Error(`Student with ID ${studentId} not found`);
    }

    const studentInfo = {
      student: {
        ...studentInfoResult[0].students,
        balance: parseFloat(studentInfoResult[0].students.balance)
      },
      class: studentInfoResult[0].classes,
      school: studentInfoResult[0].schools
    };

    // Get student's transaction history with date filters
    const studentTransactionConditions: SQL<unknown>[] = [eq(savingsTransactionsTable.student_id, studentId)];
    
    if (startDate) {
      studentTransactionConditions.push(gte(savingsTransactionsTable.transaction_date, startDate));
    }
    if (endDate) {
      studentTransactionConditions.push(lte(savingsTransactionsTable.transaction_date, endDate));
    }

    const transactionsQuery = db.select()
      .from(savingsTransactionsTable)
      .where(studentTransactionConditions.length === 1 ? studentTransactionConditions[0] : and(...studentTransactionConditions))
      .orderBy(desc(savingsTransactionsTable.transaction_date));

    const transactionsResult = await transactionsQuery.execute();
    const transactions = transactionsResult.map(transaction => ({
      ...transaction,
      amount: parseFloat(transaction.amount)
    }));

    // Calculate statistics
    const totalSavings = transactions.reduce((sum, t) => sum + t.amount, 0);
    const averageTransaction = transactions.length > 0 ? totalSavings / transactions.length : 0;
    const monthlyBreakdown = transactions.reduce((acc, t) => {
      const monthYear = t.transaction_date.toISOString().substring(0, 7); // YYYY-MM
      if (!acc[monthYear]) {
        acc[monthYear] = { amount: 0, count: 0 };
      }
      acc[monthYear].amount += t.amount;
      acc[monthYear].count += 1;
      return acc;
    }, {} as Record<string, { amount: number; count: number }>);

    // Get student's hopes/aspirations
    const hopes = await db.select()
      .from(studentHopesTable)
      .where(eq(studentHopesTable.student_id, studentId))
      .orderBy(desc(studentHopesTable.created_at))
      .execute();

    const studentHopes = hopes.map(hope => ({
      ...hope,
      target_amount: hope.target_amount ? parseFloat(hope.target_amount) : null
    }));

    // Calculate progress towards goals
    const totalTargetAmount = studentHopes
      .filter(h => h.target_amount && !h.is_achieved)
      .reduce((sum, h) => sum + (h.target_amount || 0), 0);
    
    const progressPercentage = totalTargetAmount > 0 ? (studentInfo.student.balance / totalTargetAmount) * 100 : 0;

    // Calculate balance progression (running total)
    let runningBalance = 0;
    const balanceProgression = transactions
      .slice()
      .reverse() // Start from earliest
      .map(transaction => {
        runningBalance += transaction.amount;
        return {
          date: transaction.transaction_date,
          amount: transaction.amount,
          running_balance: runningBalance
        };
      });

    const reportData = {
      student_info: studentInfo,
      period: {
        start_date: startDate,
        end_date: endDate
      },
      statistics: {
        total_savings: totalSavings,
        transaction_count: transactions.length,
        average_transaction: averageTransaction,
        current_balance: studentInfo.student.balance,
        savings_streak: studentInfo.student.savings_streak,
        last_savings_date: studentInfo.student.last_savings_date
      },
      transactions: transactions,
      balance_progression: balanceProgression,
      monthly_breakdown: Object.entries(monthlyBreakdown).map(([month, data]) => ({
        month,
        amount: data.amount,
        transaction_count: data.count
      })),
      hopes: studentHopes,
      goal_progress: {
        total_target_amount: totalTargetAmount,
        progress_percentage: Math.min(progressPercentage, 100),
        achieved_goals: studentHopes.filter(h => h.is_achieved).length,
        active_goals: studentHopes.filter(h => !h.is_achieved).length
      },
      generated_at: new Date()
    };

    const filename = `student_report_${studentId}_${new Date().toISOString().split('T')[0]}.pdf`;

    return { data: reportData, filename };
  } catch (error) {
    console.error('Student report generation failed:', error);
    throw error;
  }
}