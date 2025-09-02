import { db } from '../db';
import { 
  studentsTable, 
  classesTable, 
  savingsTransactionsTable, 
  schoolsTable 
} from '../db/schema';
import { 
  type LeaderboardResponse, 
  type LeaderboardStudent, 
  type LeaderboardClass 
} from '../schema';
import { eq, sql, desc, and } from 'drizzle-orm';

export async function getLeaderboard(schoolId?: number): Promise<LeaderboardResponse> {
  try {
    const [topStudents, topClasses] = await Promise.all([
      getTopStudents(10, schoolId),
      getTopClasses(10, schoolId)
    ]);

    return {
      top_students: topStudents,
      top_classes: topClasses
    };
  } catch (error) {
    console.error('Leaderboard retrieval failed:', error);
    throw error;
  }
}

export async function getTopStudents(limit: number = 10, schoolId?: number): Promise<LeaderboardStudent[]> {
  try {
    const baseSelect = {
      student_id: studentsTable.id,
      student_name: studentsTable.name,
      student_nisn: studentsTable.nisn,
      student_nis: studentsTable.nis,
      student_phone: studentsTable.phone,
      student_email: studentsTable.email,
      student_address: studentsTable.address,
      student_parent_name: studentsTable.parent_name,
      student_parent_phone: studentsTable.parent_phone,
      student_balance: studentsTable.balance,
      student_savings_streak: studentsTable.savings_streak,
      student_last_savings_date: studentsTable.last_savings_date,
      student_class_id: studentsTable.class_id,
      student_created_at: studentsTable.created_at,
      student_updated_at: studentsTable.updated_at,
      total_savings: sql<string>`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`,
      transaction_count: sql<string>`COUNT(${savingsTransactionsTable.id})`
    };

    let results;
    
    if (schoolId) {
      results = await db
        .select(baseSelect)
        .from(studentsTable)
        .innerJoin(classesTable, eq(studentsTable.class_id, classesTable.id))
        .leftJoin(
          savingsTransactionsTable, 
          and(
            eq(savingsTransactionsTable.student_id, studentsTable.id),
            eq(savingsTransactionsTable.status, 'verified_bank')
          )
        )
        .where(eq(classesTable.school_id, schoolId))
        .groupBy(
          studentsTable.id,
          studentsTable.name,
          studentsTable.nisn,
          studentsTable.nis,
          studentsTable.phone,
          studentsTable.email,
          studentsTable.address,
          studentsTable.parent_name,
          studentsTable.parent_phone,
          studentsTable.balance,
          studentsTable.savings_streak,
          studentsTable.last_savings_date,
          studentsTable.class_id,
          studentsTable.created_at,
          studentsTable.updated_at
        )
        .orderBy(
          desc(sql`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`),
          desc(sql`COUNT(${savingsTransactionsTable.id})`),
          desc(studentsTable.savings_streak)
        )
        .limit(limit)
        .execute();
    } else {
      results = await db
        .select(baseSelect)
        .from(studentsTable)
        .leftJoin(
          savingsTransactionsTable, 
          and(
            eq(savingsTransactionsTable.student_id, studentsTable.id),
            eq(savingsTransactionsTable.status, 'verified_bank')
          )
        )
        .groupBy(
          studentsTable.id,
          studentsTable.name,
          studentsTable.nisn,
          studentsTable.nis,
          studentsTable.phone,
          studentsTable.email,
          studentsTable.address,
          studentsTable.parent_name,
          studentsTable.parent_phone,
          studentsTable.balance,
          studentsTable.savings_streak,
          studentsTable.last_savings_date,
          studentsTable.class_id,
          studentsTable.created_at,
          studentsTable.updated_at
        )
        .orderBy(
          desc(sql`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`),
          desc(sql`COUNT(${savingsTransactionsTable.id})`),
          desc(studentsTable.savings_streak)
        )
        .limit(limit)
        .execute();
    }

    return results.map(result => ({
      student: {
        id: result.student_id,
        class_id: result.student_class_id,
        name: result.student_name,
        nisn: result.student_nisn,
        nis: result.student_nis,
        phone: result.student_phone,
        email: result.student_email,
        address: result.student_address,
        parent_name: result.student_parent_name,
        parent_phone: result.student_parent_phone,
        balance: parseFloat(result.student_balance),
        savings_streak: result.student_savings_streak,
        last_savings_date: result.student_last_savings_date,
        created_at: result.student_created_at,
        updated_at: result.student_updated_at
      },
      total_savings: parseFloat(result.total_savings),
      transaction_count: parseInt(result.transaction_count),
      savings_streak: result.student_savings_streak
    }));
  } catch (error) {
    console.error('Top students retrieval failed:', error);
    throw error;
  }
}

export async function getTopClasses(limit: number = 10, schoolId?: number): Promise<LeaderboardClass[]> {
  try {
    const baseSelect = {
      class_id: classesTable.id,
      class_name: classesTable.name,
      class_grade: classesTable.grade,
      class_wali_kelas_id: classesTable.wali_kelas_id,
      class_school_id: classesTable.school_id,
      class_created_at: classesTable.created_at,
      class_updated_at: classesTable.updated_at,
      total_savings: sql<string>`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`,
      total_students: sql<string>`COUNT(DISTINCT ${studentsTable.id})`,
      active_students: sql<string>`COUNT(DISTINCT CASE WHEN ${savingsTransactionsTable.id} IS NOT NULL THEN ${studentsTable.id} END)`
    };

    let results;

    if (schoolId) {
      results = await db
        .select(baseSelect)
        .from(classesTable)
        .leftJoin(studentsTable, eq(studentsTable.class_id, classesTable.id))
        .leftJoin(
          savingsTransactionsTable, 
          and(
            eq(savingsTransactionsTable.student_id, studentsTable.id),
            eq(savingsTransactionsTable.status, 'verified_bank')
          )
        )
        .where(eq(classesTable.school_id, schoolId))
        .groupBy(
          classesTable.id,
          classesTable.name,
          classesTable.grade,
          classesTable.wali_kelas_id,
          classesTable.school_id,
          classesTable.created_at,
          classesTable.updated_at
        )
        .orderBy(
          desc(sql`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`),
          desc(sql`COUNT(DISTINCT CASE WHEN ${savingsTransactionsTable.id} IS NOT NULL THEN ${studentsTable.id} END)`)
        )
        .limit(limit)
        .execute();
    } else {
      results = await db
        .select(baseSelect)
        .from(classesTable)
        .leftJoin(studentsTable, eq(studentsTable.class_id, classesTable.id))
        .leftJoin(
          savingsTransactionsTable, 
          and(
            eq(savingsTransactionsTable.student_id, studentsTable.id),
            eq(savingsTransactionsTable.status, 'verified_bank')
          )
        )
        .groupBy(
          classesTable.id,
          classesTable.name,
          classesTable.grade,
          classesTable.wali_kelas_id,
          classesTable.school_id,
          classesTable.created_at,
          classesTable.updated_at
        )
        .orderBy(
          desc(sql`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`),
          desc(sql`COUNT(DISTINCT CASE WHEN ${savingsTransactionsTable.id} IS NOT NULL THEN ${studentsTable.id} END)`)
        )
        .limit(limit)
        .execute();
    }

    return results.map(result => {
      const totalStudents = parseInt(result.total_students);
      const activeStudents = parseInt(result.active_students);
      const totalSavings = parseFloat(result.total_savings);
      
      return {
        class: {
          id: result.class_id,
          school_id: result.class_school_id,
          name: result.class_name,
          grade: result.class_grade,
          wali_kelas_id: result.class_wali_kelas_id,
          created_at: result.class_created_at,
          updated_at: result.class_updated_at
        },
        total_savings: totalSavings,
        active_students: activeStudents,
        avg_savings_per_student: totalStudents > 0 ? totalSavings / totalStudents : 0
      };
    });
  } catch (error) {
    console.error('Top classes retrieval failed:', error);
    throw error;
  }
}

export async function getStudentRanking(studentId: number): Promise<{ rank: number; total_students: number }> {
  try {
    // Get all students with their total savings, ordered by ranking criteria
    const allStudentsQuery = db
      .select({
        student_id: studentsTable.id,
        total_savings: sql<string>`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`,
        transaction_count: sql<string>`COUNT(${savingsTransactionsTable.id})`,
        savings_streak: studentsTable.savings_streak
      })
      .from(studentsTable)
      .leftJoin(
        savingsTransactionsTable, 
        and(
          eq(savingsTransactionsTable.student_id, studentsTable.id),
          eq(savingsTransactionsTable.status, 'verified_bank')
        )
      )
      .groupBy(studentsTable.id, studentsTable.savings_streak)
      .orderBy(
        desc(sql`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`),
        desc(sql`COUNT(${savingsTransactionsTable.id})`),
        desc(studentsTable.savings_streak)
      );

    const allStudents = await allStudentsQuery.execute();

    const studentRank = allStudents.findIndex(student => student.student_id === studentId) + 1;
    const totalStudents = allStudents.length;

    return {
      rank: studentRank > 0 ? studentRank : 0,
      total_students: totalStudents
    };
  } catch (error) {
    console.error('Student ranking retrieval failed:', error);
    throw error;
  }
}

export async function getClassRanking(classId: number): Promise<{ rank: number; total_classes: number }> {
  try {
    // Get all classes with their total savings, ordered by ranking criteria
    const allClassesQuery = db
      .select({
        class_id: classesTable.id,
        total_savings: sql<string>`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`,
        active_students: sql<string>`COUNT(DISTINCT CASE WHEN ${savingsTransactionsTable.id} IS NOT NULL THEN ${studentsTable.id} END)`
      })
      .from(classesTable)
      .leftJoin(studentsTable, eq(studentsTable.class_id, classesTable.id))
      .leftJoin(
        savingsTransactionsTable, 
        and(
          eq(savingsTransactionsTable.student_id, studentsTable.id),
          eq(savingsTransactionsTable.status, 'verified_bank')
        )
      )
      .groupBy(classesTable.id)
      .orderBy(
        desc(sql`COALESCE(SUM(${savingsTransactionsTable.amount}), 0)`),
        desc(sql`COUNT(DISTINCT CASE WHEN ${savingsTransactionsTable.id} IS NOT NULL THEN ${studentsTable.id} END)`)
      );

    const allClasses = await allClassesQuery.execute();

    const classRank = allClasses.findIndex(cls => cls.class_id === classId) + 1;
    const totalClasses = allClasses.length;

    return {
      rank: classRank > 0 ? classRank : 0,
      total_classes: totalClasses
    };
  } catch (error) {
    console.error('Class ranking retrieval failed:', error);
    throw error;
  }
}