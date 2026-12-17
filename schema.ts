import {
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const folders = pgTable(
  "folders",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 180 }).notNull().unique(),
    name: varchar("name", { length: 200 }).notNull(),
    description: text("description"),
    downloadCount: integer("download_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("folders_created_at_idx").on(table.createdAt)],
);

export const photos = pgTable(
  "photos",
  {
    id: serial("id").primaryKey(),
    folderId: integer("folder_id")
      .notNull()
      .references(() => folders.id, { onDelete: "cascade" }),
    // Name of the file on disk (uuid + extension), never exposed publicly.
    storageKey: varchar("storage_key", { length: 120 }).notNull(),
    originalName: varchar("original_name", { length: 300 }).notNull(),
    mimeType: varchar("mime_type", { length: 100 }).notNull(),
    size: integer("size").notNull(),
    width: integer("width"),
    height: integer("height"),
    hasThumb: integer("has_thumb").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("photos_folder_idx").on(table.folderId),
    index("photos_created_at_idx").on(table.createdAt),
  ],
);

export type Folder = typeof folders.$inferSelect;
export type Photo = typeof photos.$inferSelect;
