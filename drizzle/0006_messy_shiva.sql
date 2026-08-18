CREATE TABLE `invoice_revision_events` (
	`id` varchar(24) NOT NULL,
	`invoiceId` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`branchId` varchar(24) NOT NULL,
	`actorUserId` int NOT NULL,
	`action` enum('reopened','reposted','cancelled') NOT NULL,
	`reason` varchar(500),
	`diff` json NOT NULL,
	`occurredAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `invoice_revision_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `invoices` MODIFY COLUMN `status` enum('draft','pending_payment','posted','modifying','cancelled') NOT NULL DEFAULT 'draft';--> statement-breakpoint
ALTER TABLE `invoices` ADD `cancelledAt` timestamp;--> statement-breakpoint
ALTER TABLE `invoices` ADD `reopenedAt` timestamp;--> statement-breakpoint
ALTER TABLE `invoices` ADD `reopenedBy` int;--> statement-breakpoint
ALTER TABLE `invoices` ADD `reopenReason` varchar(500);--> statement-breakpoint
ALTER TABLE `invoice_revision_events` ADD CONSTRAINT `invoice_revision_events_invoiceId_invoices_id_fk` FOREIGN KEY (`invoiceId`) REFERENCES `invoices`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoice_revision_events` ADD CONSTRAINT `invoice_revision_events_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoice_revision_events` ADD CONSTRAINT `invoice_revision_events_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoice_revision_events` ADD CONSTRAINT `invoice_revision_events_actorUserId_users_id_fk` FOREIGN KEY (`actorUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `invoice_revisions_invoice_idx` ON `invoice_revision_events` (`invoiceId`);--> statement-breakpoint
CREATE INDEX `invoice_revisions_company_branch_idx` ON `invoice_revision_events` (`companyId`,`branchId`);--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_reopenedBy_users_id_fk` FOREIGN KEY (`reopenedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoices` DROP COLUMN `voidedAt`;