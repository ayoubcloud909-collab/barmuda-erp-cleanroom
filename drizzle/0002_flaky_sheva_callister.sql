CREATE TABLE `branches` (
	`id` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`displayName` varchar(200) NOT NULL,
	`code` varchar(64) NOT NULL,
	`status` enum('active','archived') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `branches_id` PRIMARY KEY(`id`),
	CONSTRAINT `branches_company_code_idx` UNIQUE(`companyId`,`code`)
);
--> statement-breakpoint
CREATE TABLE `companies` (
	`id` varchar(24) NOT NULL,
	`displayName` varchar(200) NOT NULL,
	`status` enum('active','archived') NOT NULL DEFAULT 'active',
	`timezone` varchar(64) NOT NULL DEFAULT 'UTC',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `companies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `company_memberships` (
	`id` varchar(24) NOT NULL,
	`userId` int NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`defaultBranchId` varchar(24),
	`status` enum('active','suspended') NOT NULL DEFAULT 'active',
	`isOwner` boolean NOT NULL DEFAULT false,
	`permissionRevision` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `company_memberships_id` PRIMARY KEY(`id`),
	CONSTRAINT `memberships_user_company_idx` UNIQUE(`userId`,`companyId`)
);
--> statement-breakpoint
CREATE TABLE `membership_roles` (
	`id` varchar(24) NOT NULL,
	`membershipId` varchar(24) NOT NULL,
	`roleId` varchar(24) NOT NULL,
	`branchId` varchar(24),
	`expiresAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `membership_roles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `permissions` (
	`id` varchar(24) NOT NULL,
	`code` varchar(128) NOT NULL,
	`module` varchar(64) NOT NULL,
	`displayName` varchar(200) NOT NULL,
	`sensitivity` enum('standard','elevated','critical') NOT NULL DEFAULT 'standard',
	`status` enum('active','retired') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `permissions_code_idx` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `role_permissions` (
	`roleId` varchar(24) NOT NULL,
	`permissionId` varchar(24) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `role_permissions_role_permission_idx` UNIQUE(`roleId`,`permissionId`)
);
--> statement-breakpoint
CREATE TABLE `roles` (
	`id` varchar(24) NOT NULL,
	`companyId` varchar(24) NOT NULL,
	`displayName` varchar(160) NOT NULL,
	`description` varchar(500),
	`status` enum('active','archived') NOT NULL DEFAULT 'active',
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `roles_id` PRIMARY KEY(`id`),
	CONSTRAINT `roles_company_name_idx` UNIQUE(`companyId`,`displayName`)
);
--> statement-breakpoint
CREATE TABLE `user_permission_overrides` (
	`id` varchar(24) NOT NULL,
	`membershipId` varchar(24) NOT NULL,
	`permissionId` varchar(24) NOT NULL,
	`effect` enum('allow','deny') NOT NULL,
	`branchId` varchar(24),
	`reason` varchar(500) NOT NULL,
	`expiresAt` timestamp,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_permission_overrides_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
DROP INDEX `customers_display_name_idx` ON `customers`;--> statement-breakpoint
DROP INDEX `customers_status_idx` ON `customers`;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `companyId` varchar(24);--> statement-breakpoint
ALTER TABLE `audit_events` ADD `branchId` varchar(24);--> statement-breakpoint
ALTER TABLE `customer_accounts` ADD `companyId` varchar(24) NOT NULL;--> statement-breakpoint
ALTER TABLE `customer_accounts` ADD `branchId` varchar(24) NOT NULL;--> statement-breakpoint
ALTER TABLE `customers` ADD `companyId` varchar(24) NOT NULL;--> statement-breakpoint
ALTER TABLE `customers` ADD `branchId` varchar(24) NOT NULL;--> statement-breakpoint
ALTER TABLE `branches` ADD CONSTRAINT `branches_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `company_memberships` ADD CONSTRAINT `company_memberships_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `company_memberships` ADD CONSTRAINT `company_memberships_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `company_memberships` ADD CONSTRAINT `company_memberships_defaultBranchId_branches_id_fk` FOREIGN KEY (`defaultBranchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `membership_roles` ADD CONSTRAINT `membership_roles_membershipId_company_memberships_id_fk` FOREIGN KEY (`membershipId`) REFERENCES `company_memberships`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `membership_roles` ADD CONSTRAINT `membership_roles_roleId_roles_id_fk` FOREIGN KEY (`roleId`) REFERENCES `roles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `membership_roles` ADD CONSTRAINT `membership_roles_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_roleId_roles_id_fk` FOREIGN KEY (`roleId`) REFERENCES `roles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_permissionId_permissions_id_fk` FOREIGN KEY (`permissionId`) REFERENCES `permissions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `roles` ADD CONSTRAINT `roles_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `roles` ADD CONSTRAINT `roles_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_permission_overrides` ADD CONSTRAINT `user_permission_overrides_membershipId_company_memberships_id_fk` FOREIGN KEY (`membershipId`) REFERENCES `company_memberships`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_permission_overrides` ADD CONSTRAINT `user_permission_overrides_permissionId_permissions_id_fk` FOREIGN KEY (`permissionId`) REFERENCES `permissions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_permission_overrides` ADD CONSTRAINT `user_permission_overrides_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_permission_overrides` ADD CONSTRAINT `user_permission_overrides_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `memberships_company_idx` ON `company_memberships` (`companyId`);--> statement-breakpoint
CREATE INDEX `membership_roles_membership_idx` ON `membership_roles` (`membershipId`);--> statement-breakpoint
CREATE INDEX `membership_roles_role_idx` ON `membership_roles` (`roleId`);--> statement-breakpoint
CREATE INDEX `permissions_module_idx` ON `permissions` (`module`);--> statement-breakpoint
CREATE INDEX `roles_company_status_idx` ON `roles` (`companyId`,`status`);--> statement-breakpoint
CREATE INDEX `permission_overrides_membership_idx` ON `user_permission_overrides` (`membershipId`);--> statement-breakpoint
CREATE INDEX `permission_overrides_expiry_idx` ON `user_permission_overrides` (`expiresAt`);--> statement-breakpoint
ALTER TABLE `audit_events` ADD CONSTRAINT `audit_events_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_events` ADD CONSTRAINT `audit_events_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `customer_accounts` ADD CONSTRAINT `customer_accounts_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `customer_accounts` ADD CONSTRAINT `customer_accounts_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `customers` ADD CONSTRAINT `customers_companyId_companies_id_fk` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `customers` ADD CONSTRAINT `customers_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `audit_company_branch_idx` ON `audit_events` (`companyId`,`branchId`);--> statement-breakpoint
CREATE INDEX `customer_accounts_company_branch_idx` ON `customer_accounts` (`companyId`,`branchId`);--> statement-breakpoint
CREATE INDEX `customers_company_branch_name_idx` ON `customers` (`companyId`,`branchId`,`displayName`);--> statement-breakpoint
CREATE INDEX `customers_company_status_idx` ON `customers` (`companyId`,`status`);