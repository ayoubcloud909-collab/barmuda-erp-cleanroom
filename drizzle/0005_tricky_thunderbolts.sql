CREATE TABLE `invoice_sequences` (
	`companyId` varchar(24) NOT NULL,
	`fiscalYear` int NOT NULL,
	`lastNumber` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `invoice_sequences_company_year_idx` UNIQUE(`companyId`,`fiscalYear`)
);
--> statement-breakpoint
ALTER TABLE `invoices` ADD `dueDate` timestamp;--> statement-breakpoint
ALTER TABLE `invoices` ADD `creditTermsDays` int DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `invoice_sequences` ADD CONSTRAINT `invoice_sequences_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;