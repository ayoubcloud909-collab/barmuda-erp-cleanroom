CREATE TABLE `company_settings` (
	`companyId` varchar(24) NOT NULL,
	`enableStrictShiftLock` boolean NOT NULL DEFAULT false,
	`requireCancelReason` boolean NOT NULL DEFAULT false,
	`updatedBy` int,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `company_settings_companyId` PRIMARY KEY(`companyId`)
);
--> statement-breakpoint
ALTER TABLE `company_settings` ADD CONSTRAINT `company_settings_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `company_settings` ADD CONSTRAINT `company_settings_updatedBy_users_id_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;