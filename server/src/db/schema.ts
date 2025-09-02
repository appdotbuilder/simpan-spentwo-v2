import { 
  serial, 
  text, 
  pgTable, 
  timestamp, 
  numeric, 
  integer, 
  boolean,
  pgEnum,
  index
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const userRoleEnum = pgEnum('user_role', ['super_admin', 'admin_sekolah', 'wali_kelas', 'siswa', 'admin_bank']);
export const paymentMethodEnum = pgEnum('payment_method', ['tunai', 'transfer', 'e_wallet']);
export const transactionStatusEnum = pgEnum('transaction_status', ['pending', 'verified_sekolah', 'verified_bank', 'rejected']);
export const bankDepositStatusEnum = pgEnum('bank_deposit_status', ['pending_sekolah', 'pending_bank', 'verified', 'rejected']);

// Schools table
export const schoolsTable = pgTable('schools', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  phone: text('phone'),
  email: text('email'),
  logo_url: text('logo_url'),
  description: text('description'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Teachers table
export const teachersTable = pgTable('teachers', {
  id: serial('id').primaryKey(),
  school_id: integer('school_id').notNull().references(() => schoolsTable.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  nip: text('nip'),
  phone: text('phone'),
  email: text('email'),
  address: text('address'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
}, (table) => ({
  schoolIdIdx: index('teachers_school_id_idx').on(table.school_id),
  nipIdx: index('teachers_nip_idx').on(table.nip)
}));

// Classes table
export const classesTable = pgTable('classes', {
  id: serial('id').primaryKey(),
  school_id: integer('school_id').notNull().references(() => schoolsTable.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  grade: integer('grade').notNull(), // 7, 8, 9 for SMP
  wali_kelas_id: integer('wali_kelas_id').references(() => teachersTable.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
}, (table) => ({
  schoolIdIdx: index('classes_school_id_idx').on(table.school_id),
  waliKelasIdIdx: index('classes_wali_kelas_id_idx').on(table.wali_kelas_id)
}));

// Students table
export const studentsTable = pgTable('students', {
  id: serial('id').primaryKey(),
  class_id: integer('class_id').notNull().references(() => classesTable.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  nisn: text('nisn'),
  nis: text('nis'),
  phone: text('phone'),
  email: text('email'),
  address: text('address'),
  parent_name: text('parent_name'),
  parent_phone: text('parent_phone'),
  balance: numeric('balance', { precision: 10, scale: 2 }).default('0.00').notNull(),
  savings_streak: integer('savings_streak').default(0).notNull(),
  last_savings_date: timestamp('last_savings_date'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
}, (table) => ({
  classIdIdx: index('students_class_id_idx').on(table.class_id),
  nisnIdx: index('students_nisn_idx').on(table.nisn),
  nisIdx: index('students_nis_idx').on(table.nis)
}));

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  username: text('username').unique().notNull(),
  email: text('email').unique().notNull(),
  password_hash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull(),
  school_id: integer('school_id').references(() => schoolsTable.id, { onDelete: 'cascade' }),
  teacher_id: integer('teacher_id').references(() => teachersTable.id, { onDelete: 'cascade' }),
  student_id: integer('student_id').references(() => studentsTable.id, { onDelete: 'cascade' }),
  is_active: boolean('is_active').default(true).notNull(),
  last_login: timestamp('last_login'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
}, (table) => ({
  usernameIdx: index('users_username_idx').on(table.username),
  emailIdx: index('users_email_idx').on(table.email),
  roleIdx: index('users_role_idx').on(table.role)
}));

// Savings transactions table
export const savingsTransactionsTable = pgTable('savings_transactions', {
  id: serial('id').primaryKey(),
  student_id: integer('student_id').notNull().references(() => studentsTable.id, { onDelete: 'cascade' }),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  payment_method: paymentMethodEnum('payment_method').notNull(),
  status: transactionStatusEnum('status').default('pending').notNull(),
  created_by: integer('created_by').notNull().references(() => usersTable.id),
  verified_by_sekolah: integer('verified_by_sekolah').references(() => usersTable.id),
  verified_by_bank: integer('verified_by_bank').references(() => usersTable.id),
  notes: text('notes'),
  rejection_reason: text('rejection_reason'),
  transaction_date: timestamp('transaction_date').defaultNow().notNull(),
  verified_sekolah_at: timestamp('verified_sekolah_at'),
  verified_bank_at: timestamp('verified_bank_at'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
}, (table) => ({
  studentIdIdx: index('savings_transactions_student_id_idx').on(table.student_id),
  statusIdx: index('savings_transactions_status_idx').on(table.status),
  transactionDateIdx: index('savings_transactions_date_idx').on(table.transaction_date),
  createdByIdx: index('savings_transactions_created_by_idx').on(table.created_by)
}));

// Student hopes/aspirations table
export const studentHopesTable = pgTable('student_hopes', {
  id: serial('id').primaryKey(),
  student_id: integer('student_id').notNull().references(() => studentsTable.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  target_amount: numeric('target_amount', { precision: 10, scale: 2 }),
  is_achieved: boolean('is_achieved').default(false).notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
}, (table) => ({
  studentIdIdx: index('student_hopes_student_id_idx').on(table.student_id)
}));

// Bank deposits table
export const bankDepositsTable = pgTable('bank_deposits', {
  id: serial('id').primaryKey(),
  school_id: integer('school_id').notNull().references(() => schoolsTable.id, { onDelete: 'cascade' }),
  total_amount: numeric('total_amount', { precision: 10, scale: 2 }).notNull(),
  deposit_date: timestamp('deposit_date').notNull(),
  status: bankDepositStatusEnum('status').default('pending_sekolah').notNull(),
  verified_by_sekolah: integer('verified_by_sekolah').references(() => usersTable.id),
  verified_by_bank: integer('verified_by_bank').references(() => usersTable.id),
  notes: text('notes'),
  rejection_reason: text('rejection_reason'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
}, (table) => ({
  schoolIdIdx: index('bank_deposits_school_id_idx').on(table.school_id),
  statusIdx: index('bank_deposits_status_idx').on(table.status),
  depositDateIdx: index('bank_deposits_date_idx').on(table.deposit_date)
}));

// Relations
export const schoolsRelations = relations(schoolsTable, ({ many }) => ({
  teachers: many(teachersTable),
  classes: many(classesTable),
  users: many(usersTable),
  bankDeposits: many(bankDepositsTable)
}));

export const teachersRelations = relations(teachersTable, ({ one, many }) => ({
  school: one(schoolsTable, {
    fields: [teachersTable.school_id],
    references: [schoolsTable.id]
  }),
  classes: many(classesTable),
  user: one(usersTable, {
    fields: [teachersTable.id],
    references: [usersTable.teacher_id]
  })
}));

export const classesRelations = relations(classesTable, ({ one, many }) => ({
  school: one(schoolsTable, {
    fields: [classesTable.school_id],
    references: [schoolsTable.id]
  }),
  waliKelas: one(teachersTable, {
    fields: [classesTable.wali_kelas_id],
    references: [teachersTable.id]
  }),
  students: many(studentsTable)
}));

export const studentsRelations = relations(studentsTable, ({ one, many }) => ({
  class: one(classesTable, {
    fields: [studentsTable.class_id],
    references: [classesTable.id]
  }),
  user: one(usersTable, {
    fields: [studentsTable.id],
    references: [usersTable.student_id]
  }),
  savingsTransactions: many(savingsTransactionsTable),
  hopes: many(studentHopesTable)
}));

export const usersRelations = relations(usersTable, ({ one, many }) => ({
  school: one(schoolsTable, {
    fields: [usersTable.school_id],
    references: [schoolsTable.id]
  }),
  teacher: one(teachersTable, {
    fields: [usersTable.teacher_id],
    references: [teachersTable.id]
  }),
  student: one(studentsTable, {
    fields: [usersTable.student_id],
    references: [studentsTable.id]
  }),
  createdTransactions: many(savingsTransactionsTable, {
    relationName: 'createdTransactions'
  }),
  verifiedSekolahTransactions: many(savingsTransactionsTable, {
    relationName: 'verifiedSekolahTransactions'
  }),
  verifiedBankTransactions: many(savingsTransactionsTable, {
    relationName: 'verifiedBankTransactions'
  }),
  verifiedSekolahDeposits: many(bankDepositsTable, {
    relationName: 'verifiedSekolahDeposits'
  }),
  verifiedBankDeposits: many(bankDepositsTable, {
    relationName: 'verifiedBankDeposits'
  })
}));

export const savingsTransactionsRelations = relations(savingsTransactionsTable, ({ one }) => ({
  student: one(studentsTable, {
    fields: [savingsTransactionsTable.student_id],
    references: [studentsTable.id]
  }),
  createdBy: one(usersTable, {
    fields: [savingsTransactionsTable.created_by],
    references: [usersTable.id],
    relationName: 'createdTransactions'
  }),
  verifiedBySekolah: one(usersTable, {
    fields: [savingsTransactionsTable.verified_by_sekolah],
    references: [usersTable.id],
    relationName: 'verifiedSekolahTransactions'
  }),
  verifiedByBank: one(usersTable, {
    fields: [savingsTransactionsTable.verified_by_bank],
    references: [usersTable.id],
    relationName: 'verifiedBankTransactions'
  })
}));

export const studentHopesRelations = relations(studentHopesTable, ({ one }) => ({
  student: one(studentsTable, {
    fields: [studentHopesTable.student_id],
    references: [studentsTable.id]
  })
}));

export const bankDepositsRelations = relations(bankDepositsTable, ({ one }) => ({
  school: one(schoolsTable, {
    fields: [bankDepositsTable.school_id],
    references: [schoolsTable.id]
  }),
  verifiedBySekolah: one(usersTable, {
    fields: [bankDepositsTable.verified_by_sekolah],
    references: [usersTable.id],
    relationName: 'verifiedSekolahDeposits'
  }),
  verifiedByBank: one(usersTable, {
    fields: [bankDepositsTable.verified_by_bank],
    references: [usersTable.id],
    relationName: 'verifiedBankDeposits'
  })
}));

// Export all tables for drizzle relations
export const tables = {
  schools: schoolsTable,
  teachers: teachersTable,
  classes: classesTable,
  students: studentsTable,
  users: usersTable,
  savingsTransactions: savingsTransactionsTable,
  studentHopes: studentHopesTable,
  bankDeposits: bankDepositsTable
};