import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';

// Import schemas
import { z } from 'zod';
import { 
  loginInputSchema,
  createSchoolInputSchema,
  updateSchoolInputSchema,
  createTeacherInputSchema,
  updateTeacherInputSchema,
  createClassInputSchema,
  updateClassInputSchema,
  createStudentInputSchema,
  updateStudentInputSchema,
  createUserInputSchema,
  updateUserInputSchema,
  resetPasswordInputSchema,
  createSavingsTransactionInputSchema,
  updateSavingsTransactionInputSchema,
  verifySavingsTransactionInputSchema,
  createStudentHopeInputSchema,
  updateStudentHopeInputSchema,
  createBankDepositInputSchema
} from './schema';

// Import handlers
import { login, logout } from './handlers/auth';
import { 
  getSchools, 
  getSchool, 
  createSchool, 
  updateSchool, 
  deleteSchool 
} from './handlers/school';
import { 
  getTeachers, 
  getTeacher, 
  createTeacher, 
  updateTeacher, 
  deleteTeacher 
} from './handlers/teacher';
import { 
  getClasses, 
  getClass, 
  createClass, 
  updateClass, 
  deleteClass 
} from './handlers/class';
import { 
  getStudents, 
  getStudent, 
  searchStudents, 
  createStudent, 
  updateStudent, 
  deleteStudent 
} from './handlers/student';
import { 
  getUsers, 
  getUser, 
  createUser, 
  updateUser, 
  deleteUser, 
  resetPassword 
} from './handlers/user';
import { 
  getSavingsTransactions, 
  getSavingsTransaction, 
  createSavingsTransaction, 
  updateSavingsTransaction, 
  deleteSavingsTransaction, 
  verifySavingsTransaction, 
  getSavingsHistory 
} from './handlers/savings_transaction';
import { 
  getStudentHopes, 
  getStudentHope, 
  createStudentHope, 
  updateStudentHope, 
  deleteStudentHope, 
  markHopeAsAchieved 
} from './handlers/student_hope';
import { 
  getBankDeposits, 
  getBankDeposit, 
  createBankDeposit, 
  verifyBankDepositBySekolah, 
  verifyBankDepositByBank 
} from './handlers/bank_deposit';
import { 
  getSuperAdminDashboard, 
  getWaliKelasDashboard, 
  getStudentDashboard, 
  getAdminBankDashboard, 
  getAdminSekolahDashboard 
} from './handlers/dashboard';
import { 
  getLeaderboard, 
  getTopStudents, 
  getTopClasses, 
  getStudentRanking, 
  getClassRanking 
} from './handlers/leaderboard';
import { 
  generateClassReport, 
  generateSchoolReport, 
  generateBankReport, 
  generateStudentReport 
} from './handlers/reports';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Authentication
  login: publicProcedure
    .input(loginInputSchema)
    .mutation(({ input }) => login(input)),
  
  logout: publicProcedure
    .input(z.number())
    .mutation(({ input }) => logout(input)),

  // School management
  getSchools: publicProcedure
    .query(() => getSchools()),
  
  getSchool: publicProcedure
    .input(z.number())
    .query(({ input }) => getSchool(input)),
  
  createSchool: publicProcedure
    .input(createSchoolInputSchema)
    .mutation(({ input }) => createSchool(input)),
  
  updateSchool: publicProcedure
    .input(updateSchoolInputSchema)
    .mutation(({ input }) => updateSchool(input)),
  
  deleteSchool: publicProcedure
    .input(z.number())
    .mutation(({ input }) => deleteSchool(input)),

  // Teacher management
  getTeachers: publicProcedure
    .input(z.number().optional())
    .query(({ input }) => getTeachers(input)),
  
  getTeacher: publicProcedure
    .input(z.number())
    .query(({ input }) => getTeacher(input)),
  
  createTeacher: publicProcedure
    .input(createTeacherInputSchema)
    .mutation(({ input }) => createTeacher(input)),
  
  updateTeacher: publicProcedure
    .input(updateTeacherInputSchema)
    .mutation(({ input }) => updateTeacher(input)),
  
  deleteTeacher: publicProcedure
    .input(z.number())
    .mutation(({ input }) => deleteTeacher(input)),

  // Class management
  getClasses: publicProcedure
    .input(z.number().optional())
    .query(({ input }) => getClasses(input)),
  
  getClass: publicProcedure
    .input(z.number())
    .query(({ input }) => getClass(input)),
  
  createClass: publicProcedure
    .input(createClassInputSchema)
    .mutation(({ input }) => createClass(input)),
  
  updateClass: publicProcedure
    .input(updateClassInputSchema)
    .mutation(({ input }) => updateClass(input)),
  
  deleteClass: publicProcedure
    .input(z.number())
    .mutation(({ input }) => deleteClass(input)),

  // Student management
  getStudents: publicProcedure
    .input(z.number().optional())
    .query(({ input }) => getStudents(input)),
  
  getStudent: publicProcedure
    .input(z.number())
    .query(({ input }) => getStudent(input)),
  
  searchStudents: publicProcedure
    .input(z.object({ query: z.string(), classId: z.number().optional() }))
    .query(({ input }) => searchStudents(input.query, input.classId)),
  
  createStudent: publicProcedure
    .input(createStudentInputSchema)
    .mutation(({ input }) => createStudent(input)),
  
  updateStudent: publicProcedure
    .input(updateStudentInputSchema)
    .mutation(({ input }) => updateStudent(input)),
  
  deleteStudent: publicProcedure
    .input(z.number())
    .mutation(({ input }) => deleteStudent(input)),

  // User management
  getUsers: publicProcedure
    .input(z.string().optional())
    .query(({ input }) => getUsers(input)),
  
  getUser: publicProcedure
    .input(z.number())
    .query(({ input }) => getUser(input)),
  
  createUser: publicProcedure
    .input(createUserInputSchema)
    .mutation(({ input }) => createUser(input)),
  
  updateUser: publicProcedure
    .input(updateUserInputSchema)
    .mutation(({ input }) => updateUser(input)),
  
  deleteUser: publicProcedure
    .input(z.number())
    .mutation(({ input }) => deleteUser(input)),
  
  resetPassword: publicProcedure
    .input(resetPasswordInputSchema)
    .mutation(({ input }) => resetPassword(input)),

  // Savings transactions
  getSavingsTransactions: publicProcedure
    .input(z.object({ studentId: z.number().optional(), status: z.string().optional() }))
    .query(({ input }) => getSavingsTransactions(input.studentId, input.status)),
  
  getSavingsTransaction: publicProcedure
    .input(z.number())
    .query(({ input }) => getSavingsTransaction(input)),
  
  createSavingsTransaction: publicProcedure
    .input(z.object({ transaction: createSavingsTransactionInputSchema, createdBy: z.number() }))
    .mutation(({ input }) => createSavingsTransaction(input.transaction, input.createdBy)),
  
  updateSavingsTransaction: publicProcedure
    .input(updateSavingsTransactionInputSchema)
    .mutation(({ input }) => updateSavingsTransaction(input)),
  
  deleteSavingsTransaction: publicProcedure
    .input(z.number())
    .mutation(({ input }) => deleteSavingsTransaction(input)),
  
  verifySavingsTransaction: publicProcedure
    .input(z.object({ 
      transaction: verifySavingsTransactionInputSchema, 
      verifiedBy: z.number(), 
      role: z.enum(['sekolah', 'bank']) 
    }))
    .mutation(({ input }) => verifySavingsTransaction(input.transaction, input.verifiedBy, input.role)),
  
  getSavingsHistory: publicProcedure
    .input(z.number())
    .query(({ input }) => getSavingsHistory(input)),

  // Student hopes/aspirations
  getStudentHopes: publicProcedure
    .input(z.number())
    .query(({ input }) => getStudentHopes(input)),
  
  getStudentHope: publicProcedure
    .input(z.number())
    .query(({ input }) => getStudentHope(input)),
  
  createStudentHope: publicProcedure
    .input(createStudentHopeInputSchema)
    .mutation(({ input }) => createStudentHope(input)),
  
  updateStudentHope: publicProcedure
    .input(updateStudentHopeInputSchema)
    .mutation(({ input }) => updateStudentHope(input)),
  
  deleteStudentHope: publicProcedure
    .input(z.number())
    .mutation(({ input }) => deleteStudentHope(input)),
  
  markHopeAsAchieved: publicProcedure
    .input(z.number())
    .mutation(({ input }) => markHopeAsAchieved(input)),

  // Bank deposits
  getBankDeposits: publicProcedure
    .input(z.object({ schoolId: z.number().optional(), status: z.string().optional() }))
    .query(({ input }) => getBankDeposits(input.schoolId, input.status)),
  
  getBankDeposit: publicProcedure
    .input(z.number())
    .query(({ input }) => getBankDeposit(input)),
  
  createBankDeposit: publicProcedure
    .input(createBankDepositInputSchema)
    .mutation(({ input }) => createBankDeposit(input)),
  
  verifyBankDepositBySekolah: publicProcedure
    .input(z.object({ 
      depositId: z.number(), 
      verifiedBy: z.number(), 
      action: z.enum(['approve', 'reject']),
      rejectionReason: z.string().optional()
    }))
    .mutation(({ input }) => verifyBankDepositBySekolah(input.depositId, input.verifiedBy, input.action, input.rejectionReason)),
  
  verifyBankDepositByBank: publicProcedure
    .input(z.object({ 
      depositId: z.number(), 
      verifiedBy: z.number(), 
      action: z.enum(['approve', 'reject']),
      rejectionReason: z.string().optional()
    }))
    .mutation(({ input }) => verifyBankDepositByBank(input.depositId, input.verifiedBy, input.action, input.rejectionReason)),

  // Dashboard data
  getSuperAdminDashboard: publicProcedure
    .query(() => getSuperAdminDashboard()),
  
  getWaliKelasDashboard: publicProcedure
    .input(z.number())
    .query(({ input }) => getWaliKelasDashboard(input)),
  
  getStudentDashboard: publicProcedure
    .input(z.number())
    .query(({ input }) => getStudentDashboard(input)),
  
  getAdminBankDashboard: publicProcedure
    .query(() => getAdminBankDashboard()),
  
  getAdminSekolahDashboard: publicProcedure
    .input(z.number())
    .query(({ input }) => getAdminSekolahDashboard(input)),

  // Leaderboard
  getLeaderboard: publicProcedure
    .input(z.number().optional())
    .query(({ input }) => getLeaderboard(input)),
  
  getTopStudents: publicProcedure
    .input(z.object({ limit: z.number().default(10), schoolId: z.number().optional() }))
    .query(({ input }) => getTopStudents(input.limit, input.schoolId)),
  
  getTopClasses: publicProcedure
    .input(z.object({ limit: z.number().default(10), schoolId: z.number().optional() }))
    .query(({ input }) => getTopClasses(input.limit, input.schoolId)),
  
  getStudentRanking: publicProcedure
    .input(z.number())
    .query(({ input }) => getStudentRanking(input)),
  
  getClassRanking: publicProcedure
    .input(z.number())
    .query(({ input }) => getClassRanking(input)),

  // Reports
  generateClassReport: publicProcedure
    .input(z.object({ 
      classId: z.number(), 
      startDate: z.date().optional(), 
      endDate: z.date().optional() 
    }))
    .mutation(({ input }) => generateClassReport(input.classId, input.startDate, input.endDate)),
  
  generateSchoolReport: publicProcedure
    .input(z.object({ 
      schoolId: z.number(), 
      startDate: z.date().optional(), 
      endDate: z.date().optional() 
    }))
    .mutation(({ input }) => generateSchoolReport(input.schoolId, input.startDate, input.endDate)),
  
  generateBankReport: publicProcedure
    .input(z.object({ 
      startDate: z.date().optional(), 
      endDate: z.date().optional() 
    }))
    .mutation(({ input }) => generateBankReport(input.startDate, input.endDate)),
  
  generateStudentReport: publicProcedure
    .input(z.object({ 
      studentId: z.number(), 
      startDate: z.date().optional(), 
      endDate: z.date().optional() 
    }))
    .mutation(({ input }) => generateStudentReport(input.studentId, input.startDate, input.endDate))
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();