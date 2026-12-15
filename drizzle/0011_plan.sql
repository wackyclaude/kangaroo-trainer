CREATE TABLE `plan_snapshot` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`profile_id` integer NOT NULL,
	`kind` text NOT NULL,
	`day` text NOT NULL,
	`session_id` integer,
	`data` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `profile`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `plan_snapshot_profile_idx` ON `plan_snapshot` (`profile_id`,`kind`,`day`);--> statement-breakpoint
ALTER TABLE `profile` ADD `ask_ai` integer DEFAULT false NOT NULL;