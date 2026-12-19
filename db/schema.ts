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
