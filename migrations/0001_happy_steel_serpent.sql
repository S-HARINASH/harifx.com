CREATE TABLE `limits` (
	`key` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`until` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `logins` (
	`token` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`role` text NOT NULL,
	`epoch` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`main` text NOT NULL,
	`visitor` text,
	`avatar` text,
	`epoch` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_name_unique` ON `profiles` (`name`);--> statement-breakpoint
ALTER TABLE `trades` ADD `owner` text DEFAULT 'legacy' NOT NULL;--> statement-breakpoint
CREATE INDEX `trade_owner` ON `trades` (`owner`);