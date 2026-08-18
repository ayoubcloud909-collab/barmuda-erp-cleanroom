CREATE TABLE `audit_events` (
	`id` varchar(24) NOT NULL,
	`actorUserId` int NOT NULL,
	`action` varchar(96) NOT NULL,
	`subjectType` varchar(96) NOT NULL,
	`subjectId` varchar(96) NOT NULL,
	`requestId` varchar(96),
	`metadata` json,
	`occurredAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `customer_accounts` (
	`id` varchar(24) NOT NULL,
	`customerId` varchar(24) NOT NULL,
	`currency` enum('LYD','USD') NOT NULL,
	`openingBalance` decimal(18,3) NOT NULL DEFAULT '0.000',
	`status` enum('active','closed') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `customer_accounts_id` PRIMARY KEY(`id`),
	CONSTRAINT `customer_accounts_currency_idx` UNIQUE(`customerId`,`currency`)
);
--> statement-breakpoint
CREATE TABLE `customers` (
	`id` varchar(24) NOT NULL,
	`displayName` varchar(200) NOT NULL,
	`kind` enum('person','business') NOT NULL,
	`status` enum('active','archived') NOT NULL DEFAULT 'active',
	`phone` varchar(32),
	`email` varchar(320),
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `customers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `name` varchar(320);--> statement-breakpoint
ALTER TABLE `audit_events` ADD CONSTRAINT `audit_events_actorUserId_users_id_fk` FOREIGN KEY (`actorUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `customer_accounts` ADD CONSTRAINT `customer_accounts_customerId_customers_id_fk` FOREIGN KEY (`customerId`) REFERENCES `customers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `customers` ADD CONSTRAINT `customers_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `audit_subject_idx` ON `audit_events` (`subjectType`,`subjectId`);--> statement-breakpoint
CREATE INDEX `audit_actor_idx` ON `audit_events` (`actorUserId`);--> statement-breakpoint
CREATE INDEX `customers_display_name_idx` ON `customers` (`displayName`);--> statement-breakpoint
CREATE INDEX `customers_status_idx` ON `customers` (`status`);