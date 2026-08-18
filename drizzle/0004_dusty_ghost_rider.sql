CREATE TABLE `exchange_rates` (
	`id` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`buyRateLyd` decimal(18,6) NOT NULL,
	`sellRateLyd` decimal(18,6) NOT NULL,
	`effectiveAt` timestamp NOT NULL,
	`note` varchar(500),
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `exchange_rates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `invoice_items` ADD `unitCostUsd` decimal(18,3);--> statement-breakpoint
ALTER TABLE `invoices` ADD `exchangeRateLyd` decimal(18,6) DEFAULT '1.000000' NOT NULL;--> statement-breakpoint
ALTER TABLE `exchange_rates` ADD CONSTRAINT `exchange_rates_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `exchange_rates` ADD CONSTRAINT `exchange_rates_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `exchange_rates_company_effective_idx` ON `exchange_rates` (`companyId`,`effectiveAt`);