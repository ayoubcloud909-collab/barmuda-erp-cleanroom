CREATE TABLE `invoice_items` (
	`id` varchar(24) NOT NULL,
	`invoiceId` varchar(24) NOT NULL,
	`productId` varchar(24) NOT NULL,
	`productNameSnapshot` varchar(240) NOT NULL,
	`skuSnapshot` varchar(96) NOT NULL,
	`quantity` decimal(18,3) NOT NULL,
	`costCurrencySnapshot` enum('USD','LYD') NOT NULL,
	`unitCostSourceSnapshot` decimal(18,3) NOT NULL,
	`costExchangeRateLyd` decimal(18,6) NOT NULL DEFAULT '1.000000',
	`unitCostLyd` decimal(18,3) NOT NULL,
	`standardUnitPriceLyd` decimal(18,3) NOT NULL,
	`minUnitPriceLyd` decimal(18,3) NOT NULL,
	`appliedUnitPriceLyd` decimal(18,3) NOT NULL,
	`discountLyd` decimal(18,3) NOT NULL DEFAULT '0.000',
	`lineTotalLyd` decimal(18,3) NOT NULL,
	`pricingOverrideReason` varchar(500),
	`pricingOverrideBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `invoice_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invoice_payments` (
	`id` varchar(24) NOT NULL,
	`invoiceId` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`branchId` varchar(24) NOT NULL,
	`paymentMethod` enum('cash','bank_transfer','client_wallet','credit_debt') NOT NULL,
	`amountLyd` decimal(18,3) NOT NULL,
	`treasuryId` varchar(24),
	`referenceNo` varchar(160),
	`creditDueAt` timestamp,
	`walletReference` varchar(160),
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `invoice_payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invoices` (
	`id` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`branchId` varchar(24) NOT NULL,
	`shiftId` varchar(24),
	`customerId` varchar(24),
	`invoiceNumber` varchar(64) NOT NULL,
	`status` enum('draft','pending_payment','posted','voided') NOT NULL DEFAULT 'draft',
	`totalBeforeDiscountLyd` decimal(18,3) NOT NULL DEFAULT '0.000',
	`totalDiscountLyd` decimal(18,3) NOT NULL DEFAULT '0.000',
	`totalLyd` decimal(18,3) NOT NULL DEFAULT '0.000',
	`totalCostLyd` decimal(18,3) NOT NULL DEFAULT '0.000',
	`totalPaidLyd` decimal(18,3) NOT NULL DEFAULT '0.000',
	`totalCreditLyd` decimal(18,3) NOT NULL DEFAULT '0.000',
	`fxTradeId` varchar(24),
	`postedAt` timestamp,
	`voidedAt` timestamp,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `invoices_id` PRIMARY KEY(`id`),
	CONSTRAINT `invoices_company_number_idx` UNIQUE(`companyId`,`invoiceNumber`)
);
--> statement-breakpoint
CREATE TABLE `service_categories` (
	`id` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`branchId` varchar(24),
	`name` varchar(200) NOT NULL,
	`code` varchar(64) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `service_categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `service_categories_company_code_idx` UNIQUE(`companyId`,`code`)
);
--> statement-breakpoint
CREATE TABLE `service_products` (
	`id` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`branchId` varchar(24),
	`categoryId` varchar(24) NOT NULL,
	`name` varchar(240) NOT NULL,
	`sku` varchar(96) NOT NULL,
	`costCurrency` enum('USD','LYD') NOT NULL,
	`costPrice` decimal(18,3) NOT NULL,
	`sellPriceLyd` decimal(18,3) NOT NULL,
	`minSellPriceLyd` decimal(18,3) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `service_products_id` PRIMARY KEY(`id`),
	CONSTRAINT `service_products_company_sku_idx` UNIQUE(`companyId`,`sku`)
);
--> statement-breakpoint
ALTER TABLE `customers` ADD `creditLimitLyd` decimal(18,3) DEFAULT '0.000' NOT NULL;--> statement-breakpoint
ALTER TABLE `customers` ADD `creditOutstandingLyd` decimal(18,3) DEFAULT '0.000' NOT NULL;--> statement-breakpoint
ALTER TABLE `invoice_items` ADD CONSTRAINT `invoice_items_invoiceId_invoices_id_fk` FOREIGN KEY (`invoiceId`) REFERENCES `invoices`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoice_items` ADD CONSTRAINT `invoice_items_productId_service_products_id_fk` FOREIGN KEY (`productId`) REFERENCES `service_products`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoice_items` ADD CONSTRAINT `invoice_items_pricingOverrideBy_users_id_fk` FOREIGN KEY (`pricingOverrideBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoice_payments` ADD CONSTRAINT `invoice_payments_invoiceId_invoices_id_fk` FOREIGN KEY (`invoiceId`) REFERENCES `invoices`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoice_payments` ADD CONSTRAINT `invoice_payments_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoice_payments` ADD CONSTRAINT `invoice_payments_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoice_payments` ADD CONSTRAINT `invoice_payments_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_customerId_customers_id_fk` FOREIGN KEY (`customerId`) REFERENCES `customers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_categories` ADD CONSTRAINT `service_categories_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_categories` ADD CONSTRAINT `service_categories_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_products` ADD CONSTRAINT `service_products_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_products` ADD CONSTRAINT `service_products_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_products` ADD CONSTRAINT `service_products_categoryId_service_categories_id_fk` FOREIGN KEY (`categoryId`) REFERENCES `service_categories`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_products` ADD CONSTRAINT `service_products_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `invoice_items_invoice_idx` ON `invoice_items` (`invoiceId`);--> statement-breakpoint
CREATE INDEX `invoice_items_product_idx` ON `invoice_items` (`productId`);--> statement-breakpoint
CREATE INDEX `invoice_payments_invoice_idx` ON `invoice_payments` (`invoiceId`);--> statement-breakpoint
CREATE INDEX `invoice_payments_company_branch_idx` ON `invoice_payments` (`companyId`,`branchId`);--> statement-breakpoint
CREATE INDEX `invoices_company_branch_status_idx` ON `invoices` (`companyId`,`branchId`,`status`);--> statement-breakpoint
CREATE INDEX `invoices_customer_idx` ON `invoices` (`customerId`);--> statement-breakpoint
CREATE INDEX `service_categories_company_active_idx` ON `service_categories` (`companyId`,`isActive`);--> statement-breakpoint
CREATE INDEX `service_products_company_category_active_idx` ON `service_products` (`companyId`,`categoryId`,`isActive`);