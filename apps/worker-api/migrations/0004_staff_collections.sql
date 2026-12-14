CREATE TABLE `staff_collection_members` (
	`collection_id` text NOT NULL,
	`staff_id` text NOT NULL,
	`position` integer NOT NULL,
	PRIMARY KEY(`collection_id`, `staff_id`),
	FOREIGN KEY (`collection_id`) REFERENCES `staff_collections`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`staff_id`) REFERENCES `staff`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `staff_collection_members_staff_idx` ON `staff_collection_members` (`staff_id`);--> statement-breakpoint
CREATE TABLE `staff_collections` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`request_key` text NOT NULL,
	`selection_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `staff_collections_shop_request_unique` ON `staff_collections` (`shop_id`,`request_key`);