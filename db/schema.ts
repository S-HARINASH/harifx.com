import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
export const trades = sqliteTable(
  "trades",
  {
    id: text("id").primaryKey(),
    data: text("data").notNull(),
    owner: text("owner").notNull().default("legacy"),
  },
  (t) => [index("trade_owner").on(t.owner)],
);
export const profiles = sqliteTable("profiles", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  main: text("main").notNull(),
  visitor: text("visitor"),
  permissions: text("permissions"),
  recovery: text("recovery"),
  avatar: text("avatar"),
  epoch: integer("epoch").notNull().default(0),
});
export const logins = sqliteTable("logins", {
  token: text("token").primaryKey(),
  uid: text("uid").notNull(),
  role: text("role").notNull(),
  epoch: integer("epoch").notNull(),
  expires: integer("expires").notNull(),
});
export const limits = sqliteTable("limits", {
  key: text("key").primaryKey(),
  hits: integer("hits").notNull(),
  until: integer("until").notNull(),
});
export const deleted = sqliteTable("deleted_trades", {
 id:text("id").primaryKey(), uid:text("uid").notNull(), data:text("data").notNull(), removed:integer("removed").notNull()
}, t=>[index("deleted_owner").on(t.uid)])
export const visits = sqliteTable("login_history", {
 id:text("id").primaryKey(), uid:text("uid").notNull(), ref:text("ref").notNull(), role:text("role").notNull(), device:text("device").notNull(), started:integer("started").notNull()
}, t=>[index("history_owner").on(t.uid)])
