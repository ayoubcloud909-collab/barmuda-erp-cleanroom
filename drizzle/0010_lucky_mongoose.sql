ALTER TABLE `company_settings` ADD `logoUrl` varchar(255);--> statement-breakpoint
ALTER TABLE `company_settings` ADD `headerTitle` varchar(150);--> statement-breakpoint
ALTER TABLE `company_settings` ADD `phonePrimary` varchar(30);--> statement-breakpoint
ALTER TABLE `company_settings` ADD `phoneSecondary` varchar(30);--> statement-breakpoint
ALTER TABLE `company_settings` ADD `addressLine` varchar(255);--> statement-breakpoint
ALTER TABLE `company_settings` ADD `returnPolicy` varchar(1000);--> statement-breakpoint
ALTER TABLE `company_settings` ADD `footerNote` varchar(500);--> statement-breakpoint
ALTER TABLE `company_settings` ADD `socialLinks` json DEFAULT ('{}') NOT NULL;--> statement-breakpoint
ALTER TABLE `company_settings` ADD `partnerBrands` json DEFAULT ('[]') NOT NULL;