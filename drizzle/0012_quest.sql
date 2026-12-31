CREATE TABLE `boost_done` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`profile_id` integer NOT NULL,
	`theme` text NOT NULL,
	`right` integer NOT NULL,
	`of` integer NOT NULL,
	`done_at` integer NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `profile`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `boost_done_profile_idx` ON `boost_done` (`profile_id`,`theme`);--> statement-breakpoint
ALTER TABLE `profile` ADD `quest` integer DEFAULT false NOT NULL;