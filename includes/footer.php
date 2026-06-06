
</main><!-- /site-main -->

<footer class="site-footer">
    <div class="container footer__inner">

        <!-- Kolom Brand -->
        <div class="footer__col footer__col--brand">
            <a href="index.php" class="footer__logo">
                <span class="logo__icon" aria-hidden="true">&#10084;</span>
                <span class="logo__text">GalangBersama</span>
            </a>
            <p class="footer__tagline">
                Platform penggalangan dana sosial yang transparan dan terpercaya
                untuk membantu sesama di seluruh Indonesia.
            </p>
        </div>

        <!-- Kolom Navigasi Cepat -->
        <div class="footer__col">
            <h3 class="footer__heading">Navigasi</h3>
            <ul class="footer__nav">
                <li><a href="index.php" class="footer__link">Beranda</a></li>
                <li><a href="index.php?kategori=Bencana+Alam" class="footer__link">Bencana Alam</a></li>
                <li><a href="index.php?kategori=Pendidikan" class="footer__link">Pendidikan</a></li>
                <li><a href="index.php?kategori=Kesehatan" class="footer__link">Kesehatan</a></li>
                <li><a href="index.php?kategori=Lingkungan" class="footer__link">Lingkungan</a></li>
            </ul>
        </div>

        <!-- Kolom Informasi -->
        <div class="footer__col">
            <h3 class="footer__heading">Informasi</h3>
            <ul class="footer__nav">
                <li><a href="login.php" class="footer__link">Login Pengelola</a></li>
                <li><a href="login.php" class="footer__link">Login Donatur</a></li>
            </ul>
        </div>

        <!-- Kolom Kontak -->
        <div class="footer__col">
            <h3 class="footer__heading">Kontak</h3>
            <address class="footer__address">
                <p>&#9993; info@galangbersama.id</p>
                <p>&#128222; (021) 1234-5678</p>
                <p>&#127968; Jl. Merdeka No. 1<br>Jakarta Pusat, 10110</p>
            </address>
        </div>

    </div><!-- /footer__inner -->

    <div class="footer__bottom">
        <div class="container">
            <p>
                &copy; <?= date('Y') ?> <strong>GalangBersama</strong>.
                Dibuat untuk keperluan Praktikum Pemrograman Web.
            </p>
        </div>
    </div>
</footer>

</body>
</html>
