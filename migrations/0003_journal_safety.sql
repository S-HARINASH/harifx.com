CREATE TABLE `deleted_trades` (
	`id` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`data` text NOT NULL,
	`removed` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `deleted_owner` ON `deleted_trades` (`uid`);--> statement-breakpoint
CREATE TABLE `login_history` (
	`id` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`ref` text NOT NULL,
	`role` text NOT NULL,
	`device` text NOT NULL,
	`started` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `history_owner` ON `login_history` (`uid`);