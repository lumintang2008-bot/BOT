<?php
define('DB_HOST', 'localhost');
define('DB_NAME', 'crowdfunding_sosial');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_CHARSET', 'utf8mb4');

function getPDO(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf(
            'mysql:host=%s;dbname=%s;charset=%s',
            DB_HOST, DB_NAME, DB_CHARSET
        );
        $options = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ];
        try {
            $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
        } catch (PDOException $e) {
            // Tampilkan pesan umum agar tidak membocorkan detail server
            die('<div style="font-family:sans-serif;padding:2rem;color:#c0392b;">
                    <strong>Koneksi database gagal.</strong> Silakan coba beberapa saat lagi.
                 </div>');
        }
    }
    return $pdo;
}
