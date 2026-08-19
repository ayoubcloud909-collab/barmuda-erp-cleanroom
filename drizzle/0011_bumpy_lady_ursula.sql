CREATE TABLE `shifts` (
	`id` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`branchId` varchar(24) NOT NULL,
	`treasuryId` varchar(24) NOT NULL,
	`cashierUserId` int NOT NULL,
	`status` enum('open','closed') NOT NULL DEFAULT 'open',
	`openedAt` timestamp NOT NULL DEFAULT (now()),
	`closedAt` timestamp,
	`openingCashLyd` decimal(18,3) NOT NULL DEFAULT '0.000',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `shifts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `treasuries` (
	`id` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`branchId` varchar(24) NOT NULL,
	`code` varchar(64) NOT NULL,
	`displayName` varchar(160) NOT NULL,
	`kind` enum('cash_drawer','main_vault') NOT NULL DEFAULT 'cash_drawer',
	`status` enum('active','archived') NOT NULL DEFAULT 'active',
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `treasuries_id` PRIMARY KEY(`id`),
	CONSTRAINT `treasuries_company_code_idx` UNIQUE(`companyId`,`code`)
);
--> statement-breakpoint
ALTER TABLE `shifts` ADD CONSTRAINT `shifts_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `shifts` ADD CONSTRAINT `shifts_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `shifts` ADD CONSTRAINT `shifts_treasuryId_treasuries_id_fk` FOREIGN KEY (`treasuryId`) REFERENCES `treasuries`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `shifts` ADD CONSTRAINT `shifts_cashierUserId_users_id_fk` FOREIGN KEY (`cashierUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `treasuries` ADD CONSTRAINT `treasuries_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `treasuries` ADD CONSTRAINT `treasuries_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `treasuries` ADD CONSTRAINT `treasuries_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `shifts_cashier_status_idx` ON `shifts` (`cashierUserId`,`status`);--> statement-breakpoint
CREATE INDEX `shifts_branch_treasury_status_idx` ON `shifts` (`branchId`,`treasuryId`,`status`);--> statement-breakpoint
CREATE INDEX `treasuries_branch_status_idx` ON `treasuries` (`branchId`,`status`);--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_shiftId_shifts_id_fk` FOREIGN KEY (`shiftId`) REFERENCES `shifts`(`id`) ON DELETE no action ON UPDATE no action;