import { z } from 'zod';

// User roles enum
export const userRoleSchema = z.enum(['super_admin', 'admin_sekolah', 'wali_kelas', 'siswa', 'admin_bank']);
export type UserRole = z.infer<typeof userRoleSchema>;

// Payment methods enum
export const paymentMethodSchema = z.enum(['tunai', 'transfer', 'e_wallet']);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

// Transaction status enum
export const transactionStatusSchema = z.enum(['pending', 'verified_sekolah', 'verified_bank', 'rejected']);
export type TransactionStatus = z.infer<typeof transactionStatusSchema>;

// School schema
export const schoolSchema = z.object({
  id: z.number(),
  name: z.string(),
  address: z.string(),
  phone: z.string().nullable(),
  email: z.string().email().nullable(),
  logo_url: z.string().nullable(),
  description: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type School = z.infer<typeof schoolSchema>;

export const createSchoolInputSchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1),
  phone: z.string().nullable(),
  email: z.string().email().nullable(),
  logo_url: z.string().nullable(),
  description: z.string().nullable()
});

export type CreateSchoolInput = z.infer<typeof createSchoolInputSchema>;

export const updateSchoolInputSchema = z.object({
  id: z.number(),
  name: z.string().min(1).optional(),
  address: z.string().min(1).optional(),
  phone: z.string().nullable().optional(),
  email: z.string().email().nullable().optional(),
  logo_url: z.string().nullable().optional(),
  description: z.string().nullable().optional()
});

export type UpdateSchoolInput = z.infer<typeof updateSchoolInputSchema>;

// Teacher/Guru schema
export const teacherSchema = z.object({
  id: z.number(),
  school_id: z.number(),
  name: z.string(),
  nip: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().email().nullable(),
  address: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Teacher = z.infer<typeof teacherSchema>;

export const createTeacherInputSchema = z.object({
  school_id: z.number(),
  name: z.string().min(1),
  nip: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().email().nullable(),
  address: z.string().nullable()
});

export type CreateTeacherInput = z.infer<typeof createTeacherInputSchema>;

export const updateTeacherInputSchema = z.object({
  id: z.number(),
  name: z.string().min(1).optional(),
  nip: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().email().nullable().optional(),
  address: z.string().nullable().optional()
});

export type UpdateTeacherInput = z.infer<typeof updateTeacherInputSchema>;

// Class schema
export const classSchema = z.object({
  id: z.number(),
  school_id: z.number(),
  name: z.string(),
  grade: z.number().int(),
  wali_kelas_id: z.number().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Class = z.infer<typeof classSchema>;

export const createClassInputSchema = z.object({
  school_id: z.number(),
  name: z.string().min(1),
  grade: z.number().int().min(7).max(9), // SMP grades 7-9
  wali_kelas_id: z.number().nullable()
});

export type CreateClassInput = z.infer<typeof createClassInputSchema>;

export const updateClassInputSchema = z.object({
  id: z.number(),
  name: z.string().min(1).optional(),
  grade: z.number().int().min(7).max(9).optional(),
  wali_kelas_id: z.number().nullable().optional()
});

export type UpdateClassInput = z.infer<typeof updateClassInputSchema>;

// Student schema
export const studentSchema = z.object({
  id: z.number(),
  class_id: z.number(),
  name: z.string(),
  nisn: z.string().nullable(),
  nis: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().email().nullable(),
  address: z.string().nullable(),
  parent_name: z.string().nullable(),
  parent_phone: z.string().nullable(),
  balance: z.number(),
  savings_streak: z.number().int(),
  last_savings_date: z.coerce.date().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Student = z.infer<typeof studentSchema>;

export const createStudentInputSchema = z.object({
  class_id: z.number(),
  name: z.string().min(1),
  nisn: z.string().nullable(),
  nis: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().email().nullable(),
  address: z.string().nullable(),
  parent_name: z.string().nullable(),
  parent_phone: z.string().nullable()
});

export type CreateStudentInput = z.infer<typeof createStudentInputSchema>;

export const updateStudentInputSchema = z.object({
  id: z.number(),
  name: z.string().min(1).optional(),
  nisn: z.string().nullable().optional(),
  nis: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().email().nullable().optional(),
  address: z.string().nullable().optional(),
  parent_name: z.string().nullable().optional(),
  parent_phone: z.string().nullable().optional()
});

export type UpdateStudentInput = z.infer<typeof updateStudentInputSchema>;

// User schema
export const userSchema = z.object({
  id: z.number(),
  username: z.string(),
  email: z.string().email(),
  password_hash: z.string(),
  role: userRoleSchema,
  school_id: z.number().nullable(),
  teacher_id: z.number().nullable(),
  student_id: z.number().nullable(),
  is_active: z.boolean(),
  last_login: z.coerce.date().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

export const createUserInputSchema = z.object({
  username: z.string().min(3),
  email: z.string().email(),
  password: z.string().min(6),
  role: userRoleSchema,
  school_id: z.number().nullable(),
  teacher_id: z.number().nullable(),
  student_id: z.number().nullable(),
  is_active: z.boolean().default(true)
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;

export const updateUserInputSchema = z.object({
  id: z.number(),
  username: z.string().min(3).optional(),
  email: z.string().email().optional(),
  role: userRoleSchema.optional(),
  is_active: z.boolean().optional()
});

export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;

export const resetPasswordInputSchema = z.object({
  user_id: z.number(),
  new_password: z.string().min(6)
});

export type ResetPasswordInput = z.infer<typeof resetPasswordInputSchema>;

// Savings transaction schema
export const savingsTransactionSchema = z.object({
  id: z.number(),
  student_id: z.number(),
  amount: z.number(),
  payment_method: paymentMethodSchema,
  status: transactionStatusSchema,
  created_by: z.number(),
  verified_by_sekolah: z.number().nullable(),
  verified_by_bank: z.number().nullable(),
  notes: z.string().nullable(),
  rejection_reason: z.string().nullable(),
  transaction_date: z.coerce.date(),
  verified_sekolah_at: z.coerce.date().nullable(),
  verified_bank_at: z.coerce.date().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type SavingsTransaction = z.infer<typeof savingsTransactionSchema>;

export const createSavingsTransactionInputSchema = z.object({
  student_id: z.number(),
  amount: z.number().positive(),
  payment_method: paymentMethodSchema,
  notes: z.string().nullable()
});

export type CreateSavingsTransactionInput = z.infer<typeof createSavingsTransactionInputSchema>;

export const updateSavingsTransactionInputSchema = z.object({
  id: z.number(),
  amount: z.number().positive().optional(),
  payment_method: paymentMethodSchema.optional(),
  notes: z.string().nullable().optional()
});

export type UpdateSavingsTransactionInput = z.infer<typeof updateSavingsTransactionInputSchema>;

export const verifySavingsTransactionInputSchema = z.object({
  transaction_id: z.number(),
  action: z.enum(['approve', 'reject']),
  rejection_reason: z.string().nullable()
});

export type VerifySavingsTransactionInput = z.infer<typeof verifySavingsTransactionInputSchema>;

// Student hopes/aspirations schema
export const studentHopeSchema = z.object({
  id: z.number(),
  student_id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  target_amount: z.number().nullable(),
  is_achieved: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type StudentHope = z.infer<typeof studentHopeSchema>;

export const createStudentHopeInputSchema = z.object({
  student_id: z.number(),
  title: z.string().min(1),
  description: z.string().nullable(),
  target_amount: z.number().positive().nullable()
});

export type CreateStudentHopeInput = z.infer<typeof createStudentHopeInputSchema>;

export const updateStudentHopeInputSchema = z.object({
  id: z.number(),
  title: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  target_amount: z.number().positive().nullable().optional(),
  is_achieved: z.boolean().optional()
});

export type UpdateStudentHopeInput = z.infer<typeof updateStudentHopeInputSchema>;

// Bank deposit verification schema
export const bankDepositSchema = z.object({
  id: z.number(),
  school_id: z.number(),
  total_amount: z.number(),
  deposit_date: z.coerce.date(),
  status: z.enum(['pending_sekolah', 'pending_bank', 'verified', 'rejected']),
  verified_by_sekolah: z.number().nullable(),
  verified_by_bank: z.number().nullable(),
  notes: z.string().nullable(),
  rejection_reason: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type BankDeposit = z.infer<typeof bankDepositSchema>;

export const createBankDepositInputSchema = z.object({
  school_id: z.number(),
  total_amount: z.number().positive(),
  deposit_date: z.coerce.date(),
  notes: z.string().nullable()
});

export type CreateBankDepositInput = z.infer<typeof createBankDepositInputSchema>;

// Login schema
export const loginInputSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1)
});

export type LoginInput = z.infer<typeof loginInputSchema>;

export const loginResponseSchema = z.object({
  user: userSchema,
  token: z.string()
});

export type LoginResponse = z.infer<typeof loginResponseSchema>;

// Dashboard data schemas
export const superAdminDashboardSchema = z.object({
  total_schools: z.number().int(),
  total_teachers: z.number().int(),
  total_students: z.number().int(),
  total_savings: z.number(),
  pending_transactions: z.number().int(),
  monthly_savings: z.array(z.object({
    month: z.string(),
    amount: z.number()
  }))
});

export type SuperAdminDashboard = z.infer<typeof superAdminDashboardSchema>;

export const waliKelasDashboardSchema = z.object({
  class_info: classSchema,
  total_students: z.number().int(),
  class_total_savings: z.number(),
  active_savers: z.number().int(),
  monthly_class_savings: z.array(z.object({
    month: z.string(),
    amount: z.number()
  }))
});

export type WaliKelasDashboard = z.infer<typeof waliKelasDashboardSchema>;

export const studentDashboardSchema = z.object({
  student_info: studentSchema,
  recent_transactions: z.array(savingsTransactionSchema),
  hopes: z.array(studentHopeSchema),
  monthly_savings: z.array(z.object({
    month: z.string(),
    amount: z.number()
  }))
});

export type StudentDashboard = z.infer<typeof studentDashboardSchema>;

export const adminBankDashboardSchema = z.object({
  total_managed_savings: z.number(),
  pending_verifications: z.number().int(),
  recent_deposits: z.array(bankDepositSchema),
  monthly_deposits: z.array(z.object({
    month: z.string(),
    amount: z.number()
  }))
});

export type AdminBankDashboard = z.infer<typeof adminBankDashboardSchema>;

// Leaderboard schemas
export const leaderboardStudentSchema = z.object({
  student: studentSchema,
  total_savings: z.number(),
  transaction_count: z.number().int(),
  savings_streak: z.number().int()
});

export type LeaderboardStudent = z.infer<typeof leaderboardStudentSchema>;

export const leaderboardClassSchema = z.object({
  class: classSchema,
  total_savings: z.number(),
  active_students: z.number().int(),
  avg_savings_per_student: z.number()
});

export type LeaderboardClass = z.infer<typeof leaderboardClassSchema>;

export const leaderboardResponseSchema = z.object({
  top_students: z.array(leaderboardStudentSchema),
  top_classes: z.array(leaderboardClassSchema)
});

export type LeaderboardResponse = z.infer<typeof leaderboardResponseSchema>;