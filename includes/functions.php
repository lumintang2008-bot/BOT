<?php
/**
 * Format angka ke format Rupiah.
 * Contoh: 1500000 → "Rp 1.500.000"
 */
function formatRupiah(float $angka): string {
    return 'Rp ' . number_format($angka, 0, ',', '.');
}

/**
 * Hitung persentase dana terkumpul terhadap target, maksimal 100%.
 */
function hitungPersen(float $terkumpul, float $target): int {
    if ($target <= 0) return 0;
    return (int) min(100, round(($terkumpul / $target) * 100));
}

/**
 * Cek apakah user sudah login (session aktif).
 */
function isLoggedIn(): bool {
    return isset($_SESSION['user']) && !empty($_SESSION['user']['id']);
}

/**
 * Cek apakah user yang login adalah pengelola.
 */
function isPengelola(): bool {
    return isLoggedIn() && $_SESSION['user']['role'] === 'pengelola';
}

/**
 * Cek apakah user yang login adalah donatur.
 */
function isDonatur(): bool {
    return isLoggedIn() && $_SESSION['user']['role'] === 'donatur';
}

/**
 * Redirect ke URL tertentu dan hentikan eksekusi.
 */
function redirect(string $url): void {
    header('Location: ' . $url);
    exit;
}

/**
 * Bersihkan input string dari XSS.
 */
function bersihkan(string $input): string {
    return htmlspecialchars(strip_tags(trim($input)), ENT_QUOTES, 'UTF-8');
}

/**
 * Simpan pesan flash ke session, lalu baca & hapus saat ditampilkan.
 */
function setFlash(string $tipe, string $pesan): void {
    $_SESSION['flash'] = ['tipe' => $tipe, 'pesan' => $pesan];
}

function getFlash(): ?array {
    if (!isset($_SESSION['flash'])) return null;
    $flash = $_SESSION['flash'];
    unset($_SESSION['flash']);
    return $flash;
}

/**
 * Tampilkan HTML notifikasi flash (dipanggil di awal body setiap halaman).
 */
function tampilkanFlash(): void {
    $flash = getFlash();
    if (!$flash) return;
    $kelas = match($flash['tipe']) {
        'sukses'  => 'flash flash--sukses',
        'error'   => 'flash flash--error',
        'warning' => 'flash flash--warning',
        default   => 'flash flash--info',
    };
    echo '<div class="' . $kelas . '" role="alert">';
    echo '<span class="flash__icon">';
    echo match($flash['tipe']) {
        'sukses'  => '&#10003;',
        'error'   => '&#10007;',
        'warning' => '&#9888;',
        default   => '&#8505;',
    };
    echo '</span>';
    echo bersihkan($flash['pesan']);
    echo '</div>';
}

/**
 * Potong teks panjang dengan elipsis.
 */
function potongTeks(string $teks, int $maks = 120): string {
    if (mb_strlen($teks) <= $maks) return $teks;
    return mb_substr($teks, 0, $maks) . '…';
}

/**
 * Format tanggal ke format Indonesia.
 * Contoh: "2026-08-31" → "31 Agustus 2026"
 */
function formatTanggal(string $tanggal): string {
    $bulan = [
        1=>'Januari',2=>'Februari',3=>'Maret',4=>'April',
        5=>'Mei',6=>'Juni',7=>'Juli',8=>'Agustus',
        9=>'September',10=>'Oktober',11=>'November',12=>'Desember'
    ];
    $ts = strtotime($tanggal);
    return date('d', $ts) . ' ' . $bulan[(int)date('n', $ts)] . ' ' . date('Y', $ts);
}

/**
 * Hitung sisa hari dari sekarang ke deadline.
 * Mengembalikan integer (negatif jika sudah lewat).
 */
function sisaHari(string $deadline): int {
    $now      = new DateTimeImmutable('today');
    $end      = new DateTimeImmutable($deadline);
    $interval = $now->diff($end);
    return $interval->invert ? -$interval->days : $interval->days;
}
