CREATE TABLE `store_products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(160) NOT NULL,
	`category` varchar(64) NOT NULL,
	`categoryLabel` varchar(64) NOT NULL,
	`price` int NOT NULL,
	`oldPrice` int,
	`rating` int NOT NULL DEFAULT 5,
	`reviews` int NOT NULL DEFAULT 0,
	`badge` varchar(100),
	`description` text NOT NULL,
	`image` varchar(1000) NOT NULL,
	`accent` varchar(32) NOT NULL DEFAULT '#1388ff',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `store_products_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `store_settings` (
	`id` int NOT NULL DEFAULT 1,
	`adminPasswordHash` varchar(255) NOT NULL,
	`authVersion` int NOT NULL DEFAULT 1,
	`primaryColor` varchar(32) NOT NULL DEFAULT '#1388ff',
	`secondaryColor` varchar(32) NOT NULL DEFAULT '#00c2ff',
	`contactUrl` varchar(512) NOT NULL DEFAULT 'https://discord.com/channels/1577860874310254612/1578130922190938112',
	`couponCode` varchar(64),
	`couponDiscount` int,
	`couponExpiresAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `store_settings_id` PRIMARY KEY(`id`)
);
