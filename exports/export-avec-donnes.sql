-- phpMyAdmin SQL Dump
-- version 5.2.2
-- https://www.phpmyadmin.net/
--
-- Hôte : mariadb:3306
-- Généré le : ven. 05 déc. 2025 à 10:17
-- Version du serveur : 11.8.3-MariaDB-ubu2404
-- Version de PHP : 8.2.27

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de données : `provisional_calendar`
--

-- --------------------------------------------------------

--
-- Structure de la table `groups`
--

CREATE TABLE `groups` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `promotion_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `groups`
--

INSERT INTO `groups` (`id`, `name`, `promotion_id`, `created_at`, `updated_at`) VALUES
(1, 'G1', 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(2, 'G2', 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(3, 'G3', 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(4, 'G4', 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(5, 'G5', 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(6, 'G7', 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(7, 'G8', 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43');

-- --------------------------------------------------------

--
-- Structure de la table `labels`
--

CREATE TABLE `labels` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `original_name` varchar(255) NOT NULL,
  `name` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `labels`
--

INSERT INTO `labels` (`id`, `original_name`, `name`, `created_at`, `updated_at`) VALUES
(1, 'Enseignants', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2, 'Enseignements', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(3, 'Mode Enseignants', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(4, 'Mode Enseignements', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(5, 'Groupes', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(6, 'Calendrier Prévisionnel', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(7, 'Calendrier Prévisionnels', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(8, 'Enseignants/Enseignements', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(9, 'Mode Édition', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(10, 'S', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(11, 'CM', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(12, 'TD', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(13, 'TP', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(14, 'M3C', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(15, 'Initiale', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(16, 'Continue', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(17, 'Promotion', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(18, 'Groupe', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(19, 'Demi-groupe', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(20, 'EDT', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(21, 'Service', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(22, 'Configurations', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(23, 'Déconnexion', NULL, '2025-12-05 09:33:45', '2025-12-05 09:33:45');

-- --------------------------------------------------------

--
-- Structure de la table `promotions`
--

CREATE TABLE `promotions` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `year_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `promotions`
--

INSERT INTO `promotions` (`id`, `name`, `year_id`, `created_at`, `updated_at`) VALUES
(1, 'BUT1', 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(2, 'BUT2', 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(3, 'BUT3', 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43');

-- --------------------------------------------------------

--
-- Structure de la table `promotion_semester`
--

CREATE TABLE `promotion_semester` (
  `promotion_id` bigint(20) UNSIGNED NOT NULL,
  `semester_id` bigint(20) UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `promotion_semester`
--

INSERT INTO `promotion_semester` (`promotion_id`, `semester_id`) VALUES
(1, 1),
(1, 2),
(2, 3),
(2, 4),
(3, 5),
(3, 6);

-- --------------------------------------------------------

--
-- Structure de la table `roles`
--

CREATE TABLE `roles` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `level` tinyint(3) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `roles`
--

INSERT INTO `roles` (`id`, `level`, `name`, `created_at`, `updated_at`) VALUES
(1, 0, 'administrator', NULL, NULL),
(2, 1, 'extended_reader', NULL, NULL),
(3, 2, 'reader', NULL, NULL);

-- --------------------------------------------------------

--
-- Structure de la table `rooms`
--

CREATE TABLE `rooms` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `seat_capacity` int(10) UNSIGNED NOT NULL,
  `computer_capacity` int(10) UNSIGNED NOT NULL,
  `exam_capacity` int(10) UNSIGNED NOT NULL,
  `year_id` bigint(20) UNSIGNED DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `rooms`
--

INSERT INTO `rooms` (`id`, `name`, `seat_capacity`, `computer_capacity`, `exam_capacity`, `year_id`, `created_at`, `updated_at`) VALUES
(1, 'R46', 60, 0, 60, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(2, 'R50', 30, 15, 30, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(3, 'R51', 16, 16, 16, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(4, 'R52', 30, 0, 30, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(5, '103', 30, 14, 30, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(6, '104', 16, 16, 16, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(7, '105', 14, 14, 14, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(8, '108', 8, 8, 8, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(9, '109', 8, 8, 8, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(10, '111', 16, 14, 14, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(11, '112', 16, 14, 14, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(12, '205', 36, 16, 36, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(13, '206', 14, 14, 14, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(14, '208', 30, 0, 30, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(15, '209', 30, 0, 30, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(16, 'AmpA', 163, 0, 163, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(17, 'AmpB', 156, 0, 156, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(18, 'AC', 120, 0, 120, NULL, '2025-12-05 09:33:43', '2025-12-05 09:33:43');

-- --------------------------------------------------------

--
-- Structure de la table `rooms_available`
--

CREATE TABLE `rooms_available` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `room_id` bigint(20) UNSIGNED NOT NULL,
  `week_id` bigint(20) UNSIGNED NOT NULL,
  `day_id_enum` enum('0','1','2','3','4','5') NOT NULL,
  `available_from` varchar(5) NOT NULL,
  `available_to` varchar(5) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `rooms_available`
--

INSERT INTO `rooms_available` (`id`, `room_id`, `week_id`, `day_id_enum`, `available_from`, `available_to`, `created_at`, `updated_at`) VALUES
(3, 1, 3, '0', '08:00', '19:30', '2025-12-05 09:41:51', '2025-12-05 09:41:51'),
(4, 1, 3, '1', '08:00', '19:30', '2025-12-05 09:41:51', '2025-12-05 09:41:51'),
(5, 1, 3, '2', '08:00', '19:30', '2025-12-05 09:41:51', '2025-12-05 09:41:51');

-- --------------------------------------------------------

--
-- Structure de la table `semesters`
--

CREATE TABLE `semesters` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `semester_number` int(11) NOT NULL,
  `year_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `semesters`
--

INSERT INTO `semesters` (`id`, `semester_number`, `year_id`, `created_at`, `updated_at`) VALUES
(1, 1, 1, '2025-12-05 09:33:32', '2025-12-05 09:33:32'),
(2, 2, 1, '2025-12-05 09:33:32', '2025-12-05 09:33:32'),
(3, 3, 1, '2025-12-05 09:33:32', '2025-12-05 09:33:32'),
(4, 4, 1, '2025-12-05 09:33:32', '2025-12-05 09:33:32'),
(5, 5, 1, '2025-12-05 09:33:32', '2025-12-05 09:33:32'),
(6, 6, 1, '2025-12-05 09:33:32', '2025-12-05 09:33:32');

-- --------------------------------------------------------

--
-- Structure de la table `sessions`
--

CREATE TABLE `sessions` (
  `id` varchar(255) NOT NULL,
  `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `payload` longtext NOT NULL,
  `last_activity` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `sessions`
--

INSERT INTO `sessions` (`id`, `user_id`, `ip_address`, `user_agent`, `payload`, `last_activity`) VALUES
('gPjUEf64KTc4HP9wrEzEMYbDqscjH8DdYxmrRQ04', 1, '172.28.0.1', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36', 'YTo0OntzOjY6Il90b2tlbiI7czo0MDoiQWhTM0xyeW5mVEhXaFBnaE05R0dFelNwaks4SW1weE4zdmVidUtHNCI7czo2OiJfZmxhc2giO2E6Mjp7czozOiJvbGQiO2E6MDp7fXM6MzoibmV3IjthOjA6e319czo1MDoibG9naW5fd2ViXzU5YmEzNmFkZGMyYjJmOTQwMTU4MGYwMTRjN2Y1OGVhNGUzMDk4OWQiO2k6MTtzOjk6Il9wcmV2aW91cyI7YToxOntzOjM6InVybCI7czo0ODoiaHR0cDovL2xvY2FsaG9zdC9jYWxlbmRyaWVyLXByZXZpc2lvbm5lbC9lZGl0ZXVyIjt9fQ==', 1764929822);

-- --------------------------------------------------------

--
-- Structure de la table `slots`
--

CREATE TABLE `slots` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `duration` decimal(3,1) NOT NULL,
  `teaching_id` bigint(20) UNSIGNED NOT NULL,
  `substitute_teacher_id` bigint(20) UNSIGNED DEFAULT NULL,
  `promotion_id` bigint(20) UNSIGNED DEFAULT NULL,
  `group_id` bigint(20) UNSIGNED DEFAULT NULL,
  `subgroup_id` bigint(20) UNSIGNED DEFAULT NULL,
  `is_neutralized` tinyint(1) NOT NULL DEFAULT 0,
  `is_evaluation` tinyint(1) NOT NULL DEFAULT 0,
  `is_replaced` tinyint(1) NOT NULL DEFAULT 0,
  `week_id` bigint(20) UNSIGNED NOT NULL,
  `type` enum('CM','TD','TP','SAE') NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `slots`
--

INSERT INTO `slots` (`id`, `duration`, `teaching_id`, `substitute_teacher_id`, `promotion_id`, `group_id`, `subgroup_id`, `is_neutralized`, `is_evaluation`, `is_replaced`, `week_id`, `type`, `created_at`, `updated_at`) VALUES
(1, 2.0, 12, NULL, NULL, 1, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2, 2.0, 8, NULL, NULL, 1, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(3, 2.0, 12, NULL, NULL, 2, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(4, 2.0, 8, NULL, NULL, 3, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(5, 1.5, 15, NULL, NULL, 3, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(6, 2.0, 10, NULL, 1, NULL, NULL, 0, 0, 0, 3, 'CM', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(7, 2.0, 17, NULL, NULL, NULL, 2, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(8, 2.0, 10, NULL, NULL, 2, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(9, 2.0, 8, NULL, NULL, 2, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(10, 2.0, 12, NULL, NULL, 3, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(11, 1.5, 8, NULL, 1, NULL, NULL, 0, 0, 0, 3, 'CM', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(12, 1.5, 15, NULL, 1, NULL, NULL, 0, 0, 0, 3, 'CM', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(13, 2.0, 15, NULL, NULL, 1, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(14, 2.0, 12, NULL, NULL, NULL, 1, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(15, 2.0, 15, NULL, NULL, NULL, 2, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(16, 2.0, 9, NULL, NULL, 1, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(17, 2.0, 12, NULL, NULL, NULL, 3, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(18, 2.0, 17, NULL, NULL, NULL, 4, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(19, 2.0, 9, NULL, NULL, 3, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(20, 2.0, 18, NULL, NULL, NULL, 6, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(21, 1.5, 13, NULL, 1, NULL, NULL, 0, 0, 0, 3, 'CM', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(22, 1.5, 8, NULL, 1, NULL, NULL, 0, 0, 0, 3, 'CM', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(23, 1.5, 17, NULL, NULL, NULL, 1, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(24, 1.5, 18, NULL, NULL, NULL, 2, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(25, 1.5, 9, NULL, NULL, 1, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(26, 1.5, 15, NULL, NULL, 2, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(27, 1.5, 15, NULL, NULL, NULL, 3, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(28, 1.5, 18, NULL, NULL, NULL, 4, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(29, 1.5, 13, NULL, NULL, 3, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(30, 1.5, 17, NULL, NULL, NULL, 6, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(31, 2.0, 15, NULL, NULL, NULL, 1, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(32, 2.0, 18, NULL, NULL, NULL, 3, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(33, 2.0, 17, NULL, NULL, NULL, 3, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(34, 2.0, 12, NULL, NULL, NULL, 4, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(35, 2.0, 13, NULL, NULL, 2, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(36, 2.0, 11, NULL, NULL, NULL, 5, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(37, 2.0, 15, NULL, NULL, NULL, 6, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(38, 2.0, 10, NULL, NULL, 3, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(39, 2.0, 13, NULL, NULL, 1, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(40, 2.0, 10, NULL, NULL, 1, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(41, 2.0, 18, NULL, NULL, NULL, 1, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(42, 2.0, 12, NULL, NULL, NULL, 2, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(43, 2.0, 15, NULL, NULL, NULL, 4, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(44, 2.0, 9, NULL, NULL, 2, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(45, 2.0, 15, NULL, NULL, NULL, 5, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(46, 2.0, 17, NULL, NULL, NULL, 5, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(47, 2.0, 9, NULL, NULL, 3, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(48, 2.0, 18, NULL, NULL, NULL, 5, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(49, 2.0, 12, NULL, NULL, NULL, 6, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(50, 1.5, 70, NULL, 2, NULL, NULL, 0, 0, 0, 3, 'CM', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(51, 1.5, 80, NULL, 2, NULL, NULL, 0, 0, 0, 3, 'CM', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(52, 1.5, 74, NULL, 2, NULL, NULL, 0, 0, 0, 3, 'CM', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(53, 2.0, 63, NULL, NULL, 4, NULL, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(54, 2.0, 63, NULL, NULL, 5, NULL, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(55, 1.0, 65, NULL, NULL, 4, NULL, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(56, 2.0, 70, NULL, NULL, NULL, 7, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(57, 2.0, 73, NULL, NULL, NULL, 8, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(58, 2.0, 73, NULL, NULL, NULL, 9, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(59, 2.0, 70, NULL, NULL, NULL, 10, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(60, 2.0, 75, NULL, NULL, 5, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(61, 2.0, 79, NULL, NULL, 5, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(62, 2.0, 77, NULL, NULL, 5, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(63, 1.5, 77, NULL, 2, NULL, NULL, 0, 0, 0, 3, 'CM', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(64, 2.0, 68, NULL, 2, NULL, NULL, 0, 0, 0, 3, 'CM', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(65, 2.0, 73, NULL, NULL, 4, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(66, 2.0, 74, NULL, NULL, 4, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(67, 2.0, 74, NULL, NULL, 5, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(68, 2.0, 73, NULL, NULL, 5, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(69, 1.0, 65, NULL, NULL, 5, NULL, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(70, 2.0, 75, NULL, NULL, 4, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(71, 2.0, 79, NULL, NULL, 5, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(72, 2.0, 67, NULL, NULL, NULL, 8, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(73, 2.0, 73, NULL, NULL, NULL, 7, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(74, 2.0, 70, NULL, NULL, NULL, 8, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(75, 2.0, 77, NULL, NULL, 4, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(76, 2.0, 78, NULL, NULL, 4, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(77, 2.0, 67, NULL, NULL, NULL, 7, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(78, 2.0, 70, NULL, NULL, NULL, 9, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(79, 2.0, 73, NULL, NULL, NULL, 10, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(80, 2.0, 67, NULL, NULL, NULL, 9, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(81, 2.0, 78, NULL, NULL, 5, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(82, 2.0, 67, NULL, NULL, NULL, 10, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(83, 2.0, 110, NULL, NULL, 6, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(84, 1.0, 112, NULL, NULL, NULL, 12, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(85, 1.0, 112, NULL, NULL, NULL, 11, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(86, 2.0, 96, NULL, NULL, 6, NULL, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(87, 2.0, 107, NULL, NULL, 6, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(88, 1.0, 112, NULL, NULL, NULL, 13, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(89, 2.0, 110, NULL, NULL, 7, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(90, 2.0, 96, NULL, NULL, 7, NULL, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(91, 2.0, 110, NULL, NULL, 6, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(92, 2.0, 112, NULL, NULL, 6, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(93, 2.0, 97, NULL, NULL, 6, NULL, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(94, 2.0, 109, NULL, NULL, 6, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(95, 2.0, 110, NULL, NULL, 7, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(96, 2.0, 109, NULL, NULL, 7, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(97, 2.0, 112, NULL, NULL, 7, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(98, 2.0, 107, NULL, NULL, 7, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(99, 2.0, 101, NULL, NULL, NULL, 11, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(100, 2.0, 104, NULL, NULL, NULL, 12, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(101, 2.0, 97, NULL, NULL, NULL, 11, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(102, 2.0, 101, NULL, NULL, NULL, 12, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(103, 2.0, 97, NULL, NULL, 6, NULL, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(104, 2.0, 104, NULL, NULL, NULL, 11, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(105, 2.0, 105, NULL, NULL, NULL, 12, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(106, 2.0, 97, NULL, NULL, NULL, 12, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(107, 2.0, 105, NULL, NULL, NULL, 11, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(108, 2.0, 101, NULL, NULL, NULL, 13, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(109, 2.0, 105, NULL, NULL, NULL, 13, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(110, 2.0, 106, NULL, 3, NULL, NULL, 0, 0, 0, 3, 'CM', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(111, 2.0, 106, NULL, NULL, 6, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(112, 2.0, 97, NULL, NULL, 6, NULL, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(113, 2.0, 108, NULL, NULL, 6, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(114, 2.0, 106, NULL, NULL, 7, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(115, 2.0, 97, NULL, NULL, 7, NULL, 0, 0, 0, 3, 'TP', '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(116, 2.0, 108, NULL, NULL, 7, NULL, 0, 0, 0, 3, 'TD', '2025-12-05 09:33:45', '2025-12-05 09:33:45');

-- --------------------------------------------------------

--
-- Structure de la table `slots_teachers`
--

CREATE TABLE `slots_teachers` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `slot_id` bigint(20) UNSIGNED NOT NULL,
  `teacher_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `slots_teachers`
--

INSERT INTO `slots_teachers` (`id`, `slot_id`, `teacher_id`, `created_at`, `updated_at`) VALUES
(1, 1, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(3, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(4, 4, 6, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(5, 5, 17, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(6, 6, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(7, 7, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(8, 8, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(9, 9, 25, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(10, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(11, 11, 5, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(12, 12, 17, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(13, 13, 17, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(14, 14, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(15, 15, 17, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(16, 16, 26, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(17, 17, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(18, 18, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(19, 19, 6, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(20, 20, 16, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(21, 21, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(22, 22, 5, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(23, 23, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(24, 24, 16, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(25, 25, 26, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(26, 26, 17, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(27, 27, 17, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(28, 28, 16, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(29, 29, 18, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(30, 30, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(31, 31, 17, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(32, 32, 16, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(33, 33, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(34, 34, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(35, 35, 24, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(36, 36, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(37, 37, 17, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(38, 38, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(39, 39, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(40, 40, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(41, 41, 16, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(42, 42, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(43, 43, 17, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(44, 44, 21, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(45, 45, 17, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(46, 46, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(47, 47, 6, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(48, 48, 16, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(49, 49, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(50, 50, 7, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(51, 51, 16, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(52, 52, 8, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(53, 55, 6, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(54, 56, 7, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(55, 57, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(56, 58, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(57, 59, 7, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(58, 60, 6, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(59, 61, 16, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(60, 62, 9, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(61, 63, 9, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(62, 64, 4, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(63, 65, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(64, 66, 8, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(65, 67, 8, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(66, 68, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(67, 69, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(68, 70, 5, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(69, 71, 16, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(70, 72, 27, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(71, 73, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(72, 74, 6, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(73, 75, 9, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(74, 76, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(75, 77, 28, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(76, 78, 6, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(77, 79, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(78, 80, 27, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(79, 81, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(80, 82, 6, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(81, 83, 8, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(82, 84, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(83, 85, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(84, 86, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(85, 87, 12, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(86, 88, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(87, 89, 8, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(88, 90, 30, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(89, 91, 8, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(90, 92, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(91, 94, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(92, 95, 8, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(93, 96, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(94, 97, 20, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(95, 98, 12, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(96, 99, 13, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(97, 100, 4, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(98, 102, 13, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(99, 104, 4, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(100, 105, 6, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(101, 107, 6, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(102, 108, 13, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(103, 109, 6, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(104, 110, 14, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(105, 111, 29, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(106, 113, 10, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(107, 114, 14, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(108, 116, 10, '2025-12-05 09:33:45', '2025-12-05 09:33:45');

-- --------------------------------------------------------

--
-- Structure de la table `slot_types`
--

CREATE TABLE `slot_types` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `acronym` varchar(3) NOT NULL,
  `color` varchar(7) NOT NULL DEFAULT '#FFFFFF',
  `order` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `slot_types`
--

INSERT INTO `slot_types` (`id`, `name`, `acronym`, `color`, `order`, `created_at`, `updated_at`) VALUES
(1, 'Cours Magistral', 'CM', '#ffff0c', 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(2, 'Travaux Dirigés', 'TD', '#ffbbb4', 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(3, 'Travaux Pratiques', 'TP', '#b4ffff', 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(4, 'Situation d\'Apprentissage et d\'Évaluation', 'SAE', '#a0ffa0', 4, '2025-12-05 09:33:43', '2025-12-05 09:33:43');

-- --------------------------------------------------------

--
-- Structure de la table `subgroups`
--

CREATE TABLE `subgroups` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `group_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `students_count` smallint(5) UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `subgroups`
--

INSERT INTO `subgroups` (`id`, `name`, `group_id`, `created_at`, `updated_at`, `students_count`) VALUES
(1, 'G1A', 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 12),
(2, 'G1B', 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 13),
(3, 'G2A', 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 12),
(4, 'G2B', 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 12),
(5, 'G3A', 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 12),
(6, 'G3B', 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 12),
(7, 'G4A', 4, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 12),
(8, 'G4B', 4, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 15),
(9, 'G5A', 5, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 14),
(10, 'G5B', 5, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 14),
(11, 'G7A', 6, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 14),
(12, 'G7B', 6, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 12),
(13, 'G8A', 7, '2025-12-05 09:33:43', '2025-12-05 09:33:43', 16);

-- --------------------------------------------------------

--
-- Structure de la table `teachers`
--

CREATE TABLE `teachers` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `year_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `teachers`
--

INSERT INTO `teachers` (`id`, `user_id`, `year_id`, `created_at`, `updated_at`) VALUES
(1, 4, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(2, 5, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(3, 6, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(4, 7, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(5, 8, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(6, 9, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(7, 10, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(8, 11, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(9, 12, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(10, 13, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(11, 14, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(12, 15, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(13, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(14, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(15, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(16, 19, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(17, 20, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(18, 21, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(19, 22, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(20, 23, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(21, 24, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(22, 25, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(23, 26, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(24, 27, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(25, 28, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(26, 29, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(27, 30, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(28, 31, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(29, 32, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(30, 33, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43');

-- --------------------------------------------------------

--
-- Structure de la table `teachers_available`
--

CREATE TABLE `teachers_available` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `teacher_id` bigint(20) UNSIGNED NOT NULL,
  `week_id` bigint(20) UNSIGNED NOT NULL,
  `day_id_enum` enum('0','1','2','3','4','5') NOT NULL,
  `available_from` varchar(5) NOT NULL,
  `available_to` varchar(5) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `teachers_teachings`
--

CREATE TABLE `teachers_teachings` (
  `teacher_id` bigint(20) UNSIGNED NOT NULL,
  `teaching_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `teachings`
--

CREATE TABLE `teachings` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `title` text NOT NULL,
  `apogee_code` varchar(10) NOT NULL,
  `tp_hours_initial` decimal(5,2) NOT NULL,
  `tp_hours_continued` decimal(5,2) DEFAULT NULL,
  `td_hours_initial` decimal(5,2) NOT NULL,
  `td_hours_continued` decimal(5,2) DEFAULT NULL,
  `cm_hours_initial` decimal(5,2) NOT NULL,
  `cm_hours_continued` decimal(5,2) DEFAULT NULL,
  `semester_id` bigint(20) UNSIGNED DEFAULT NULL,
  `trimester_id` bigint(20) UNSIGNED DEFAULT NULL,
  `year_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `teachings`
--

INSERT INTO `teachings` (`id`, `title`, `apogee_code`, `tp_hours_initial`, `tp_hours_continued`, `td_hours_initial`, `td_hours_continued`, `cm_hours_initial`, `cm_hours_continued`, `semester_id`, `trimester_id`, `year_id`, `created_at`, `updated_at`) VALUES
(1, 'SAÉ 1.01 Implémentation d\'un besoin client ', 'TIN01A1S', 20.00, NULL, 15.00, NULL, 10.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(2, 'SAÉ 1.02 Comparaison d\'approches algorithmiques', 'TIN01A2S', 15.00, NULL, 15.00, NULL, 21.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(3, 'SAÉ 1.03 Installation d\'un poste pour le développement ', 'TIN01A3S', 20.00, 15.00, 20.00, 15.00, 25.00, 20.00, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(4, 'SAÉ 1.04 Création d\'une base de données', 'TIN01A4S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(5, 'SAÉ 1.05 Recueil de besoins', 'TIN01A5S', 10.00, NULL, 15.00, NULL, 10.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(6, 'SAÉ 1.06 Découverte de l\'environnement économique et écologique ', 'TIN01A6S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(7, 'Portfolio', 'TIN01A1P', 20.00, NULL, 15.00, NULL, 10.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(8, 'R1.01 Initiation au développement', 'TIN01A1M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(9, 'R1.02 Développement d\'interfaces web', 'TIN01A2M', 10.00, NULL, 15.00, NULL, 10.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(10, 'R1.03 Introduction à l\'architecture des ordinateurs', 'TIN01A3M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(11, 'R1.04 Introduction aux systèmes d\'exploitation et à leur fonctionnement', 'TIN01A4M', 20.00, NULL, 15.00, NULL, 10.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(12, 'R1.05 Introduction aux bases de données et SQL', 'TIN01A5M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(13, 'R1.06 Mathématiques discrètes', 'TIN01A6M', 10.00, NULL, 15.00, NULL, 10.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(14, 'R1.07 Outils mathématiques fondamentaux', 'TIN01A7M', 20.00, NULL, 15.00, NULL, 10.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(15, 'R1.08 Introduction à la gestion des organisations', 'TIN01A8M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(16, 'R1.09 Introduction à l\'économie durable et numérique', 'TIN01A9M', 10.00, NULL, 15.00, NULL, 10.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(17, 'R1.10 Anglais', 'TIN01AAM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(18, 'R1.11 Bases de la communication', 'TIN01ABM', 20.00, NULL, 15.00, NULL, 10.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(19, 'R1.08 Introduction à la gestion des organisations', 'TIN01A8M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(20, 'R1.09 Introduction à l\'économie durable et numérique', 'TIN01A9M', 10.00, NULL, 15.00, NULL, 10.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(21, 'R1.10 Anglais', 'TIN01AAM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(22, 'R1.11 Bases de la communication', 'TIN01ABM', 20.00, NULL, 15.00, NULL, 10.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(23, 'R1.12 Projet Personnel et Professionnel', 'TIN01ACM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(24, 'SAÉ 2.01 Développement d\'une application', 'TIN02A1S', 10.00, NULL, 15.00, NULL, 10.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(25, 'SAÉ 2.02 Exploration algorithmique d\'un problème', 'TIN02A2S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(26, 'SAÉ 2.03 Installation de services réseau', 'TIN02A3S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(27, 'SAÉ 2.04 Exploitation d\'une base de données', 'TIN02A4S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(28, 'SAÉ 2.05 Gestion d\'un projet', 'TIN02A5S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(29, 'SAÉ 2.06 Organisation d\'un travail d\'équipe', 'TIN02A6S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(30, 'Portfolio', 'TIN02A1P', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(31, 'R2.01 Développement orienté objets', 'TIN02A1M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(32, 'R2.02 Développement d\'applications avec IHM', 'TIN02A2M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(33, 'R2.03 Qualité de développement', 'TIN02A3M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(34, 'R2.04 Communication et fonctionnement bas niveau', 'TIN02A4M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(35, 'R2.05 Introduction aux services réseaux', 'TIN02A5M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(36, 'R2.06 Exploitation d\'une base de données', 'TIN02A6M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(37, 'R2.07 Graphes', 'TIN02A7M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(38, 'R2.08 Outils numériques pour les statistiques descriptives', 'TIN02A8M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(39, 'R2.09 Méthodes numériques', 'TIN02A9M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(40, 'R2.10 Introduction à la gestion des systèmes d\'information', 'TIN02AAM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(41, 'R1.12 Projet Personnel et Professionnel', 'TIN01ACM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 1, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(42, 'SAÉ 2.01 Développement d\'une application', 'TIN02A1S', 10.00, NULL, 15.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(43, 'SAÉ 2.02 Exploration algorithmique d\'un problème', 'TIN02A2S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(44, 'SAÉ 2.03 Installation de services réseau', 'TIN02A3S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(45, 'SAÉ 2.04 Exploitation d\'une base de données', 'TIN02A4S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(46, 'SAÉ 2.05 Gestion d\'un projet', 'TIN02A5S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(47, 'SAÉ 2.06 Organisation d\'un travail d\'équipe', 'TIN02A6S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(48, 'Portfolio', 'TIN02A1P', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(49, 'R2.01 Développement orienté objets', 'TIN02A1M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(50, 'R2.02 Développement d\'applications avec IHM', 'TIN02A2M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(51, 'R2.03 Qualité de développement', 'TIN02A3M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(52, 'R2.04 Communication et fonctionnement bas niveau', 'TIN02A4M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(53, 'R2.05 Introduction aux services réseaux', 'TIN02A5M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(54, 'R2.06 Exploitation d\'une base de données', 'TIN02A6M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(55, 'R2.07 Graphes', 'TIN02A7M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(56, 'R2.08 Outils numériques pour les statistiques descriptives', 'TIN02A8M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(57, 'R2.09 Méthodes numériques', 'TIN02A9M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(58, 'R2.10 Introduction à la gestion des systèmes d\'information', 'TIN02AAM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(59, 'R2.11 Introduction au droit', 'TIN02ABM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(60, 'R2.12 Anglais', 'TIN02ACM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(61, 'R2.13 Communication technique', 'TIN02ADM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(62, 'R2.14 Projet Personnel et Professionnel', 'TIN02AEM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(63, 'SAE 3.01A Développement d’une application', 'TIN13A1S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(64, 'SAE 3.01B Réseau', 'TIN13A1S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(65, 'S3.St Stage', 'S3Stage', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(66, 'Portfolio', 'TIN13A1P', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(67, 'R3.01 Développement web', 'TIN13A1M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(68, 'R3.02 Développement efficace ', 'TIN13A2M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(69, 'R3.03 Analyse', 'TIN13A3M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(70, 'R3.04 Qualité et développement', 'TIN13A4M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(71, 'R3.05 Programmation système', 'TIN13A5M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(72, 'R3.06 Architecture des réseaux ', 'TIN13A6M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(73, 'R3.07 SQL dans un langage de programmation', 'TIN13A7M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(74, 'R3.08 Probabilités', 'TIN13A8M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(75, 'R3.09 Cryptographie et sécurité', 'TIN13A9M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(76, 'R3.10 Management des systèmes d’information', 'TIN13AAM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(77, 'R3.11 Droit des contrats et du numérique ', 'TIN13ABM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(78, 'R3.12 Anglais', 'TIN13ACM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 2, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(79, 'R3.13 Communication professionnelle', 'TIN13ADM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(80, 'R3.14 Projet personnel et professionnel', 'TIN13AEM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 3, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(81, 'SAE 4.01 Développement d\'une application complexe', 'TIN14A1S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(82, 'Stage', 'TIN14A2S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(83, 'Portfolio', 'TIN14A1P', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(84, 'R4.01 Architecture logicielle', 'TIN14A1M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(85, 'R4.02 Qualité et développement', 'TIN14A2M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(86, 'R4.03 Qualité au-delà du relationnel', 'TIN14A3M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(87, 'R4.04 Méthode d\'optimisation', 'TIN14A4M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(88, 'R4.05 Anglais', 'TIN14A5M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(89, 'R4.06 Communication interne', 'TIN14A6M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(90, 'R4.07 Projet personnel et professionnel', 'TIN14A7M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(91, 'R4.08 Virtualisation', 'TIN14A8M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(92, 'R4.09 Management avancé des systèmes d’information', 'TIN14A9M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(93, 'R4.10 Complément web', 'TIN14AAM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(94, 'R4.11 Développement pour applications mobiles', 'TIN14ABM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(95, 'R4.12 Automates et Langages', 'TIN14ACM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 4, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(96, 'SAÉ 5.01 | Développement avancé', 'TIN15A1S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(97, 'SAÉ 5.02 | Développement avancé', 'TIN15A2S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(98, 'Portfolio', 'TIN15A1P', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(99, 'R5.01 | Initiation au management d\'une équipe de projet informatique', 'TIN15A1M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(100, 'R5.02 | Projet personnel et professionnel', 'TIN15A2M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(101, 'R5.03 | Politique de communication', 'TIN15A3M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(102, 'R5.04 | Qualité algorithmique', 'TIN15A4M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(103, 'R5.05 | Programmation avancée', 'TIN15A5M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(104, 'R5.06 | Sensibilisation à la programmation multimédia', 'TIN15A6M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(105, 'R5.07 | Automatisation de la chaîne de production', 'TIN15A7M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(106, 'R5.08 | Qualité de développement', 'TIN15A8M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(107, 'R5.09 | Virtualisation avancée', 'TIN15A9M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(108, 'R5.10 | Nouveaux paradigmes de base de données', 'TIN15AAM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(109, 'R5.11 | Méthodes d\'optimisation pour l\'aide à la décision', 'TIN15ABM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(110, 'R5.12 | Modélisations mathématiques', 'TIN15ACM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(111, 'R5.13 | Économie durable et numérique', 'TIN15ADM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(112, 'R5.14 | Anglais', 'TIN15AEM', 15.00, NULL, 10.00, NULL, 15.00, NULL, 5, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(113, 'SAÉ 6.01 | Évolution d\'une application existante', 'TIN16A1S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 6, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(114, 'Stage', 'TIN16A2S', 15.00, NULL, 10.00, NULL, 15.00, NULL, 6, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(115, 'Portfolio', 'TIN16A1P', 15.00, NULL, 10.00, NULL, 15.00, NULL, 6, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(116, 'R6.01 | Initiation à l\'entrepreneuriat', 'TIN16A1M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 6, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(117, 'R6.02 | Droit du numérique et de la propriété intellectuelle', 'TIN16A2M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 6, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(118, 'R6.03 | Communication : organisation et diffusion de l\'information', 'TIN16A3M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 6, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(119, 'R6.04 | Projet personnel et professionnel', 'TIN16A4M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 6, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(120, 'R6.05 | Développement avancée', 'TIN16A5M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 6, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(121, 'R6.06 | Maintenance applicative', 'TIN16A6M', 15.00, NULL, 10.00, NULL, 15.00, NULL, 6, NULL, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43');

-- --------------------------------------------------------

--
-- Structure de la table `teaching_room_types`
--

CREATE TABLE `teaching_room_types` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `teaching_id` bigint(20) UNSIGNED NOT NULL,
  `room_id` bigint(20) UNSIGNED NOT NULL,
  `type_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `teaching_room_types`
--

INSERT INTO `teaching_room_types` (`id`, `teaching_id`, `room_id`, `type_id`, `created_at`, `updated_at`) VALUES
(1, 1, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(2, 1, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(3, 1, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(4, 1, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(5, 1, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(6, 1, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(7, 1, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(8, 1, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(9, 1, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(10, 1, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(11, 1, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(12, 1, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(13, 1, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(14, 1, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(15, 1, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(16, 1, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(17, 1, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(18, 1, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(19, 1, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(20, 2, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(21, 2, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(22, 2, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(23, 2, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(24, 2, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(25, 2, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(26, 2, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(27, 2, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(28, 2, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(29, 2, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(30, 2, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(31, 2, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(32, 2, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(33, 2, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(34, 2, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(35, 2, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(36, 2, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(37, 2, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(38, 2, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(39, 3, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(40, 3, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(41, 3, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(42, 3, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(43, 3, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(44, 3, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(45, 3, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(46, 3, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(47, 3, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(48, 3, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(49, 3, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(50, 3, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(51, 3, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(52, 3, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(53, 3, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(54, 3, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(55, 3, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(56, 3, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(57, 3, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(58, 4, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(59, 4, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(60, 4, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(61, 4, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(62, 4, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(63, 4, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(64, 4, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(65, 4, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(66, 4, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(67, 4, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(68, 4, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(69, 4, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(70, 4, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(71, 4, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(72, 4, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(73, 4, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(74, 4, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(75, 4, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(76, 4, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(77, 5, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(78, 5, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(79, 5, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(80, 5, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(81, 5, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(82, 5, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(83, 5, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(84, 5, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(85, 5, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(86, 5, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(87, 5, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(88, 5, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(89, 5, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(90, 5, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(91, 5, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(92, 5, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(93, 5, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(94, 5, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(95, 5, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(96, 6, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(97, 6, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(98, 6, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(99, 6, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(100, 6, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(101, 6, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(102, 6, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(103, 6, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(104, 6, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(105, 6, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(106, 6, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(107, 6, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(108, 6, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(109, 6, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(110, 6, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(111, 6, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(112, 6, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(113, 6, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(114, 6, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(115, 7, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(116, 7, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(117, 7, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(118, 7, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(119, 7, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(120, 7, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(121, 7, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(122, 7, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(123, 7, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(124, 7, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(125, 7, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(126, 7, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(127, 7, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(128, 7, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(129, 7, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(130, 7, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(131, 7, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(132, 7, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(133, 7, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(134, 8, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(135, 8, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(136, 8, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(137, 8, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(138, 8, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(139, 8, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(140, 8, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(141, 8, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(142, 8, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(143, 8, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(144, 8, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(145, 8, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(146, 8, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(147, 8, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(148, 8, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(149, 8, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(150, 8, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(151, 8, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(152, 8, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(153, 9, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(154, 9, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(155, 9, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(156, 9, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(157, 9, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(158, 9, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(159, 9, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(160, 9, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(161, 9, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(162, 9, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(163, 9, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(164, 9, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(165, 9, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(166, 9, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(167, 9, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(168, 9, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(169, 9, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(170, 9, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(171, 9, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(172, 10, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(173, 10, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(174, 10, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(175, 10, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(176, 10, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(177, 10, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(178, 10, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(179, 10, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(180, 10, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(181, 10, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(182, 10, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(183, 10, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(184, 10, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(185, 10, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(186, 10, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(187, 10, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(188, 10, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(189, 10, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(190, 10, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(191, 11, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(192, 11, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(193, 11, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(194, 11, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(195, 11, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(196, 11, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(197, 11, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(198, 11, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(199, 11, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(200, 11, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(201, 11, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(202, 11, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(203, 11, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(204, 11, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(205, 11, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(206, 11, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(207, 11, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(208, 11, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(209, 11, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(210, 12, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(211, 12, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(212, 12, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(213, 12, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(214, 12, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(215, 12, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(216, 12, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(217, 12, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(218, 12, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(219, 12, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(220, 12, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(221, 12, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(222, 12, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(223, 12, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(224, 12, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(225, 12, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(226, 12, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(227, 12, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(228, 12, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(229, 13, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(230, 13, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(231, 13, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(232, 13, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(233, 13, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(234, 13, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(235, 13, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(236, 13, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(237, 13, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(238, 13, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(239, 13, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(240, 13, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(241, 13, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(242, 13, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(243, 13, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(244, 13, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(245, 13, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(246, 13, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(247, 13, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(248, 14, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(249, 14, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(250, 14, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(251, 14, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(252, 14, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(253, 14, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(254, 14, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(255, 14, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(256, 14, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(257, 14, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(258, 14, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(259, 14, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(260, 14, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(261, 14, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(262, 14, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(263, 14, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(264, 14, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(265, 14, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(266, 14, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(267, 15, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(268, 15, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(269, 15, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(270, 15, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(271, 15, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(272, 15, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(273, 15, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(274, 15, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(275, 15, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(276, 15, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(277, 15, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(278, 15, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(279, 15, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(280, 15, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(281, 15, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(282, 15, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(283, 15, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(284, 15, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(285, 15, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(286, 16, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(287, 16, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(288, 16, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(289, 16, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(290, 16, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(291, 16, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(292, 16, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(293, 16, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(294, 16, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(295, 16, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(296, 16, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(297, 16, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(298, 16, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(299, 16, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(300, 16, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(301, 16, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(302, 16, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(303, 16, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(304, 16, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(305, 17, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(306, 17, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(307, 17, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(308, 17, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(309, 17, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(310, 17, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(311, 17, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(312, 17, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(313, 17, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(314, 17, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(315, 17, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(316, 17, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(317, 17, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(318, 17, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(319, 17, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(320, 17, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(321, 17, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(322, 17, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(323, 17, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(324, 18, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(325, 18, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(326, 18, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(327, 18, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(328, 18, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(329, 18, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(330, 18, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(331, 18, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(332, 18, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(333, 18, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(334, 18, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(335, 18, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(336, 18, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(337, 18, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(338, 18, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(339, 18, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(340, 18, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(341, 18, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(342, 18, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(343, 19, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(344, 19, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(345, 19, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(346, 19, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(347, 19, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(348, 19, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(349, 19, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(350, 19, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(351, 19, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(352, 19, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(353, 19, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(354, 19, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(355, 19, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(356, 19, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(357, 19, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(358, 19, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(359, 19, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(360, 19, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(361, 19, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(362, 20, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(363, 20, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(364, 20, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(365, 20, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(366, 20, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(367, 20, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(368, 20, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(369, 20, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(370, 20, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(371, 20, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(372, 20, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(373, 20, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(374, 20, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(375, 20, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(376, 20, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(377, 20, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(378, 20, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(379, 20, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(380, 20, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(381, 21, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(382, 21, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(383, 21, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(384, 21, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(385, 21, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(386, 21, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(387, 21, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(388, 21, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(389, 21, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(390, 21, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(391, 21, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(392, 21, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(393, 21, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(394, 21, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(395, 21, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(396, 21, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(397, 21, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(398, 21, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(399, 21, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(400, 22, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(401, 22, 17, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(402, 22, 18, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(403, 22, 1, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(404, 22, 2, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(405, 22, 5, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(406, 22, 12, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(407, 22, 13, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(408, 22, 14, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(409, 22, 15, 2, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(410, 22, 3, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(411, 22, 5, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(412, 22, 6, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(413, 22, 7, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(414, 22, 8, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(415, 22, 9, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(416, 22, 10, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(417, 22, 11, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(418, 22, 12, 3, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(419, 23, 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(420, 23, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(421, 23, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(422, 23, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(423, 23, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(424, 23, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(425, 23, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(426, 23, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(427, 23, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(428, 23, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(429, 23, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(430, 23, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(431, 23, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(432, 23, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(433, 23, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(434, 23, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(435, 23, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(436, 23, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(437, 23, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(438, 24, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(439, 24, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(440, 24, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(441, 24, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(442, 24, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(443, 24, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(444, 24, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(445, 24, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(446, 24, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(447, 24, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(448, 24, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(449, 24, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(450, 24, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(451, 24, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(452, 24, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(453, 24, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(454, 24, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(455, 24, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(456, 24, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(457, 25, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(458, 25, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(459, 25, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(460, 25, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(461, 25, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(462, 25, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(463, 25, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(464, 25, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(465, 25, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(466, 25, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(467, 25, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(468, 25, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(469, 25, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(470, 25, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(471, 25, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(472, 25, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(473, 25, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(474, 25, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(475, 25, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(476, 26, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(477, 26, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(478, 26, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(479, 26, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(480, 26, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(481, 26, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(482, 26, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(483, 26, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(484, 26, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(485, 26, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(486, 26, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(487, 26, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(488, 26, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(489, 26, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(490, 26, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(491, 26, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(492, 26, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(493, 26, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(494, 26, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(495, 27, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(496, 27, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(497, 27, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(498, 27, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(499, 27, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(500, 27, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(501, 27, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(502, 27, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(503, 27, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(504, 27, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(505, 27, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(506, 27, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(507, 27, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(508, 27, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(509, 27, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(510, 27, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(511, 27, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(512, 27, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(513, 27, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(514, 28, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(515, 28, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(516, 28, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(517, 28, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(518, 28, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(519, 28, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(520, 28, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(521, 28, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(522, 28, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(523, 28, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(524, 28, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(525, 28, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(526, 28, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(527, 28, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(528, 28, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(529, 28, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(530, 28, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(531, 28, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(532, 28, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(533, 29, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(534, 29, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(535, 29, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(536, 29, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(537, 29, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(538, 29, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(539, 29, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(540, 29, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(541, 29, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(542, 29, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(543, 29, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(544, 29, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(545, 29, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(546, 29, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(547, 29, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(548, 29, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(549, 29, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(550, 29, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(551, 29, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(552, 30, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(553, 30, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(554, 30, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(555, 30, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(556, 30, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(557, 30, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(558, 30, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(559, 30, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(560, 30, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(561, 30, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(562, 30, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(563, 30, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(564, 30, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(565, 30, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(566, 30, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(567, 30, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(568, 30, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(569, 30, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(570, 30, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(571, 31, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(572, 31, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(573, 31, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(574, 31, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(575, 31, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(576, 31, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(577, 31, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(578, 31, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(579, 31, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(580, 31, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(581, 31, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(582, 31, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(583, 31, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(584, 31, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(585, 31, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(586, 31, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(587, 31, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(588, 31, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(589, 31, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(590, 32, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(591, 32, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(592, 32, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(593, 32, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(594, 32, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(595, 32, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(596, 32, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(597, 32, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(598, 32, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(599, 32, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(600, 32, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(601, 32, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(602, 32, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(603, 32, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(604, 32, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(605, 32, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(606, 32, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(607, 32, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(608, 32, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(609, 33, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(610, 33, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(611, 33, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(612, 33, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(613, 33, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(614, 33, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(615, 33, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(616, 33, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(617, 33, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(618, 33, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(619, 33, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(620, 33, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(621, 33, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(622, 33, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(623, 33, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(624, 33, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(625, 33, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(626, 33, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(627, 33, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(628, 34, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(629, 34, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(630, 34, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(631, 34, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(632, 34, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(633, 34, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(634, 34, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(635, 34, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(636, 34, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(637, 34, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(638, 34, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(639, 34, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(640, 34, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(641, 34, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(642, 34, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(643, 34, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(644, 34, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(645, 34, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(646, 34, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(647, 35, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(648, 35, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(649, 35, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(650, 35, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(651, 35, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(652, 35, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(653, 35, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(654, 35, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(655, 35, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(656, 35, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(657, 35, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(658, 35, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(659, 35, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(660, 35, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(661, 35, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(662, 35, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(663, 35, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(664, 35, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(665, 35, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(666, 36, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(667, 36, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(668, 36, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(669, 36, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(670, 36, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(671, 36, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(672, 36, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(673, 36, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(674, 36, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(675, 36, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(676, 36, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(677, 36, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(678, 36, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(679, 36, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(680, 36, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(681, 36, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(682, 36, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(683, 36, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(684, 36, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(685, 37, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(686, 37, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(687, 37, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(688, 37, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(689, 37, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(690, 37, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(691, 37, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(692, 37, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(693, 37, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(694, 37, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(695, 37, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(696, 37, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(697, 37, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(698, 37, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(699, 37, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(700, 37, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(701, 37, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(702, 37, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(703, 37, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(704, 38, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(705, 38, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(706, 38, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(707, 38, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(708, 38, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(709, 38, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(710, 38, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(711, 38, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(712, 38, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(713, 38, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(714, 38, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(715, 38, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(716, 38, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(717, 38, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(718, 38, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(719, 38, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(720, 38, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(721, 38, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(722, 38, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(723, 39, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(724, 39, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(725, 39, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(726, 39, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(727, 39, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(728, 39, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(729, 39, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(730, 39, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(731, 39, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(732, 39, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(733, 39, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(734, 39, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(735, 39, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(736, 39, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(737, 39, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(738, 39, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(739, 39, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(740, 39, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(741, 39, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(742, 40, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(743, 40, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(744, 40, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(745, 40, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(746, 40, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(747, 40, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(748, 40, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(749, 40, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(750, 40, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(751, 40, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(752, 40, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(753, 40, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(754, 40, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(755, 40, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(756, 40, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(757, 40, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(758, 40, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(759, 40, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(760, 40, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(761, 41, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(762, 41, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(763, 41, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(764, 41, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(765, 41, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(766, 41, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(767, 41, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(768, 41, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(769, 41, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(770, 41, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(771, 41, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(772, 41, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(773, 41, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(774, 41, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(775, 41, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(776, 41, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(777, 41, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(778, 41, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(779, 41, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(780, 42, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(781, 42, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(782, 42, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(783, 42, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(784, 42, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(785, 42, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(786, 42, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(787, 42, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(788, 42, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(789, 42, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(790, 42, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(791, 42, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(792, 42, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(793, 42, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(794, 42, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(795, 42, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(796, 42, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(797, 42, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(798, 42, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(799, 43, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(800, 43, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(801, 43, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(802, 43, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(803, 43, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(804, 43, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(805, 43, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(806, 43, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(807, 43, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(808, 43, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(809, 43, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(810, 43, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(811, 43, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(812, 43, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(813, 43, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(814, 43, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(815, 43, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44');
INSERT INTO `teaching_room_types` (`id`, `teaching_id`, `room_id`, `type_id`, `created_at`, `updated_at`) VALUES
(816, 43, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(817, 43, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(818, 44, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(819, 44, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(820, 44, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(821, 44, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(822, 44, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(823, 44, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(824, 44, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(825, 44, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(826, 44, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(827, 44, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(828, 44, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(829, 44, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(830, 44, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(831, 44, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(832, 44, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(833, 44, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(834, 44, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(835, 44, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(836, 44, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(837, 45, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(838, 45, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(839, 45, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(840, 45, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(841, 45, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(842, 45, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(843, 45, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(844, 45, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(845, 45, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(846, 45, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(847, 45, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(848, 45, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(849, 45, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(850, 45, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(851, 45, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(852, 45, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(853, 45, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(854, 45, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(855, 45, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(856, 46, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(857, 46, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(858, 46, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(859, 46, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(860, 46, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(861, 46, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(862, 46, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(863, 46, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(864, 46, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(865, 46, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(866, 46, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(867, 46, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(868, 46, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(869, 46, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(870, 46, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(871, 46, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(872, 46, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(873, 46, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(874, 46, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(875, 47, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(876, 47, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(877, 47, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(878, 47, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(879, 47, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(880, 47, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(881, 47, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(882, 47, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(883, 47, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(884, 47, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(885, 47, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(886, 47, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(887, 47, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(888, 47, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(889, 47, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(890, 47, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(891, 47, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(892, 47, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(893, 47, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(894, 48, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(895, 48, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(896, 48, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(897, 48, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(898, 48, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(899, 48, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(900, 48, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(901, 48, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(902, 48, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(903, 48, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(904, 48, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(905, 48, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(906, 48, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(907, 48, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(908, 48, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(909, 48, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(910, 48, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(911, 48, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(912, 48, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(913, 49, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(914, 49, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(915, 49, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(916, 49, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(917, 49, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(918, 49, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(919, 49, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(920, 49, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(921, 49, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(922, 49, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(923, 49, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(924, 49, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(925, 49, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(926, 49, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(927, 49, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(928, 49, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(929, 49, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(930, 49, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(931, 49, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(932, 50, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(933, 50, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(934, 50, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(935, 50, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(936, 50, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(937, 50, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(938, 50, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(939, 50, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(940, 50, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(941, 50, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(942, 50, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(943, 50, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(944, 50, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(945, 50, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(946, 50, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(947, 50, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(948, 50, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(949, 50, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(950, 50, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(951, 51, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(952, 51, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(953, 51, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(954, 51, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(955, 51, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(956, 51, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(957, 51, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(958, 51, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(959, 51, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(960, 51, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(961, 51, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(962, 51, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(963, 51, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(964, 51, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(965, 51, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(966, 51, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(967, 51, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(968, 51, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(969, 51, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(970, 52, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(971, 52, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(972, 52, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(973, 52, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(974, 52, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(975, 52, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(976, 52, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(977, 52, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(978, 52, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(979, 52, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(980, 52, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(981, 52, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(982, 52, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(983, 52, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(984, 52, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(985, 52, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(986, 52, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(987, 52, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(988, 52, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(989, 53, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(990, 53, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(991, 53, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(992, 53, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(993, 53, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(994, 53, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(995, 53, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(996, 53, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(997, 53, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(998, 53, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(999, 53, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1000, 53, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1001, 53, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1002, 53, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1003, 53, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1004, 53, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1005, 53, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1006, 53, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1007, 53, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1008, 54, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1009, 54, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1010, 54, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1011, 54, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1012, 54, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1013, 54, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1014, 54, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1015, 54, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1016, 54, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1017, 54, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1018, 54, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1019, 54, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1020, 54, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1021, 54, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1022, 54, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1023, 54, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1024, 54, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1025, 54, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1026, 54, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1027, 55, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1028, 55, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1029, 55, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1030, 55, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1031, 55, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1032, 55, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1033, 55, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1034, 55, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1035, 55, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1036, 55, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1037, 55, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1038, 55, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1039, 55, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1040, 55, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1041, 55, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1042, 55, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1043, 55, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1044, 55, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1045, 55, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1046, 56, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1047, 56, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1048, 56, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1049, 56, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1050, 56, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1051, 56, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1052, 56, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1053, 56, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1054, 56, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1055, 56, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1056, 56, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1057, 56, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1058, 56, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1059, 56, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1060, 56, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1061, 56, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1062, 56, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1063, 56, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1064, 56, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1065, 57, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1066, 57, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1067, 57, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1068, 57, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1069, 57, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1070, 57, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1071, 57, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1072, 57, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1073, 57, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1074, 57, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1075, 57, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1076, 57, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1077, 57, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1078, 57, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1079, 57, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1080, 57, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1081, 57, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1082, 57, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1083, 57, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1084, 58, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1085, 58, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1086, 58, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1087, 58, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1088, 58, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1089, 58, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1090, 58, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1091, 58, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1092, 58, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1093, 58, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1094, 58, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1095, 58, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1096, 58, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1097, 58, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1098, 58, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1099, 58, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1100, 58, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1101, 58, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1102, 58, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1103, 59, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1104, 59, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1105, 59, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1106, 59, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1107, 59, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1108, 59, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1109, 59, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1110, 59, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1111, 59, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1112, 59, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1113, 59, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1114, 59, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1115, 59, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1116, 59, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1117, 59, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1118, 59, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1119, 59, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1120, 59, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1121, 59, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1122, 60, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1123, 60, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1124, 60, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1125, 60, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1126, 60, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1127, 60, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1128, 60, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1129, 60, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1130, 60, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1131, 60, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1132, 60, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1133, 60, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1134, 60, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1135, 60, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1136, 60, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1137, 60, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1138, 60, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1139, 60, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1140, 60, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1141, 61, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1142, 61, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1143, 61, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1144, 61, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1145, 61, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1146, 61, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1147, 61, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1148, 61, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1149, 61, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1150, 61, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1151, 61, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1152, 61, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1153, 61, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1154, 61, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1155, 61, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1156, 61, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1157, 61, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1158, 61, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1159, 61, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1160, 62, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1161, 62, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1162, 62, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1163, 62, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1164, 62, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1165, 62, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1166, 62, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1167, 62, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1168, 62, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1169, 62, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1170, 62, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1171, 62, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1172, 62, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1173, 62, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1174, 62, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1175, 62, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1176, 62, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1177, 62, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1178, 62, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1179, 63, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1180, 63, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1181, 63, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1182, 63, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1183, 63, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1184, 63, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1185, 63, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1186, 63, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1187, 63, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1188, 63, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1189, 63, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1190, 63, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1191, 63, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1192, 63, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1193, 63, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1194, 63, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1195, 63, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1196, 63, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1197, 63, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1198, 64, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1199, 64, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1200, 64, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1201, 64, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1202, 64, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1203, 64, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1204, 64, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1205, 64, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1206, 64, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1207, 64, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1208, 64, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1209, 64, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1210, 64, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1211, 64, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1212, 64, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1213, 64, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1214, 64, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1215, 64, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1216, 64, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1217, 65, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1218, 65, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1219, 65, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1220, 65, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1221, 65, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1222, 65, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1223, 65, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1224, 65, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1225, 65, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1226, 65, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1227, 65, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1228, 65, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1229, 65, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1230, 65, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1231, 65, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1232, 65, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1233, 65, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1234, 65, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1235, 65, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1236, 66, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1237, 66, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1238, 66, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1239, 66, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1240, 66, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1241, 66, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1242, 66, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1243, 66, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1244, 66, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1245, 66, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1246, 66, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1247, 66, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1248, 66, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1249, 66, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1250, 66, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1251, 66, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1252, 66, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1253, 66, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1254, 66, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1255, 67, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1256, 67, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1257, 67, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1258, 67, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1259, 67, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1260, 67, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1261, 67, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1262, 67, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1263, 67, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1264, 67, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1265, 67, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1266, 67, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1267, 67, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1268, 67, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1269, 67, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1270, 67, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1271, 67, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1272, 67, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1273, 67, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1274, 68, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1275, 68, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1276, 68, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1277, 68, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1278, 68, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1279, 68, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1280, 68, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1281, 68, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1282, 68, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1283, 68, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1284, 68, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1285, 68, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1286, 68, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1287, 68, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1288, 68, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1289, 68, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1290, 68, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1291, 68, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1292, 68, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1293, 69, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1294, 69, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1295, 69, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1296, 69, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1297, 69, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1298, 69, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1299, 69, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1300, 69, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1301, 69, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1302, 69, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1303, 69, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1304, 69, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1305, 69, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1306, 69, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1307, 69, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1308, 69, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1309, 69, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1310, 69, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1311, 69, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1312, 70, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1313, 70, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1314, 70, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1315, 70, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1316, 70, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1317, 70, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1318, 70, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1319, 70, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1320, 70, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1321, 70, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1322, 70, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1323, 70, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1324, 70, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1325, 70, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1326, 70, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1327, 70, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1328, 70, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1329, 70, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1330, 70, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1331, 71, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1332, 71, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1333, 71, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1334, 71, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1335, 71, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1336, 71, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1337, 71, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1338, 71, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1339, 71, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1340, 71, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1341, 71, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1342, 71, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1343, 71, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1344, 71, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1345, 71, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1346, 71, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1347, 71, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1348, 71, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1349, 71, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1350, 72, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1351, 72, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1352, 72, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1353, 72, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1354, 72, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1355, 72, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1356, 72, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1357, 72, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1358, 72, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1359, 72, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1360, 72, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1361, 72, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1362, 72, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1363, 72, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1364, 72, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1365, 72, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1366, 72, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1367, 72, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1368, 72, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1369, 73, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1370, 73, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1371, 73, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1372, 73, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1373, 73, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1374, 73, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1375, 73, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1376, 73, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1377, 73, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1378, 73, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1379, 73, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1380, 73, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1381, 73, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1382, 73, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1383, 73, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1384, 73, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1385, 73, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1386, 73, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1387, 73, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1388, 74, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1389, 74, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1390, 74, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1391, 74, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1392, 74, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1393, 74, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1394, 74, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1395, 74, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1396, 74, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1397, 74, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1398, 74, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1399, 74, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1400, 74, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1401, 74, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1402, 74, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1403, 74, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1404, 74, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1405, 74, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1406, 74, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1407, 75, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1408, 75, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1409, 75, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1410, 75, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1411, 75, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1412, 75, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1413, 75, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1414, 75, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1415, 75, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1416, 75, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1417, 75, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1418, 75, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1419, 75, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1420, 75, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1421, 75, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1422, 75, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1423, 75, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1424, 75, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1425, 75, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1426, 76, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1427, 76, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1428, 76, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1429, 76, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1430, 76, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1431, 76, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1432, 76, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1433, 76, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1434, 76, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1435, 76, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1436, 76, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1437, 76, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1438, 76, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1439, 76, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1440, 76, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1441, 76, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1442, 76, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1443, 76, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1444, 76, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1445, 77, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1446, 77, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1447, 77, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1448, 77, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1449, 77, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1450, 77, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1451, 77, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1452, 77, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1453, 77, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1454, 77, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1455, 77, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1456, 77, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1457, 77, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1458, 77, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1459, 77, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1460, 77, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1461, 77, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1462, 77, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1463, 77, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1464, 78, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1465, 78, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1466, 78, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1467, 78, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1468, 78, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1469, 78, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1470, 78, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1471, 78, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1472, 78, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1473, 78, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1474, 78, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1475, 78, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1476, 78, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1477, 78, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1478, 78, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1479, 78, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1480, 78, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1481, 78, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1482, 78, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1483, 79, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1484, 79, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1485, 79, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1486, 79, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1487, 79, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1488, 79, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1489, 79, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1490, 79, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1491, 79, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1492, 79, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1493, 79, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1494, 79, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1495, 79, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1496, 79, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1497, 79, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1498, 79, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1499, 79, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1500, 79, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1501, 79, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1502, 80, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1503, 80, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1504, 80, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1505, 80, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1506, 80, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1507, 80, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1508, 80, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1509, 80, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1510, 80, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1511, 80, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1512, 80, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1513, 80, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1514, 80, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1515, 80, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1516, 80, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1517, 80, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1518, 80, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1519, 80, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1520, 80, 12, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1521, 81, 16, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1522, 81, 17, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1523, 81, 18, 1, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1524, 81, 1, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1525, 81, 2, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1526, 81, 5, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1527, 81, 12, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1528, 81, 13, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1529, 81, 14, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1530, 81, 15, 2, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1531, 81, 3, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1532, 81, 5, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1533, 81, 6, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1534, 81, 7, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1535, 81, 8, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1536, 81, 9, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1537, 81, 10, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1538, 81, 11, 3, '2025-12-05 09:33:44', '2025-12-05 09:33:44'),
(1539, 81, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1540, 82, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1541, 82, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1542, 82, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1543, 82, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1544, 82, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1545, 82, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1546, 82, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1547, 82, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1548, 82, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1549, 82, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1550, 82, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1551, 82, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1552, 82, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1553, 82, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1554, 82, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1555, 82, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1556, 82, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1557, 82, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1558, 82, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1559, 83, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1560, 83, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1561, 83, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1562, 83, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1563, 83, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1564, 83, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1565, 83, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1566, 83, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1567, 83, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1568, 83, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1569, 83, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1570, 83, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1571, 83, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1572, 83, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1573, 83, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1574, 83, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1575, 83, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1576, 83, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1577, 83, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1578, 84, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1579, 84, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1580, 84, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1581, 84, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1582, 84, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1583, 84, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1584, 84, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1585, 84, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1586, 84, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1587, 84, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1588, 84, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1589, 84, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1590, 84, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1591, 84, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1592, 84, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1593, 84, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1594, 84, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1595, 84, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1596, 84, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1597, 85, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1598, 85, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1599, 85, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1600, 85, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1601, 85, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1602, 85, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1603, 85, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1604, 85, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1605, 85, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1606, 85, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1607, 85, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1608, 85, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1609, 85, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1610, 85, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1611, 85, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1612, 85, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1613, 85, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1614, 85, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1615, 85, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45');
INSERT INTO `teaching_room_types` (`id`, `teaching_id`, `room_id`, `type_id`, `created_at`, `updated_at`) VALUES
(1616, 86, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1617, 86, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1618, 86, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1619, 86, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1620, 86, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1621, 86, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1622, 86, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1623, 86, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1624, 86, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1625, 86, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1626, 86, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1627, 86, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1628, 86, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1629, 86, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1630, 86, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1631, 86, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1632, 86, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1633, 86, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1634, 86, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1635, 87, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1636, 87, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1637, 87, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1638, 87, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1639, 87, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1640, 87, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1641, 87, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1642, 87, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1643, 87, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1644, 87, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1645, 87, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1646, 87, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1647, 87, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1648, 87, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1649, 87, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1650, 87, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1651, 87, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1652, 87, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1653, 87, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1654, 88, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1655, 88, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1656, 88, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1657, 88, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1658, 88, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1659, 88, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1660, 88, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1661, 88, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1662, 88, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1663, 88, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1664, 88, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1665, 88, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1666, 88, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1667, 88, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1668, 88, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1669, 88, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1670, 88, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1671, 88, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1672, 88, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1673, 89, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1674, 89, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1675, 89, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1676, 89, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1677, 89, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1678, 89, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1679, 89, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1680, 89, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1681, 89, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1682, 89, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1683, 89, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1684, 89, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1685, 89, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1686, 89, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1687, 89, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1688, 89, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1689, 89, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1690, 89, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1691, 89, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1692, 90, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1693, 90, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1694, 90, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1695, 90, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1696, 90, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1697, 90, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1698, 90, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1699, 90, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1700, 90, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1701, 90, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1702, 90, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1703, 90, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1704, 90, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1705, 90, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1706, 90, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1707, 90, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1708, 90, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1709, 90, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1710, 90, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1711, 91, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1712, 91, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1713, 91, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1714, 91, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1715, 91, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1716, 91, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1717, 91, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1718, 91, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1719, 91, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1720, 91, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1721, 91, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1722, 91, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1723, 91, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1724, 91, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1725, 91, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1726, 91, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1727, 91, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1728, 91, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1729, 91, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1730, 92, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1731, 92, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1732, 92, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1733, 92, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1734, 92, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1735, 92, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1736, 92, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1737, 92, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1738, 92, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1739, 92, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1740, 92, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1741, 92, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1742, 92, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1743, 92, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1744, 92, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1745, 92, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1746, 92, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1747, 92, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1748, 92, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1749, 93, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1750, 93, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1751, 93, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1752, 93, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1753, 93, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1754, 93, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1755, 93, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1756, 93, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1757, 93, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1758, 93, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1759, 93, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1760, 93, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1761, 93, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1762, 93, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1763, 93, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1764, 93, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1765, 93, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1766, 93, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1767, 93, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1768, 94, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1769, 94, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1770, 94, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1771, 94, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1772, 94, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1773, 94, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1774, 94, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1775, 94, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1776, 94, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1777, 94, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1778, 94, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1779, 94, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1780, 94, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1781, 94, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1782, 94, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1783, 94, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1784, 94, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1785, 94, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1786, 94, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1787, 95, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1788, 95, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1789, 95, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1790, 95, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1791, 95, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1792, 95, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1793, 95, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1794, 95, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1795, 95, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1796, 95, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1797, 95, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1798, 95, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1799, 95, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1800, 95, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1801, 95, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1802, 95, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1803, 95, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1804, 95, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1805, 95, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1806, 96, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1807, 96, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1808, 96, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1809, 96, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1810, 96, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1811, 96, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1812, 96, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1813, 96, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1814, 96, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1815, 96, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1816, 96, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1817, 96, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1818, 96, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1819, 96, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1820, 96, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1821, 96, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1822, 96, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1823, 96, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1824, 96, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1825, 97, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1826, 97, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1827, 97, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1828, 97, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1829, 97, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1830, 97, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1831, 97, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1832, 97, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1833, 97, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1834, 97, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1835, 97, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1836, 97, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1837, 97, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1838, 97, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1839, 97, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1840, 97, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1841, 97, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1842, 97, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1843, 97, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1844, 98, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1845, 98, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1846, 98, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1847, 98, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1848, 98, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1849, 98, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1850, 98, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1851, 98, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1852, 98, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1853, 98, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1854, 98, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1855, 98, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1856, 98, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1857, 98, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1858, 98, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1859, 98, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1860, 98, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1861, 98, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1862, 98, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1863, 99, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1864, 99, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1865, 99, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1866, 99, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1867, 99, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1868, 99, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1869, 99, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1870, 99, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1871, 99, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1872, 99, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1873, 99, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1874, 99, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1875, 99, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1876, 99, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1877, 99, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1878, 99, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1879, 99, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1880, 99, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1881, 99, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1882, 100, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1883, 100, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1884, 100, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1885, 100, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1886, 100, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1887, 100, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1888, 100, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1889, 100, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1890, 100, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1891, 100, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1892, 100, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1893, 100, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1894, 100, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1895, 100, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1896, 100, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1897, 100, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1898, 100, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1899, 100, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1900, 100, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1901, 101, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1902, 101, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1903, 101, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1904, 101, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1905, 101, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1906, 101, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1907, 101, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1908, 101, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1909, 101, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1910, 101, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1911, 101, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1912, 101, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1913, 101, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1914, 101, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1915, 101, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1916, 101, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1917, 101, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1918, 101, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1919, 101, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1920, 102, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1921, 102, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1922, 102, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1923, 102, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1924, 102, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1925, 102, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1926, 102, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1927, 102, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1928, 102, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1929, 102, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1930, 102, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1931, 102, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1932, 102, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1933, 102, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1934, 102, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1935, 102, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1936, 102, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1937, 102, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1938, 102, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1939, 103, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1940, 103, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1941, 103, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1942, 103, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1943, 103, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1944, 103, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1945, 103, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1946, 103, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1947, 103, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1948, 103, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1949, 103, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1950, 103, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1951, 103, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1952, 103, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1953, 103, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1954, 103, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1955, 103, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1956, 103, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1957, 103, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1958, 104, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1959, 104, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1960, 104, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1961, 104, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1962, 104, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1963, 104, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1964, 104, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1965, 104, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1966, 104, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1967, 104, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1968, 104, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1969, 104, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1970, 104, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1971, 104, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1972, 104, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1973, 104, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1974, 104, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1975, 104, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1976, 104, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1977, 105, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1978, 105, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1979, 105, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1980, 105, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1981, 105, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1982, 105, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1983, 105, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1984, 105, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1985, 105, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1986, 105, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1987, 105, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1988, 105, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1989, 105, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1990, 105, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1991, 105, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1992, 105, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1993, 105, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1994, 105, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1995, 105, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1996, 106, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1997, 106, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1998, 106, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(1999, 106, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2000, 106, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2001, 106, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2002, 106, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2003, 106, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2004, 106, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2005, 106, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2006, 106, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2007, 106, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2008, 106, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2009, 106, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2010, 106, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2011, 106, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2012, 106, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2013, 106, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2014, 106, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2015, 107, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2016, 107, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2017, 107, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2018, 107, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2019, 107, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2020, 107, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2021, 107, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2022, 107, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2023, 107, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2024, 107, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2025, 107, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2026, 107, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2027, 107, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2028, 107, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2029, 107, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2030, 107, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2031, 107, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2032, 107, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2033, 107, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2034, 108, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2035, 108, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2036, 108, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2037, 108, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2038, 108, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2039, 108, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2040, 108, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2041, 108, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2042, 108, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2043, 108, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2044, 108, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2045, 108, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2046, 108, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2047, 108, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2048, 108, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2049, 108, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2050, 108, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2051, 108, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2052, 108, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2053, 109, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2054, 109, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2055, 109, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2056, 109, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2057, 109, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2058, 109, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2059, 109, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2060, 109, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2061, 109, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2062, 109, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2063, 109, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2064, 109, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2065, 109, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2066, 109, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2067, 109, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2068, 109, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2069, 109, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2070, 109, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2071, 109, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2072, 110, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2073, 110, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2074, 110, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2075, 110, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2076, 110, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2077, 110, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2078, 110, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2079, 110, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2080, 110, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2081, 110, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2082, 110, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2083, 110, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2084, 110, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2085, 110, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2086, 110, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2087, 110, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2088, 110, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2089, 110, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2090, 110, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2091, 111, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2092, 111, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2093, 111, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2094, 111, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2095, 111, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2096, 111, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2097, 111, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2098, 111, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2099, 111, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2100, 111, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2101, 111, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2102, 111, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2103, 111, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2104, 111, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2105, 111, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2106, 111, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2107, 111, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2108, 111, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2109, 111, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2110, 112, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2111, 112, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2112, 112, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2113, 112, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2114, 112, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2115, 112, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2116, 112, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2117, 112, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2118, 112, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2119, 112, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2120, 112, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2121, 112, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2122, 112, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2123, 112, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2124, 112, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2125, 112, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2126, 112, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2127, 112, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2128, 112, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2129, 113, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2130, 113, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2131, 113, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2132, 113, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2133, 113, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2134, 113, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2135, 113, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2136, 113, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2137, 113, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2138, 113, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2139, 113, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2140, 113, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2141, 113, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2142, 113, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2143, 113, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2144, 113, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2145, 113, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2146, 113, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2147, 113, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2148, 114, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2149, 114, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2150, 114, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2151, 114, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2152, 114, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2153, 114, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2154, 114, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2155, 114, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2156, 114, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2157, 114, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2158, 114, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2159, 114, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2160, 114, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2161, 114, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2162, 114, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2163, 114, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2164, 114, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2165, 114, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2166, 114, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2167, 115, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2168, 115, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2169, 115, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2170, 115, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2171, 115, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2172, 115, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2173, 115, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2174, 115, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2175, 115, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2176, 115, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2177, 115, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2178, 115, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2179, 115, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2180, 115, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2181, 115, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2182, 115, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2183, 115, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2184, 115, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2185, 115, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2186, 116, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2187, 116, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2188, 116, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2189, 116, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2190, 116, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2191, 116, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2192, 116, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2193, 116, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2194, 116, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2195, 116, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2196, 116, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2197, 116, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2198, 116, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2199, 116, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2200, 116, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2201, 116, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2202, 116, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2203, 116, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2204, 116, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2205, 117, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2206, 117, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2207, 117, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2208, 117, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2209, 117, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2210, 117, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2211, 117, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2212, 117, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2213, 117, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2214, 117, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2215, 117, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2216, 117, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2217, 117, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2218, 117, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2219, 117, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2220, 117, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2221, 117, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2222, 117, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2223, 117, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2224, 118, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2225, 118, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2226, 118, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2227, 118, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2228, 118, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2229, 118, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2230, 118, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2231, 118, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2232, 118, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2233, 118, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2234, 118, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2235, 118, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2236, 118, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2237, 118, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2238, 118, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2239, 118, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2240, 118, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2241, 118, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2242, 118, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2243, 119, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2244, 119, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2245, 119, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2246, 119, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2247, 119, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2248, 119, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2249, 119, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2250, 119, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2251, 119, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2252, 119, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2253, 119, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2254, 119, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2255, 119, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2256, 119, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2257, 119, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2258, 119, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2259, 119, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2260, 119, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2261, 119, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2262, 120, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2263, 120, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2264, 120, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2265, 120, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2266, 120, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2267, 120, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2268, 120, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2269, 120, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2270, 120, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2271, 120, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2272, 120, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2273, 120, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2274, 120, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2275, 120, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2276, 120, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2277, 120, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2278, 120, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2279, 120, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2280, 120, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2281, 121, 16, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2282, 121, 17, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2283, 121, 18, 1, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2284, 121, 1, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2285, 121, 2, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2286, 121, 5, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2287, 121, 12, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2288, 121, 13, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2289, 121, 14, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2290, 121, 15, 2, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2291, 121, 3, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2292, 121, 5, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2293, 121, 6, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2294, 121, 7, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2295, 121, 8, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2296, 121, 9, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2297, 121, 10, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2298, 121, 11, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45'),
(2299, 121, 12, 3, '2025-12-05 09:33:45', '2025-12-05 09:33:45');

-- --------------------------------------------------------

--
-- Structure de la table `timetables`
--

CREATE TABLE `timetables` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `week_id` bigint(20) UNSIGNED NOT NULL,
  `promotion_id` bigint(20) UNSIGNED NOT NULL,
  `slot_id` bigint(20) UNSIGNED NOT NULL,
  `day_id` int(11) DEFAULT NULL,
  `start_time` time DEFAULT NULL,
  `duration` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `timetables`
--

INSERT INTO `timetables` (`id`, `week_id`, `promotion_id`, `slot_id`, `day_id`, `start_time`, `duration`, `created_at`, `updated_at`) VALUES
(659, 3, 1, 1, 4, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(660, 3, 1, 2, 0, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(661, 3, 1, 3, 2, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(662, 3, 1, 4, 3, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(663, 3, 1, 5, 1, '13:30:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(664, 3, 1, 6, 1, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(665, 3, 1, 7, 3, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(666, 3, 1, 8, 1, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(667, 3, 1, 9, 0, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(668, 3, 1, 10, 2, '10:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(669, 3, 1, 11, 4, '10:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(670, 3, 1, 12, 3, '10:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(671, 3, 1, 13, 4, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(672, 3, 1, 14, 0, '09:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(673, 3, 1, 15, 2, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(674, 3, 1, 16, 1, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(675, 3, 1, 17, 3, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(676, 3, 1, 18, 2, '09:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(677, 3, 1, 19, 0, '09:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(678, 3, 1, 20, 0, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(679, 3, 1, 21, 0, '08:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(680, 3, 1, 22, 4, '08:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(681, 3, 1, 23, 2, '08:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(682, 3, 1, 24, 2, '15:30:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(683, 3, 1, 25, 1, '10:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(684, 3, 1, 26, 0, '10:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(685, 3, 1, 27, 1, '10:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(686, 3, 1, 28, 1, '10:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(687, 3, 1, 29, 1, '10:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(688, 3, 1, 30, 4, '15:30:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(689, 3, 1, 31, 2, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(690, 3, 1, 32, 4, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(691, 3, 1, 33, 1, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(692, 3, 1, 34, 1, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(693, 3, 1, 35, 2, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(694, 3, 1, 36, 4, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(695, 3, 1, 37, 4, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(696, 3, 1, 38, 2, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(697, 3, 1, 39, 0, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(698, 3, 1, 40, 2, '09:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(699, 3, 1, 41, 1, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(700, 3, 1, 42, 1, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(701, 3, 1, 43, 3, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(702, 3, 1, 44, 4, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(703, 3, 1, 45, 1, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(704, 3, 1, 46, 0, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(705, 3, 1, 47, 2, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(706, 3, 1, 48, 2, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(707, 3, 1, 49, 0, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(708, 3, 2, 50, 0, '08:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(709, 3, 2, 51, 2, '10:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(710, 3, 2, 52, 3, '08:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(711, 3, 2, 53, 0, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(712, 3, 2, 54, 4, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(713, 3, 2, 55, 3, '10:00:00', 60, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(714, 3, 2, 56, 2, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(715, 3, 2, 57, 4, '09:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(716, 3, 2, 58, 1, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(717, 3, 2, 59, 1, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(718, 3, 2, 60, 4, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(719, 3, 2, 61, 4, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(720, 3, 2, 62, 1, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(721, 3, 2, 63, 1, '10:00:00', 90, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(722, 3, 2, 64, 0, '09:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(723, 3, 2, 65, 2, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(724, 3, 2, 66, 1, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(725, 3, 2, 67, 2, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(726, 3, 2, 68, 3, '10:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(727, 3, 2, 69, 4, '10:30:00', 60, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(728, 3, 2, 70, 1, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(729, 3, 2, 71, 2, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(730, 3, 2, 72, 2, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(731, 3, 2, 73, 2, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(732, 3, 2, 74, 2, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(733, 3, 2, 75, 4, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(734, 3, 2, 76, 1, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(735, 3, 2, 77, 4, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(736, 3, 2, 78, 0, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(737, 3, 2, 79, 0, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(738, 3, 2, 80, 1, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(739, 3, 2, 81, 2, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(740, 3, 2, 82, 1, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(741, 3, 3, 83, 0, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(742, 3, 3, 84, 0, '08:00:00', 60, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(743, 3, 3, 85, 1, '08:00:00', 60, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(744, 3, 3, 86, 2, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(745, 3, 3, 87, 2, '10:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(746, 3, 3, 88, 4, '08:00:00', 60, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(747, 3, 3, 89, 2, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(748, 3, 3, 90, 0, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(749, 3, 3, 91, 0, '09:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(750, 3, 3, 92, 1, '09:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(751, 3, 3, 93, 2, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(752, 3, 3, 94, 3, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(753, 3, 3, 95, 4, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(754, 3, 3, 96, 1, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(755, 3, 3, 97, 2, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(756, 3, 3, 98, 4, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(757, 3, 3, 99, 4, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(758, 3, 3, 100, 4, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(759, 3, 3, 101, 4, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(760, 3, 3, 102, 4, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(761, 3, 3, 103, 0, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(762, 3, 3, 104, 4, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(763, 3, 3, 105, 4, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(764, 3, 3, 106, 1, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(765, 3, 3, 107, 1, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(766, 3, 3, 108, 0, '09:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(767, 3, 3, 109, 2, '15:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(768, 3, 3, 110, 4, '10:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(769, 3, 3, 111, 2, '08:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(770, 3, 3, 112, 1, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(771, 3, 3, 113, 3, '10:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(772, 3, 3, 114, 0, '13:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(773, 3, 3, 115, 3, '09:00:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34'),
(774, 3, 3, 116, 1, '09:30:00', 120, '2025-12-05 09:42:34', '2025-12-05 09:42:34');

-- --------------------------------------------------------

--
-- Structure de la table `timetable_room`
--

CREATE TABLE `timetable_room` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `timetable_id` bigint(20) UNSIGNED NOT NULL,
  `room_id` bigint(20) UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `timetable_room`
--

INSERT INTO `timetable_room` (`id`, `timetable_id`, `room_id`) VALUES
(233, 659, 5),
(234, 660, 5),
(235, 661, 15),
(236, 662, 12),
(237, 663, 15),
(238, 664, 16),
(239, 665, 18),
(240, 666, 12),
(241, 667, 12),
(242, 668, 12),
(243, 669, 16),
(244, 670, 18),
(245, 671, 2),
(246, 672, 6),
(247, 673, 13),
(248, 674, 14),
(249, 675, 7),
(250, 676, 3),
(251, 677, 16),
(252, 678, 17),
(253, 679, 18),
(254, 680, 16),
(255, 681, 2),
(256, 682, 7),
(257, 683, 16),
(258, 684, 14),
(259, 685, 13),
(260, 686, 12),
(261, 687, 1),
(262, 688, 5),
(263, 689, 13),
(264, 690, 7),
(265, 691, 7),
(266, 692, 13),
(267, 693, 14),
(268, 694, 10),
(269, 695, 7),
(270, 696, 4),
(271, 697, 12),
(272, 698, 18),
(273, 699, 18),
(274, 700, 4),
(275, 701, 10),
(276, 702, 1),
(277, 703, 1),
(278, 704, 6),
(279, 705, 16),
(280, 706, 2),
(281, 707, 15),
(282, 708, 16),
(283, 709, 16),
(284, 710, 16),
(285, 711, 18),
(286, 712, 15),
(287, 713, 1),
(288, 714, 16),
(289, 715, 2),
(290, 716, 7),
(291, 717, 7),
(292, 718, 1),
(293, 719, 4),
(294, 720, 5),
(295, 721, 18),
(296, 722, 18),
(297, 723, 18),
(298, 724, 16),
(299, 725, 4),
(300, 726, 17),
(301, 727, 5),
(302, 728, 4),
(303, 729, 1),
(304, 730, 11),
(305, 731, 13),
(306, 732, 5),
(307, 733, 17),
(308, 734, 2),
(309, 735, 14),
(310, 736, 13),
(311, 737, 10),
(312, 738, 5),
(313, 739, 16),
(314, 740, 15),
(315, 741, 5),
(316, 742, 7),
(317, 743, 3),
(318, 744, 18),
(319, 745, 1),
(320, 746, 12),
(321, 747, 4),
(322, 748, 11),
(323, 749, 17),
(324, 750, 2),
(325, 751, 2),
(326, 752, 1),
(327, 753, 2),
(328, 754, 11),
(329, 755, 14),
(330, 756, 16),
(331, 757, 10),
(332, 758, 1),
(333, 759, 3),
(334, 760, 13),
(335, 761, 14),
(336, 762, 3),
(337, 763, 13),
(338, 764, 14),
(339, 765, 6),
(340, 766, 15),
(341, 767, 10),
(342, 768, 17),
(343, 769, 12),
(344, 770, 12),
(345, 771, 12),
(346, 772, 4),
(347, 773, 14),
(348, 774, 11);

-- --------------------------------------------------------

--
-- Structure de la table `timetable_teacher`
--

CREATE TABLE `timetable_teacher` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `timetable_id` bigint(20) UNSIGNED NOT NULL,
  `teacher_id` bigint(20) UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `timetable_teacher`
--

INSERT INTO `timetable_teacher` (`id`, `timetable_id`, `teacher_id`) VALUES
(217, 659, 3),
(218, 660, 2),
(219, 661, 3),
(220, 662, 6),
(221, 663, 17),
(222, 664, 1),
(223, 665, 20),
(224, 666, 1),
(225, 667, 25),
(226, 668, 3),
(227, 669, 5),
(228, 670, 17),
(229, 671, 17),
(230, 672, 3),
(231, 673, 17),
(232, 674, 26),
(233, 675, 3),
(234, 676, 20),
(235, 677, 6),
(236, 678, 16),
(237, 679, 2),
(238, 680, 5),
(239, 681, 20),
(240, 682, 16),
(241, 683, 26),
(242, 684, 17),
(243, 685, 17),
(244, 686, 16),
(245, 687, 18),
(246, 688, 20),
(247, 689, 17),
(248, 690, 16),
(249, 691, 20),
(250, 692, 3),
(251, 693, 24),
(252, 694, 3),
(253, 695, 17),
(254, 696, 1),
(255, 697, 2),
(256, 698, 2),
(257, 699, 16),
(258, 700, 3),
(259, 701, 17),
(260, 702, 21),
(261, 703, 17),
(262, 704, 20),
(263, 705, 6),
(264, 706, 16),
(265, 707, 3),
(266, 708, 7),
(267, 709, 16),
(268, 710, 8),
(269, 713, 6),
(270, 714, 7),
(271, 715, 3),
(272, 716, 3),
(273, 717, 7),
(274, 718, 6),
(275, 719, 16),
(276, 720, 9),
(277, 721, 9),
(278, 722, 4),
(279, 723, 3),
(280, 724, 8),
(281, 725, 8),
(282, 726, 3),
(283, 727, 1),
(284, 728, 5),
(285, 729, 16),
(286, 730, 27),
(287, 731, 3),
(288, 732, 6),
(289, 733, 9),
(290, 734, 20),
(291, 735, 28),
(292, 736, 6),
(293, 737, 3),
(294, 738, 27),
(295, 739, 20),
(296, 740, 6),
(297, 741, 8),
(298, 742, 20),
(299, 743, 20),
(300, 744, 2),
(301, 745, 12),
(302, 746, 20),
(303, 747, 8),
(304, 748, 30),
(305, 749, 8),
(306, 750, 20),
(307, 752, 2),
(308, 753, 8),
(309, 754, 2),
(310, 755, 20),
(311, 756, 12),
(312, 757, 13),
(313, 758, 4),
(314, 760, 13),
(315, 762, 4),
(316, 763, 6),
(317, 765, 6),
(318, 766, 13),
(319, 767, 6),
(320, 768, 14),
(321, 769, 29),
(322, 771, 10),
(323, 772, 14),
(324, 774, 10);

-- --------------------------------------------------------

--
-- Structure de la table `trimesters`
--

CREATE TABLE `trimesters` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `trimester_number` int(11) NOT NULL,
  `year_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `trimesters`
--

INSERT INTO `trimesters` (`id`, `trimester_number`, `year_id`, `created_at`, `updated_at`) VALUES
(1, 1, 2, '2025-12-05 09:33:32', '2025-12-05 09:33:32'),
(2, 2, 2, '2025-12-05 09:33:32', '2025-12-05 09:33:32'),
(3, 3, 2, '2025-12-05 09:33:32', '2025-12-05 09:33:32');

-- --------------------------------------------------------

--
-- Structure de la table `users`
--

CREATE TABLE `users` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `username` varchar(255) NOT NULL,
  `password` varchar(255) DEFAULT NULL,
  `acronym` varchar(255) NOT NULL,
  `firstname` varchar(255) NOT NULL,
  `lastname` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `role_id` bigint(20) UNSIGNED NOT NULL,
  `remember_token` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `personal_password` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `users`
--

INSERT INTO `users` (`id`, `username`, `password`, `acronym`, `firstname`, `lastname`, `email`, `role_id`, `remember_token`, `created_at`, `updated_at`, `personal_password`) VALUES
(1, 'admin', '$2y$12$dpLf5Oy.ErSDFcwc/EDKieHjQU/iFQzCDWbDwiaDh0cNPF0MeK.O6', 'AS', 'Admin', 'System', 'admin@example.com', 1, '3ub7ZLoCDbEWaVicM6KaYGyGIGEB6OSaxh67tklvWphJPhVL0yd9xyzJqP7z', '2025-12-05 09:33:32', '2025-12-05 09:33:32', NULL),
(2, 'reader', '$2y$12$t5DmCUXD4fgbDVFHi/sM1e3gPrd/QnyuqRFQk0Kw4uXcaml3zJlgy', 'BR', 'Basic', 'Reader', 'reader@example.com', 3, 'ISQsqaEoYO', '2025-12-05 09:33:33', '2025-12-05 09:33:33', NULL),
(3, 'extended', '$2y$12$igubcwWgJNFXazBWTKnqV.cGCGIRzIrC6mWlYLQa9BdVtYOHBezH.', 'ER', 'Extended', 'Reader', 'extended@example.com', 2, 'dyKVYSDdTM', '2025-12-05 09:33:33', '2025-12-05 09:33:33', NULL),
(4, 'tm', '$2y$12$nULynbLF2lIHuXF0YPoltuuC6p76zJtaxfBhZd7aJeesn/WnXLYkq', 'TM', 'Thierry', 'Monedière', 'tm@example.com', 3, 'OVXNoggXPu', '2025-12-05 09:33:33', '2025-12-05 09:33:33', NULL),
(5, 'ld', '$2y$12$CrDN9ChMPXKcM7YSc7RZm.7ELq7LgvWBHAJOENRkrtgLA7tNcibdy', 'LD', 'Laurent', 'Dubreuil', 'ld@example.com', 3, 'VGLthbawNS', '2025-12-05 09:33:34', '2025-12-05 09:33:34', NULL),
(6, 'nm', '$2y$12$zH2nb.tA81UI/eFFYypu1uB5Q1HzFP/KTnWTrnOFETsYwQZNKWzqC', 'NM', 'Nicolas', 'Merillou', 'nm@example.com', 3, '3rXkdOyOLV', '2025-12-05 09:33:34', '2025-12-05 09:33:34', NULL),
(7, 'sm', '$2y$12$G3rbdJCF9Rnmz/PczytU2eU1yCQxgWX7z1wQpMO0MiMg6ASyloXNS', 'SM', 'Stéphane', 'Merillou', 'sm@example.com', 3, 'EF6iQwfupz', '2025-12-05 09:33:34', '2025-12-05 09:33:34', NULL),
(8, 'co', '$2y$12$zBCmdeU3qVJ8UU6zNXG6ue1BMTJptmI6RLghD0HPHEKftSU9Cs682', 'CO', 'Cristina', 'Onete', 'co@example.com', 3, 'kc5YzCkkcS', '2025-12-05 09:33:35', '2025-12-05 09:33:35', NULL),
(9, 'ap', '$2y$12$ifsCV91xLe70Bxtv.yTKpubvTtU2V.3B3C4iqJ75p7lbqn4XtcErO', 'AP', 'Anais', 'Poursat', 'ap@example.com', 3, 'Uq7uNxlVKS', '2025-12-05 09:33:35', '2025-12-05 09:33:35', NULL),
(10, 'ib', '$2y$12$pow6/i6n9xyBD9sYITXJGeLkyDTwV2yNtsp2ripborlI/8g3J52W2', 'IB', 'Isabelle', 'Blasquez', 'ib@example.com', 3, 'jFFfq3HnoQ', '2025-12-05 09:33:35', '2025-12-05 09:33:35', NULL),
(11, 'tb', '$2y$12$Ypb6opv0qxsfsmOzNcW9busWjKC8.ltvTBcR4GMsOEmsi2oZkTRsu', 'TB', 'Thierry', 'Berthier', 'tb@example.com', 3, '2wujpcCvwX', '2025-12-05 09:33:36', '2025-12-05 09:33:36', NULL),
(12, 'vb', '$2y$12$BWiCc9R60gwGSt80MXNAUOoxFsM2sqPMO8uUhFi4J1JpsqHHYlm5C', 'VB', 'Véronique', 'Bauland', 'vb@example.com', 3, 'GFLMVw9BpY', '2025-12-05 09:33:36', '2025-12-05 09:33:36', NULL),
(13, 'dm', '$2y$12$MwNnjHbQ6aWybytd7eu39.hRv6FhDTnataHsOwtk.bAzE3XpNQX.S', 'DM', 'David', 'Mingo', 'dm@example.com', 3, '0DAc2iiKGw', '2025-12-05 09:33:36', '2025-12-05 09:33:36', NULL),
(14, 'cb', '$2y$12$ZJz9CExFlsB1KM5mZEJl8eitBGy8MNRYzG6vp7Bz9bbCd0bga6AvC', 'CB', 'Claire', 'Bombeaux', 'cb@example.com', 3, 'jSrMR2S4ZI', '2025-12-05 09:33:37', '2025-12-05 09:33:37', NULL),
(15, 'at', '$2y$12$W/tw1WxZHkVLFF5SnPLIAOU3oDPd4Lvjq.SWTMYuYLQ0X2S2HmEaC', 'AT', 'Albert', 'Théron', 'at@example.com', 3, 'g24UAX0b0N', '2025-12-05 09:33:37', '2025-12-05 09:33:37', NULL),
(16, 'ab', '$2y$12$rR0DyBRTLfl9xKZA1qua6e12tJ4GJzH8VaF6.bOvXA0Fn1oWPtRyK', 'AB', 'Anne', 'Berjon', 'ab@example.com', 3, '6hLzyVfiXI', '2025-12-05 09:33:37', '2025-12-05 09:33:37', NULL),
(17, 'mp', '$2y$12$L9cT81yh9xzQP4dHEoKmseXkGTi0AmYow/PjLQlr7Ae1DYNMxsAHq', 'MP', 'M.', 'Pichon', 'mp@example.com', 3, 'vUH9ijDRM3', '2025-12-05 09:33:38', '2025-12-05 09:33:38', NULL),
(18, 'pk', '$2y$12$6KUF5f0EljoL.nmz3QmeyO6/yu.n9PFp192fb6ADHd58UbAc.g4/K', 'PK', 'P', 'K', 'pk@example.com', 3, 'DKPazgCewz', '2025-12-05 09:33:38', '2025-12-05 09:33:38', NULL),
(19, 'jl', '$2y$12$A1i87zdr7GsGzmnS6yeutOAHNWU25h/ReRWFdCGvGqmNXyWo3Wpie', 'JL', 'J.', 'Lairesse', 'jl@example.com', 3, 'V3PIWQG91Z', '2025-12-05 09:33:38', '2025-12-05 09:33:38', NULL),
(20, 'gs', '$2y$12$P/VUfIwxCR.dqGY42cVHMOavb0sRF7SD0eU429p8hR6F2ZCToAU1K', 'GS', 'G.', 'Simonne', 'gs@example.com', 3, 'qE7tntow1i', '2025-12-05 09:33:39', '2025-12-05 09:33:39', NULL),
(21, 'fle', '$2y$12$yC8B/kaFmCf9fMhHbxiI2etI96hpwqNs.p5o0Mj4HDVw3RrAsO0lm', 'FLE', 'F. L', 'E', 'fle@example.com', 3, '5O0hcRngiM', '2025-12-05 09:33:39', '2025-12-05 09:33:39', NULL),
(22, 'jde', '$2y$12$GCNyvLPrK3eKGHTcHM4znuFdyDL8GAV4V.bMj4S0z9mS2Ig1vk.b2', 'JDE', 'J. D', 'E', 'jde@example.com', 3, 'QMm7sAKIJ6', '2025-12-05 09:33:39', '2025-12-05 09:33:39', NULL),
(23, 'jp', '$2y$12$xrY4Vz8mb2WETdVkMqsNzOVuWQgzNFC7Wl86E6sqs7OjHGnGbvZ12', 'JP', 'J', 'P', 'jp@example.com', 3, '5DlFROqQH6', '2025-12-05 09:33:40', '2025-12-05 09:33:40', NULL),
(24, 'al', '$2y$12$JvH9crF/bAsqlm3SWHQQLOZhYTl0yHmjUJN3165YBWVUJ5KU7vkA6', 'AL', 'A', 'L', 'al@example.com', 3, 'jhlLjx7avc', '2025-12-05 09:33:40', '2025-12-05 09:33:40', NULL),
(25, 'gc', '$2y$12$TPgLDDo7c8jOzRTF96NmdOqdyQxn5pJjdmCKsb4ODtdWywPfsQQ/u', 'GC', 'Anais', 'Poursat', 'gc@example.com', 3, 'BWPArUiMKW', '2025-12-05 09:33:40', '2025-12-05 09:33:40', NULL),
(26, 'kd', '$2y$12$WKcPFjai4cB65qtDGe4viuKi3fNop3nvh/gqgicCzen45XCulHS4u', 'KD', 'Anais', 'Poursat', 'kd@example.com', 3, 'QtGUb1XZdb', '2025-12-05 09:33:41', '2025-12-05 09:33:41', NULL),
(27, 'dp', '$2y$12$kHisU4IlRng/5TS6kNcp6O2oT9WfH.nEnV2QIh7Mz7t/g8t8hLf7S', 'DP', 'Anais', 'Poursat', 'dp@example.com', 3, 'xED06qwKC1', '2025-12-05 09:33:41', '2025-12-05 09:33:41', NULL),
(28, 'dd', '$2y$12$.8s6VQgctaOLZ4FcZUrox.AxeM3fJ3rtGtHrEwV0U/inbnaTXGlPu', 'DD', 'Anais', 'Poursat', 'dd@example.com', 3, '7XlivQYSs1', '2025-12-05 09:33:41', '2025-12-05 09:33:41', NULL),
(29, 'ce', '$2y$12$TNBAqbTXDmyofgUjrAY24OgOQA7xIgBHUPpKEnXIb5QhZbAaSaLRG', 'CE', 'Anais', 'Poursat', 'ce@example.com', 3, 's4Ya37Y37q', '2025-12-05 09:33:42', '2025-12-05 09:33:42', NULL),
(30, 'cp', '$2y$12$C/w9l4oOU4SKibRfFqcFLeVYk/GAcGn16FBLp6baMX6cFcj/v1LHm', 'CP', 'Anais', 'Poursat', 'cp@example.com', 3, '2BPSrrbykh', '2025-12-05 09:33:42', '2025-12-05 09:33:42', NULL),
(31, 'gh', '$2y$12$dlIsondPOs45982Nzy3tEui/k3.5I8OhvQ8e11EHUibp4Llss16Qi', 'GH', 'Anais', 'Poursat', 'gh@example.com', 3, 'VwHkX1OPdv', '2025-12-05 09:33:42', '2025-12-05 09:33:42', NULL),
(32, 'jf', '$2y$12$Bb9iSl.ftjO3CFmHVNxCLe9qaRPl8vt5goobmjlJZy3esBpDg5woe', 'JF', 'Anais', 'Poursat', 'jf@example.com', 3, 'i3jsjzRrvq', '2025-12-05 09:33:43', '2025-12-05 09:33:43', NULL),
(33, 'jpn', '$2y$12$NrORZo5uDx00qbEbkiAbSeZrqVjpwB9ZUQ0eRqFnFGKSCde.oyCRO', 'JPN', 'Anais', 'Poursat', 'jpn@example.com', 3, 'JMD0UqKLeH', '2025-12-05 09:33:43', '2025-12-05 09:33:43', NULL);

-- --------------------------------------------------------

--
-- Structure de la table `weeks`
--

CREATE TABLE `weeks` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `week_number` int(11) NOT NULL,
  `year_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `weeks`
--

INSERT INTO `weeks` (`id`, `name`, `week_number`, `year_id`, `created_at`, `updated_at`) VALUES
(1, 'S1', 1, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(2, 'S2', 2, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(3, 'S3', 3, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(4, 'S4', 4, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(5, 'S5', 5, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(6, 'S6', 6, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(7, 'S7', 7, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(8, 'S8', 8, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(9, 'S9', 9, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(10, 'S10', 10, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(11, 'S11', 11, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(12, 'S12', 12, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(13, 'S13', 13, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(14, 'S14', 14, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(15, 'S15', 15, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43'),
(16, 'S16', 16, 1, '2025-12-05 09:33:43', '2025-12-05 09:33:43');

-- --------------------------------------------------------

--
-- Structure de la table `years`
--

CREATE TABLE `years` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `periodicity` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `years`
--

INSERT INTO `years` (`id`, `name`, `periodicity`, `created_at`, `updated_at`) VALUES
(1, '2024-2025', 'Semestrial', '2025-12-05 09:33:32', '2025-12-05 09:33:32'),
(2, '2024-2025', 'Trimestrial', '2025-12-05 09:33:32', '2025-12-05 09:33:32');

--
-- Index pour les tables déchargées
--

--
-- Index pour la table `groups`
--
ALTER TABLE `groups`
  ADD PRIMARY KEY (`id`),
  ADD KEY `groups_promotion_id_foreign` (`promotion_id`);

--
-- Index pour la table `labels`
--
ALTER TABLE `labels`
  ADD PRIMARY KEY (`id`);

--
-- Index pour la table `promotions`
--
ALTER TABLE `promotions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `promotions_year_id_foreign` (`year_id`);

--
-- Index pour la table `promotion_semester`
--
ALTER TABLE `promotion_semester`
  ADD PRIMARY KEY (`promotion_id`,`semester_id`),
  ADD KEY `promotion_semester_semester_id_foreign` (`semester_id`);

--
-- Index pour la table `roles`
--
ALTER TABLE `roles`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `roles_level_unique` (`level`),
  ADD UNIQUE KEY `roles_name_unique` (`name`);

--
-- Index pour la table `rooms`
--
ALTER TABLE `rooms`
  ADD PRIMARY KEY (`id`),
  ADD KEY `rooms_year_id_foreign` (`year_id`);

--
-- Index pour la table `rooms_available`
--
ALTER TABLE `rooms_available`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `rooms_available_unique_slot` (`room_id`,`week_id`,`day_id_enum`,`available_from`,`available_to`),
  ADD KEY `rooms_available_week_id_foreign` (`week_id`);

--
-- Index pour la table `semesters`
--
ALTER TABLE `semesters`
  ADD PRIMARY KEY (`id`),
  ADD KEY `semesters_year_id_foreign` (`year_id`);

--
-- Index pour la table `sessions`
--
ALTER TABLE `sessions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `sessions_user_id_index` (`user_id`),
  ADD KEY `sessions_last_activity_index` (`last_activity`);

--
-- Index pour la table `slots`
--
ALTER TABLE `slots`
  ADD PRIMARY KEY (`id`),
  ADD KEY `slots_teaching_id_foreign` (`teaching_id`),
  ADD KEY `slots_substitute_teacher_id_foreign` (`substitute_teacher_id`),
  ADD KEY `slots_promotion_id_foreign` (`promotion_id`),
  ADD KEY `slots_group_id_foreign` (`group_id`),
  ADD KEY `slots_subgroup_id_foreign` (`subgroup_id`),
  ADD KEY `slots_week_id_foreign` (`week_id`);

--
-- Index pour la table `slots_teachers`
--
ALTER TABLE `slots_teachers`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `slots_teachers_slot_id_teacher_id_unique` (`slot_id`,`teacher_id`),
  ADD KEY `slots_teachers_teacher_id_foreign` (`teacher_id`);

--
-- Index pour la table `slot_types`
--
ALTER TABLE `slot_types`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `slot_types_name_unique` (`name`),
  ADD UNIQUE KEY `slot_types_acronym_unique` (`acronym`),
  ADD UNIQUE KEY `slot_types_order_unique` (`order`);

--
-- Index pour la table `subgroups`
--
ALTER TABLE `subgroups`
  ADD PRIMARY KEY (`id`),
  ADD KEY `subgroups_group_id_foreign` (`group_id`);

--
-- Index pour la table `teachers`
--
ALTER TABLE `teachers`
  ADD PRIMARY KEY (`id`),
  ADD KEY `teachers_user_id_foreign` (`user_id`),
  ADD KEY `teachers_year_id_foreign` (`year_id`);

--
-- Index pour la table `teachers_available`
--
ALTER TABLE `teachers_available`
  ADD PRIMARY KEY (`id`),
  ADD KEY `teachers_available_teacher_id_foreign` (`teacher_id`),
  ADD KEY `teachers_available_week_id_foreign` (`week_id`);

--
-- Index pour la table `teachers_teachings`
--
ALTER TABLE `teachers_teachings`
  ADD PRIMARY KEY (`teacher_id`,`teaching_id`),
  ADD KEY `teachers_teachings_teaching_id_foreign` (`teaching_id`);

--
-- Index pour la table `teachings`
--
ALTER TABLE `teachings`
  ADD PRIMARY KEY (`id`),
  ADD KEY `teachings_semester_id_foreign` (`semester_id`),
  ADD KEY `teachings_trimester_id_foreign` (`trimester_id`),
  ADD KEY `teachings_year_id_foreign` (`year_id`);

--
-- Index pour la table `teaching_room_types`
--
ALTER TABLE `teaching_room_types`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `teaching_room_types_teaching_id_room_id_type_id_unique` (`teaching_id`,`room_id`,`type_id`),
  ADD KEY `teaching_room_types_room_id_foreign` (`room_id`),
  ADD KEY `teaching_room_types_type_id_foreign` (`type_id`);

--
-- Index pour la table `timetables`
--
ALTER TABLE `timetables`
  ADD PRIMARY KEY (`id`),
  ADD KEY `timetables_week_id_foreign` (`week_id`),
  ADD KEY `timetables_promotion_id_foreign` (`promotion_id`),
  ADD KEY `timetables_slot_id_foreign` (`slot_id`);

--
-- Index pour la table `timetable_room`
--
ALTER TABLE `timetable_room`
  ADD PRIMARY KEY (`id`),
  ADD KEY `timetable_room_timetable_id_foreign` (`timetable_id`),
  ADD KEY `timetable_room_room_id_foreign` (`room_id`);

--
-- Index pour la table `timetable_teacher`
--
ALTER TABLE `timetable_teacher`
  ADD PRIMARY KEY (`id`),
  ADD KEY `timetable_teacher_timetable_id_foreign` (`timetable_id`),
  ADD KEY `timetable_teacher_teacher_id_foreign` (`teacher_id`);

--
-- Index pour la table `trimesters`
--
ALTER TABLE `trimesters`
  ADD PRIMARY KEY (`id`),
  ADD KEY `trimesters_year_id_foreign` (`year_id`);

--
-- Index pour la table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `users_username_unique` (`username`),
  ADD UNIQUE KEY `users_email_unique` (`email`),
  ADD UNIQUE KEY `users_acronym_unique` (`acronym`),
  ADD KEY `users_role_id_foreign` (`role_id`);

--
-- Index pour la table `weeks`
--
ALTER TABLE `weeks`
  ADD PRIMARY KEY (`id`),
  ADD KEY `weeks_year_id_foreign` (`year_id`);

--
-- Index pour la table `years`
--
ALTER TABLE `years`
  ADD PRIMARY KEY (`id`);

--
-- AUTO_INCREMENT pour les tables déchargées
--

--
-- AUTO_INCREMENT pour la table `groups`
--
ALTER TABLE `groups`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT pour la table `labels`
--
ALTER TABLE `labels`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=24;

--
-- AUTO_INCREMENT pour la table `promotions`
--
ALTER TABLE `promotions`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT pour la table `roles`
--
ALTER TABLE `roles`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT pour la table `rooms`
--
ALTER TABLE `rooms`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=19;

--
-- AUTO_INCREMENT pour la table `rooms_available`
--
ALTER TABLE `rooms_available`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT pour la table `semesters`
--
ALTER TABLE `semesters`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT pour la table `slots`
--
ALTER TABLE `slots`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=117;

--
-- AUTO_INCREMENT pour la table `slots_teachers`
--
ALTER TABLE `slots_teachers`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=109;

--
-- AUTO_INCREMENT pour la table `slot_types`
--
ALTER TABLE `slot_types`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT pour la table `subgroups`
--
ALTER TABLE `subgroups`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

--
-- AUTO_INCREMENT pour la table `teachers`
--
ALTER TABLE `teachers`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=31;

--
-- AUTO_INCREMENT pour la table `teachers_available`
--
ALTER TABLE `teachers_available`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `teachings`
--
ALTER TABLE `teachings`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=122;

--
-- AUTO_INCREMENT pour la table `teaching_room_types`
--
ALTER TABLE `teaching_room_types`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2300;

--
-- AUTO_INCREMENT pour la table `timetables`
--
ALTER TABLE `timetables`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=775;

--
-- AUTO_INCREMENT pour la table `timetable_room`
--
ALTER TABLE `timetable_room`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=349;

--
-- AUTO_INCREMENT pour la table `timetable_teacher`
--
ALTER TABLE `timetable_teacher`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=325;

--
-- AUTO_INCREMENT pour la table `trimesters`
--
ALTER TABLE `trimesters`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT pour la table `users`
--
ALTER TABLE `users`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=34;

--
-- AUTO_INCREMENT pour la table `weeks`
--
ALTER TABLE `weeks`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17;

--
-- AUTO_INCREMENT pour la table `years`
--
ALTER TABLE `years`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- Contraintes pour les tables déchargées
--

--
-- Contraintes pour la table `groups`
--
ALTER TABLE `groups`
  ADD CONSTRAINT `groups_promotion_id_foreign` FOREIGN KEY (`promotion_id`) REFERENCES `promotions` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `promotions`
--
ALTER TABLE `promotions`
  ADD CONSTRAINT `promotions_year_id_foreign` FOREIGN KEY (`year_id`) REFERENCES `years` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `promotion_semester`
--
ALTER TABLE `promotion_semester`
  ADD CONSTRAINT `promotion_semester_promotion_id_foreign` FOREIGN KEY (`promotion_id`) REFERENCES `promotions` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `promotion_semester_semester_id_foreign` FOREIGN KEY (`semester_id`) REFERENCES `semesters` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `rooms`
--
ALTER TABLE `rooms`
  ADD CONSTRAINT `rooms_year_id_foreign` FOREIGN KEY (`year_id`) REFERENCES `years` (`id`);

--
-- Contraintes pour la table `rooms_available`
--
ALTER TABLE `rooms_available`
  ADD CONSTRAINT `rooms_available_room_id_foreign` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `rooms_available_week_id_foreign` FOREIGN KEY (`week_id`) REFERENCES `weeks` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `semesters`
--
ALTER TABLE `semesters`
  ADD CONSTRAINT `semesters_year_id_foreign` FOREIGN KEY (`year_id`) REFERENCES `years` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `slots`
--
ALTER TABLE `slots`
  ADD CONSTRAINT `slots_group_id_foreign` FOREIGN KEY (`group_id`) REFERENCES `groups` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `slots_promotion_id_foreign` FOREIGN KEY (`promotion_id`) REFERENCES `promotions` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `slots_subgroup_id_foreign` FOREIGN KEY (`subgroup_id`) REFERENCES `subgroups` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `slots_substitute_teacher_id_foreign` FOREIGN KEY (`substitute_teacher_id`) REFERENCES `teachers` (`id`),
  ADD CONSTRAINT `slots_teaching_id_foreign` FOREIGN KEY (`teaching_id`) REFERENCES `teachings` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `slots_week_id_foreign` FOREIGN KEY (`week_id`) REFERENCES `weeks` (`id`);

--
-- Contraintes pour la table `slots_teachers`
--
ALTER TABLE `slots_teachers`
  ADD CONSTRAINT `slots_teachers_slot_id_foreign` FOREIGN KEY (`slot_id`) REFERENCES `slots` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `slots_teachers_teacher_id_foreign` FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `subgroups`
--
ALTER TABLE `subgroups`
  ADD CONSTRAINT `subgroups_group_id_foreign` FOREIGN KEY (`group_id`) REFERENCES `groups` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `teachers`
--
ALTER TABLE `teachers`
  ADD CONSTRAINT `teachers_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `teachers_year_id_foreign` FOREIGN KEY (`year_id`) REFERENCES `years` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `teachers_available`
--
ALTER TABLE `teachers_available`
  ADD CONSTRAINT `teachers_available_teacher_id_foreign` FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `teachers_available_week_id_foreign` FOREIGN KEY (`week_id`) REFERENCES `weeks` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `teachers_teachings`
--
ALTER TABLE `teachers_teachings`
  ADD CONSTRAINT `teachers_teachings_teacher_id_foreign` FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `teachers_teachings_teaching_id_foreign` FOREIGN KEY (`teaching_id`) REFERENCES `teachings` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `teachings`
--
ALTER TABLE `teachings`
  ADD CONSTRAINT `teachings_semester_id_foreign` FOREIGN KEY (`semester_id`) REFERENCES `semesters` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `teachings_trimester_id_foreign` FOREIGN KEY (`trimester_id`) REFERENCES `trimesters` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `teachings_year_id_foreign` FOREIGN KEY (`year_id`) REFERENCES `years` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `teaching_room_types`
--
ALTER TABLE `teaching_room_types`
  ADD CONSTRAINT `teaching_room_types_room_id_foreign` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `teaching_room_types_teaching_id_foreign` FOREIGN KEY (`teaching_id`) REFERENCES `teachings` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `teaching_room_types_type_id_foreign` FOREIGN KEY (`type_id`) REFERENCES `slot_types` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `timetables`
--
ALTER TABLE `timetables`
  ADD CONSTRAINT `timetables_promotion_id_foreign` FOREIGN KEY (`promotion_id`) REFERENCES `promotions` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `timetables_slot_id_foreign` FOREIGN KEY (`slot_id`) REFERENCES `slots` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `timetables_week_id_foreign` FOREIGN KEY (`week_id`) REFERENCES `weeks` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `timetable_room`
--
ALTER TABLE `timetable_room`
  ADD CONSTRAINT `timetable_room_room_id_foreign` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `timetable_room_timetable_id_foreign` FOREIGN KEY (`timetable_id`) REFERENCES `timetables` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `timetable_teacher`
--
ALTER TABLE `timetable_teacher`
  ADD CONSTRAINT `timetable_teacher_teacher_id_foreign` FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `timetable_teacher_timetable_id_foreign` FOREIGN KEY (`timetable_id`) REFERENCES `timetables` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `trimesters`
--
ALTER TABLE `trimesters`
  ADD CONSTRAINT `trimesters_year_id_foreign` FOREIGN KEY (`year_id`) REFERENCES `years` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `users`
--
ALTER TABLE `users`
  ADD CONSTRAINT `users_role_id_foreign` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`);

--
-- Contraintes pour la table `weeks`
--
ALTER TABLE `weeks`
  ADD CONSTRAINT `weeks_year_id_foreign` FOREIGN KEY (`year_id`) REFERENCES `years` (`id`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
