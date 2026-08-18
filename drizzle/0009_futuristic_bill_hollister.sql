ALTER TABLE `company_settings` ADD `enableTax` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `company_settings` ADD `enableTax` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `company_settings` ADD `defaultTaxRate` decimal(5,2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `company_settings` ADD `taxNumber` varchar(50);--> statement-breakpoint
ALTER TABLE `invoices` ADD `taxEnabledSnapshot` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `invoices` ADD `taxRateSnapshot` decimal(5,2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `invoices` ADD `taxAmountLyd` decimal(18,3) DEFAULT '0.000' NOT NULL;
