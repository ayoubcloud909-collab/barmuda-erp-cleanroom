CREATE TABLE `chart_accounts` (
	`id` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`code` varchar(16) NOT NULL,
	`nameAr` varchar(240) NOT NULL,
	`category` enum('current_asset','current_liability','equity','revenue','cost_of_sales') NOT NULL,
	`normalBalance` enum('debit','credit') NOT NULL,
	`isPostable` boolean NOT NULL DEFAULT true,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `chart_accounts_id` PRIMARY KEY(`id`),
	CONSTRAINT `chart_accounts_company_code_idx` UNIQUE(`companyId`,`code`)
);
--> statement-breakpoint
CREATE TABLE `journal_entries` (
	`id` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`branchId` varchar(24) NOT NULL,
	`sourceType` varchar(64) NOT NULL,
	`sourceId` varchar(24) NOT NULL,
	`description` varchar(500) NOT NULL,
	`status` enum('posted','reversed') NOT NULL DEFAULT 'posted',
	`reversedEntryId` varchar(24),
	`postedAt` timestamp NOT NULL DEFAULT (now()),
	`createdBy` int NOT NULL,
	CONSTRAINT `journal_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `journal_lines` (
	`id` varchar(24) NOT NULL,
	`journalEntryId` varchar(24) NOT NULL,
	`accountId` varchar(24) NOT NULL,
	`debitLyd` decimal(18,3) NOT NULL DEFAULT '0.000',
	`creditLyd` decimal(18,3) NOT NULL DEFAULT '0.000',
	`memo` varchar(500),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `journal_lines_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `chart_accounts` ADD CONSTRAINT `chart_accounts_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chart_accounts` ADD CONSTRAINT `chart_accounts_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_entries` ADD CONSTRAINT `journal_entries_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_entries` ADD CONSTRAINT `journal_entries_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_entries` ADD CONSTRAINT `journal_entries_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_lines` ADD CONSTRAINT `journal_lines_journalEntryId_journal_entries_id_fk` FOREIGN KEY (`journalEntryId`) REFERENCES `journal_entries`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_lines` ADD CONSTRAINT `journal_lines_accountId_chart_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `chart_accounts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `journal_entries_company_branch_posted_idx` ON `journal_entries` (`companyId`,`branchId`,`postedAt`);--> statement-breakpoint
CREATE INDEX `journal_entries_source_idx` ON `journal_entries` (`sourceType`,`sourceId`);--> statement-breakpoint
CREATE INDEX `journal_lines_entry_idx` ON `journal_lines` (`journalEntryId`);--> statement-breakpoint
CREATE INDEX `journal_lines_account_idx` ON `journal_lines` (`accountId`);