CREATE TABLE `profile_images` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `shops` ADD `images` text;--> statement-breakpoint
ALTER TABLE `staff` ADD `images` text;