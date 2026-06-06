<?php
// Pastikan session sudah dimulai sebelum file ini di-include
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}
require_once __DIR__ . '/../includes/functions.php';

// Tentukan halaman aktif untuk class nav__link--active
$halamanAktif = basename($_SERVER['PHP_SELF']);
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="Platform crowdfunding sosial untuk membantu sesama di bidang bencana, pendidikan, kesehatan, dan lingkungan.">
    <title><?= isset($pageTitle) ? bersihkan($pageTitle) . ' — ' : '' ?>GalangBersama</title>

    <!-- CSS External (sesuai aturan: murni CSS, tidak ada framework) -->
    <link rel="stylesheet" href="<?= $basePath ?? '' ?>css/style.css">
</head>
<body>

<header class="site-header">
    <div class="container header__inner">

        <!-- Logo / Brand -->
        <a href="<?= $basePath ?? '' ?>index.php" class="header__logo">
            <span class="logo__icon" aria-hidden="true">&#10084;</span>
            <span class="logo__text">GalangBersama</span>
        </a>

        <!-- Navigasi Utama -->
        <nav class="header__nav" aria-label="Navigasi utama">
            <ul class="nav__list">
                <li class="nav__item">
                    <a href="<?= $basePath ?? '' ?>index.php"
                       class="nav__link <?= $halamanAktif === 'index.php' ? 'nav__link--active' : '' ?>">
                        Beranda
                    </a>
                </li>

                <?php if (isLoggedIn()): ?>
                    <!-- Menu saat sudah login -->
                    <?php if (isPengelola()): ?>
                        <li class="nav__item">
                            <a href="<?= $basePath ?? '' ?>dashboard.php"
                               class="nav__link <?= $halamanAktif === 'dashboard.php' ? 'nav__link--active' : '' ?>">
                                Dashboard
                            </a>
                        </li>
                    <?php elseif (isDonatur()): ?>
                        <li class="nav__item">
                            <a href="<?= $basePath ?? '' ?>riwayat.php"
                               class="nav__link <?= $halamanAktif === 'riwayat.php' ? 'nav__link--active' : '' ?>">
                                Riwayat Donasi
                            </a>
                        </li>
                    <?php endif; ?>

                    <!-- Info user + Logout -->
                    <li class="nav__item nav__item--user">
                        <div class="user-menu">
                            <span class="user-menu__avatar" aria-hidden="true">&#128100;</span>
                            <span class="user-menu__nama">
                                <?= bersihkan($_SESSION['user']['nama']) ?>
                            </span>
                            <span class="user-menu__badge user-menu__badge--<?= $_SESSION['user']['role'] ?>">
                                <?= $_SESSION['user']['role'] === 'pengelola' ? 'Pengelola' : 'Donatur' ?>
                            </span>
                        </div>
                    </li>
                    <li class="nav__item">
                        <a href="<?= $basePath ?? '' ?>logout.php" class="btn btn--outline btn--sm">
                            Logout
                        </a>
                    </li>

                <?php else: ?>
                    <!-- Menu saat belum login -->
                    <li class="nav__item">
                        <a href="<?= $basePath ?? '' ?>login.php"
                           class="btn btn--primary btn--sm <?= $halamanAktif === 'login.php' ? 'btn--active' : '' ?>">
                            Login
                        </a>
                    </li>
                <?php endif; ?>
            </ul>
        </nav>

    </div>
</header>

<!-- Flash message ditampilkan tepat setelah header -->
<div class="container">
    <?php tampilkanFlash(); ?>
</div>

<main class="site-main">
