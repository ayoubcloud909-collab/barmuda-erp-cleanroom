CREATE TABLE `pos_cash_moves` (
	`id` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`branchId` varchar(24) NOT NULL,
	`shiftId` varchar(24) NOT NULL,
	`userId` int NOT NULL,
	`type` enum('cash_in','cash_out') NOT NULL,
	`amountLyd` decimal(18,3) NOT NULL,
	`reasonCategory` varchar(64) NOT NULL,
	`notes` varchar(1000),
	`referenceNo` varchar(160),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pos_cash_moves_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `shifts` ADD `expectedCashLyd` decimal(18,3) DEFAULT '0.000' NOT NULL;--> statement-breakpoint
ALTER TABLE `shifts` ADD `closingCountedCashLyd` decimal(18,3);--> statement-breakpoint
ALTER TABLE `shifts` ADD `varianceLyd` decimal(18,3) DEFAULT '0.000' NOT NULL;--> statement-breakpoint
ALTER TABLE `shifts` ADD `sweepAmountLyd` decimal(18,3) DEFAULT '0.000' NOT NULL;--> statement-breakpoint
ALTER TABLE `shifts` ADD `retainedFloatLyd` decimal(18,3) DEFAULT '0.000' NOT NULL;--> statement-breakpoint
ALTER TABLE `shifts` ADD `varianceReasonCategory` varchar(64);--> statement-breakpoint
ALTER TABLE `shifts` ADD `varianceNotes` varchar(1000);--> statement-breakpoint
ALTER TABLE `pos_cash_moves` ADD CONSTRAINT `pos_cash_moves_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_cash_moves` ADD CONSTRAINT `pos_cash_moves_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_cash_moves` ADD CONSTRAINT `pos_cash_moves_shiftId_shifts_id_fk` FOREIGN KEY (`shiftId`) REFERENCES `shifts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pos_cash_moves` ADD CONSTRAINT `pos_cash_moves_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `pos_cash_moves_shift_created_idx` ON `pos_cash_moves` (`shiftId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `pos_cash_moves_company_branch_idx` ON `pos_cash_moves` (`companyId`,`branchId`);