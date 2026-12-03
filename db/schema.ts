import {
  bigint,
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  customType,
  date,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/** bytea: grava como texto hexadecimal e aceita Buffer ou hex na leitura. */
const bytea = customType<{ data: Buffer; driverData: Buffer | string }>({
  dataType: () => "bytea",
  toDriver: (value) => "\\x" + value.toString("hex"),
  fromDriver: (value) =>
    Buffer.isBuffer(value) ? value : Buffer.from(String(value).replace(/^\\x/, ""), "hex"),
});

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ---------- Login (Better Auth) ---------- */

export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    role: text("role", { enum: ["superadmin", "admin", "user"] }).notNull().default("user"),
    status: text("status", { enum: ["active", "blocked"] }).notNull().default("active"),
    createdBy: text("created_by").references((): AnyPgColumn => user.id, { onDelete: "cascade" }),
    /** Família: admins da mesma família veem os mesmos filhos. É o id do primeiro admin dela. */
    groupId: text("group_id"),
    /** Filho criado pelo admin que ainda não tem conta: existe para receber tarefas até o link ser usado. */
    pending: boolean("pending").notNull().default(false),
    /** Filho aparece (e vê) a lista de conquistas dos participantes. O admin escolhe e pode mudar. */
    rankingVisible: boolean("ranking_visible").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("user_created_by_idx").on(t.createdBy), index("user_group_id_idx").on(t.groupId)],
);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* ---------- Convites ---------- */

export const invite = pgTable(
  "invite",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    role: text("role", { enum: ["admin", "user"] }).notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    usedBy: text("used_by").references(() => user.id, { onDelete: "set null" }),
    /** Convite de filho: o filho (ainda sem conta) que quem abrir o link vai assumir. */
    childId: text("child_id").references(() => user.id, { onDelete: "cascade" }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    /** Convite de admin: os filhos que ele vai ver. Vazio/nulo: os que quem convidou vê. */
    accessChildIds: text("access_child_ids").array(),
    tokenHash: text("token_hash").notNull(),
  },
  (t) => [
    uniqueIndex("invite_token_hash_idx").on(t.tokenHash),
    index("invite_created_by_idx").on(t.createdBy),
  ],
);

/* ---------- Log de erros ---------- */

export const errorLog = pgTable(
  "error_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    count: integer("count").notNull().default(1),
    level: text("level", { enum: ["error", "warn"] }).notNull().default("error"),
    source: text("source", { enum: ["server", "client"] }).notNull(),
    route: text("route").notNull(),
    message: text("message").notNull(),
    stack: text("stack"),
    resolved: boolean("resolved").notNull().default(false),
  },
  (t) => [
    uniqueIndex("error_log_route_message_idx").on(t.route, t.message),
    index("error_log_resolved_last_seen_idx").on(t.resolved, t.lastSeenAt),
  ],
);

/* ---------- Foto de perfil ---------- */

export const profilePhoto = pgTable("profile_photo", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  contentType: text("content_type").notNull(),
  bytes: bytea("bytes").notNull(),
  updatedAt: updatedAt(),
});

/* ---------- Tarefas ---------- */

export const task = pgTable(
  "task",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    /** Sete dias num número: bit 0 = Seg ... bit 6 = Dom. */
    days: integer("days").notNull(),
    position: integer("position").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("task_user_id_idx").on(t.userId)],
);

export const taskCheck = pgTable(
  "task_check",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => task.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    status: text("status", { enum: ["pending", "done"] }).notNull().default("pending"),
    doneAt: timestamp("done_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("task_check_task_date_idx").on(t.taskId, t.date),
    index("task_check_user_date_idx").on(t.userId, t.date),
  ],
);

/* ---------- Conquistas ---------- */

/**
 * Estrela (um dia), medalha (uma semana) e taça (um mês) ganhas por um filho.
 * `periodKey`: o dia (AAAA-MM-DD), a segunda-feira da semana ou o mês (AAAA-MM).
 */
export const achievement = pgTable(
  "achievement",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["star", "medal", "trophy"] }).notNull(),
    periodKey: text("period_key").notNull(),
    earnedAt: timestamp("earned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("achievement_user_kind_period_idx").on(t.userId, t.kind, t.periodKey)],
);

/** Dia abonado pelo admin (imprevisto): não conta como falha para medalha e taça. */
export const dayExcuse = pgTable(
  "day_excuse",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    reason: text("reason").notNull().default(""),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("day_excuse_user_date_idx").on(t.userId, t.date)],
);

/**
 * Admin da mesma família que vê só alguns filhos (o admin fundador vê todos, sem linhas aqui).
 * Cada linha: este admin enxerga e cuida deste filho.
 */
export const adminChildAccess = pgTable(
  "admin_child_access",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminId: text("admin_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    childId: text("child_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("admin_child_access_idx").on(t.adminId, t.childId), index("admin_child_access_child_idx").on(t.childId)],
);
