-- Adds TOTP two-factor authentication support to an existing database.

ALTER TABLE `users`
  ADD COLUMN `totp_secret_encrypted` VARCHAR(255) NULL DEFAULT NULL AFTER `email_verified_at`,
  ADD COLUMN `totp_enabled_at` DATETIME NULL DEFAULT NULL AFTER `totp_secret_encrypted`,
  ADD COLUMN `totp_last_used_step` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `totp_enabled_at`;

CREATE TABLE IF NOT EXISTS `user_recovery_codes` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT(10) UNSIGNED NOT NULL,
  `code_hash` CHAR(64) NOT NULL,
  `used_at` DATETIME NULL DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_recovery_code_hash` (`code_hash`),
  KEY `idx_recovery_codes_user_id` (`user_id`),
  CONSTRAINT `fk_recovery_codes_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
