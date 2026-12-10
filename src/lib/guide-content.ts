// Generated from the user guide content (Indonesian). Edit with care: the text, the role
// each section is for, and the screenshots in public/panduan all come from here.

export type GuideRole = "master" | "staf_farmasi" | "staf_unit" | "keuangan" | "manajer";

export type GuideImage = { src: string; w: number; h: number; phone: boolean; caption?: string };

export type GuideSection = {
  id: string;
  title: string;
  who: string;
  intro: string;
  /** Steps and notes may contain <b>bold</b> only. */
  steps: string[];
  notes: string[];
  table: [string, string][] | null;
  images: (GuideImage & { caption: string })[];
  /** Short bullets for the presentation. */
  slide: string[];
  layout: "desktop" | "phones" | "table";
  slideImages: GuideImage[];
  roles: GuideRole[];
};

export type GuideRoleInfo = { id: GuideRole; label: string; short: string; summary: string; menus: string[] };

export const GUIDE_ROLES: GuideRoleInfo[] = [
  {
    "id": "master",
    "label": "Master",
    "short": "Master",
    "summary": "Mengelola semuanya: mencatat di semua inventori, menyetujui penyesuaian, impor data, pengguna, dan Data Master.",
    "menus": [
      "Dashboard",
      "Data Stok",
      "Input Data",
      "Riwayat",
      "Stock Opname",
      "Penyesuaian",
      "Label QR",
      "Impor Stok",
      "Impor Item Unit",
      "Pengguna",
      "Data Master"
    ]
  },
  {
    "id": "staf_farmasi",
    "label": "Staf Farmasi",
    "short": "Staf Farmasi",
    "summary": "Mencatat mutasi, menghitung stok, dan mengajukan penyesuaian di inventori farmasi milik Anda.",
    "menus": [
      "Dashboard",
      "Data Stok",
      "Input Data",
      "Riwayat",
      "Stock Opname",
      "Penyesuaian",
      "Label QR"
    ]
  },
  {
    "id": "staf_unit",
    "label": "Staf Unit",
    "short": "Staf Unit",
    "summary": "Mencatat pemakaian, menghitung stok, dan mengajukan penyesuaian di inventori unit milik Anda.",
    "menus": [
      "Dashboard",
      "Data Stok",
      "Input Data",
      "Riwayat",
      "Stock Opname",
      "Penyesuaian",
      "Label QR"
    ]
  },
  {
    "id": "keuangan",
    "label": "Keuangan",
    "short": "Keuangan",
    "summary": "Melihat semua data dan memutuskan pengajuan penyesuaian stok.",
    "menus": [
      "Dashboard",
      "Data Stok",
      "Lihat Stok",
      "Riwayat",
      "Stock Opname",
      "Penyesuaian",
      "Label QR"
    ]
  },
  {
    "id": "manajer",
    "label": "Manajer",
    "short": "Manajer",
    "summary": "Memantau stok, riwayat, stock opname, dan penyesuaian di semua inventori. Tidak mencatat.",
    "menus": [
      "Dashboard",
      "Data Stok",
      "Lihat Stok",
      "Riwayat",
      "Stock Opname",
      "Penyesuaian",
      "Label QR"
    ]
  }
];

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    "id": "masuk",
    "title": "Masuk dan memasang aplikasi",
    "who": "Semua pengguna",
    "intro": "Stock RSBB dibuka dari browser di komputer, dan dipasang sebagai aplikasi di HP atau tablet.",
    "steps": [
      "Buka stock.rsbalikpapanbaru.co.id lalu masuk dengan email dan password yang diberikan admin. Tidak ada pendaftaran sendiri.",
      "Di HP atau tablet, aplikasi harus dipasang dulu. Ketuk <b>Pasang Stock RSBB</b>.",
      "Android (Chrome): ikuti kotak pemasangan yang muncul. Bila tidak muncul, buka menu browser lalu pilih <b>Instal aplikasi</b>.",
      "iPhone (harus Safari): ketuk <b>Pasang Stock RSBB</b> untuk membuka menu Bagikan, pilih <b>Tambahkan ke Layar Utama</b>, lalu <b>Tambah</b>.",
      "Tutup browser, lalu buka Stock RSBB dari ikon di layar utama. Aplikasi hanya bisa dipakai dari ikon itu.",
      "Bila Anda masuk dengan password sementara dari master, aplikasi meminta Anda membuat <b>password baru</b> (minimal 8 karakter) sebelum bisa dipakai. Setelah itu, pakai password baru Anda untuk masuk."
    ],
    "notes": [
      "Komputer tidak perlu memasang apa pun; cukup pakai browser.",
      "Di iPhone, Chrome tidak bisa memasang aplikasi. Bila halaman dibuka dari Chrome atau WhatsApp, salin tautannya dan buka di Safari."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/00-login.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Halaman masuk"
      },
      {
        "src": "/panduan/m4-pasang-android.webp",
        "w": 780,
        "h": 1688,
        "phone": true,
        "caption": "Layar pasang di Android"
      },
      {
        "src": "/panduan/m5-pasang-iphone.webp",
        "w": 780,
        "h": 1688,
        "phone": true,
        "caption": "Layar pasang di iPhone (Safari)"
      }
    ],
    "slide": [
      "Masuk dengan akun dari admin; ganti password sementara",
      "HP dan tablet: pasang aplikasi, buka dari ikonnya",
      "Android: ketuk Pasang, lalu Instal",
      "iPhone: Safari, Bagikan, Tambahkan ke Layar Utama"
    ],
    "layout": "phones",
    "slideImages": [
      {
        "src": "/panduan/m4-pasang-android.webp",
        "w": 780,
        "h": 1688,
        "phone": true
      },
      {
        "src": "/panduan/m5-pasang-iphone.webp",
        "w": 780,
        "h": 1688,
        "phone": true
      }
    ],
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit",
      "keuangan",
      "manajer"
    ]
  },
  {
    "id": "peran",
    "title": "Peran pengguna",
    "who": "Semua pengguna",
    "intro": "Menu dan tombol yang terlihat mengikuti peran akun. Peran diatur master di menu Pengguna.",
    "steps": [],
    "notes": [
      "Akun yang dibuat lewat Tambah pengguna langsung punya peran. Akun yang dibuat langsung di Supabase belum punya peran dan belum melihat data sampai master menyetujuinya."
    ],
    "table": [
      [
        "Master",
        "Semua fitur: mencatat di semua inventori, menyetujui penyesuaian, impor, mengatur pengguna dan Data Master."
      ],
      [
        "Staf",
        "Mencatat mutasi atau pemakaian, stock opname, dan mengajukan penyesuaian, hanya di inventori miliknya."
      ],
      [
        "Keuangan",
        "Melihat semua data dan menyetujui atau menolak pengajuan penyesuaian."
      ],
      [
        "Manajer",
        "Hanya melihat semua data (dashboard, stok, riwayat). Tidak bisa mencatat."
      ]
    ],
    "images": [],
    "slide": [
      "Master: semua fitur",
      "Staf: mencatat di inventorinya sendiri",
      "Keuangan: melihat semua dan menyetujui penyesuaian",
      "Manajer: hanya melihat"
    ],
    "layout": "table",
    "slideImages": [],
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit",
      "keuangan",
      "manajer"
    ]
  },
  {
    "id": "dashboard",
    "title": "Dashboard",
    "who": "Semua peran",
    "intro": "Ringkasan stok di semua inventori, dan tabel Pergerakan Stok untuk melihat apa yang berubah.",
    "steps": [
      "Empat kartu di atas: <b>Total Item</b>, <b>Stok Habis</b>, <b>Mutasi Hari Ini</b>, dan <b>Selisih Opname</b>. Klik kartu untuk melihat daftar di baliknya.",
      "Tabel <b>Pergerakan Stok</b> menampilkan, untuk tiap item, jumlah barang masuk (+) dan keluar (−) dari semua mutasi, stock opname, dan penyesuaian, bersama stok saat ini.",
      "Pilih rentang waktu: <b>3 hari</b>, <b>7 hari</b>, <b>14 hari</b>, atau <b>Bulan ini</b>.",
      "Cari nama item, atau pilih satu inventori. Centang <b>Tampilkan item tanpa mutasi</b> untuk melihat semuanya."
    ],
    "notes": [
      "Di bawah angka tiap item ada rinciannya: berapa dari mutasi, berapa dari opname, berapa dari penyesuaian.",
      "Kartu <b>Total Item</b> dan <b>Stok Habis</b> tidak menghitung barang yang dinonaktifkan."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/01-dashboard.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Dashboard dengan Pergerakan Stok"
      }
    ],
    "slide": [
      "Kartu ringkasan: total item, stok habis, mutasi dan selisih hari ini",
      "Pergerakan Stok: masuk (+) dan keluar (−) per item",
      "Filter 3, 7, 14 hari, atau bulan ini",
      "Gabungan mutasi, stock opname, dan penyesuaian"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/01-dashboard.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit",
      "keuangan",
      "manajer"
    ]
  },
  {
    "id": "stok",
    "title": "Data Stok",
    "who": "Semua peran",
    "intro": "Stok terkini setiap item, dijumlahkan di semua inventori atau dirinci per inventori.",
    "steps": [
      "Tab <b>Semua Stok</b>: satu baris per item, dengan kolom ID Barang, Total, Farmasi, dan Di Unit.",
      "Saring dengan <b>Status</b> (Tersedia atau Habis), <b>Barang</b> (aktif, nonaktif, atau semua), dan <b>Sebaran</b> (hanya yang ada di unit).",
      "Klik sebuah item untuk melihat stoknya di tiap inventori.",
      "Tab <b>Per Inventori</b>: pilih satu inventori untuk melihat semua itemnya, lengkap dengan lokasi."
    ],
    "notes": [
      "Master dapat memperbaiki nama barang: klik item di Semua Stok, lalu <b>Ubah nama barang</b>. ID Barang dikunci dan tidak dapat diubah, supaya impor dan data RS tetap cocok.",
      "Barang yang tidak dipakai lagi dapat dinonaktifkan: klik item di Semua Stok, lalu <b>Nonaktifkan barang</b>. Hanya barang yang stoknya sudah habis (0) yang bisa dinonaktifkan; selama masih ada stok, barang tetap aktif dan ikut Stock Opname. Barang nonaktif tidak tampil di Data Stok, dashboard, Stock Opname, tabel Mutasi/Pemakaian, dan Label QR, tetapi riwayatnya tetap ada. Tampilkan lagi lewat filter <b>Barang nonaktif</b>, lalu klik <b>Aktifkan kembali</b>. Barang baru otomatis aktif. Pencarian item di Stock Opname tetap menampilkan barang nonaktif (bertanda Nonaktif), jadi barang yang dipakai lagi bisa dihitung atau ditambahkan ke unit; setelah dihitung (atau ada stok masuk), barang otomatis aktif kembali."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/03-data-stok.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Data Stok, tab Semua Stok"
      }
    ],
    "slide": [
      "Semua Stok: total, farmasi, di unit; klik untuk rincian",
      "Filter status, barang aktif/nonaktif, sebaran",
      "Per Inventori: isi satu gudang atau unit",
      "Master: ubah nama, nonaktifkan barang stok 0"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/03-data-stok.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit",
      "keuangan",
      "manajer"
    ]
  },
  {
    "id": "lihat-stok",
    "title": "Melihat stok lewat scan",
    "who": "Keuangan dan manajer",
    "intro": "Akun Anda bisa melihat stok semua inventori tanpa mengubahnya. Cara cepat melihat stok satu item: scan labelnya.",
    "steps": [
      "Buka <b>Lihat Stok</b> dari menu (di HP, dari layar awal), lalu ketuk <b>Scan label QR</b>. Izinkan akses kamera saat diminta.",
      "Arahkan kamera ke label di rak. Layar item menampilkan nama, lokasi, dan stok sistemnya.",
      "Ketuk <b>Riwayat item ini</b> untuk melihat semua mutasi dan hitungan item itu."
    ],
    "notes": [
      "Untuk melihat banyak item sekaligus, pakai Data Stok."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/m2-scan.webp",
        "w": 780,
        "h": 1688,
        "phone": true,
        "caption": "Layar scan"
      }
    ],
    "slide": [
      "Buka Lihat Stok, lalu Scan label QR",
      "Terlihat stok sistem dan lokasinya",
      "Riwayat item ini menampilkan semua catatan"
    ],
    "layout": "phones",
    "slideImages": [
      {
        "src": "/panduan/m2-scan.webp",
        "w": 780,
        "h": 1688,
        "phone": true
      }
    ],
    "roles": [
      "keuangan",
      "manajer"
    ]
  },
  {
    "id": "input",
    "title": "Input Data: Mutasi dan Stock Opname",
    "who": "Master dan staf farmasi",
    "intro": "Pusat pencatatan. Di HP, item dipilih lewat scan label QR atau cari nama. Di komputer, ada juga entri lewat tabel.",
    "steps": [
      "Buka <b>Input Data</b>. Kartu <b>Mutasi</b> mencatat barang masuk dan keluar.",
      "<b>Stock Opname</b> untuk menghitung stok fisik dan melihat selisihnya dengan stok sistem.",
      "<b>Penyesuaian</b> untuk mengajukan koreksi stok yang disetujui keuangan; <b>Riwayat</b> untuk melihat semua catatan.",
      "Di komputer ada kartu tambahan <b>Mutasi dari Tabel</b> untuk mengisi banyak item sekaligus."
    ],
    "notes": [
      "Staf hanya bisa mencatat di inventori miliknya. Master memilih inventori dulu."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/04-input-data.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Input Data di komputer"
      },
      {
        "src": "/panduan/m1-input-data.webp",
        "w": 780,
        "h": 1688,
        "phone": true,
        "caption": "Input Data di HP"
      }
    ],
    "slide": [
      "Mutasi: barang masuk dan keluar",
      "Stock Opname: hitung stok fisik",
      "Penyesuaian dan Riwayat",
      "Di komputer: Mutasi dari Tabel"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/04-input-data.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master",
      "staf_farmasi"
    ]
  },
  {
    "id": "input-unit",
    "title": "Input Data: Pemakaian dan Stock Opname",
    "who": "Staf unit",
    "intro": "Pusat pencatatan. Di HP, item dipilih lewat scan label QR atau cari nama. Di komputer, ada juga entri lewat tabel.",
    "steps": [
      "Buka <b>Input Data</b>. Kartu <b>Pemakaian</b> mencatat barang yang dipakai di unit Anda.",
      "<b>Stock Opname</b> untuk menghitung stok fisik di unit. Hitungan Anda menjadi stok unit.",
      "<b>Penyesuaian</b> untuk mengajukan koreksi stok yang disetujui keuangan; <b>Riwayat</b> untuk melihat semua catatan.",
      "Di komputer ada kartu tambahan <b>Pemakaian dari Tabel</b> untuk mengisi banyak item sekaligus."
    ],
    "notes": [
      "Anda hanya bisa mencatat di inventori unit Anda sendiri."
    ],
    "table": null,
    "images": [],
    "slide": [
      "Pemakaian: catat barang yang dipakai di unit",
      "Stock Opname: hitung stok fisik, jadi stok unit",
      "Penyesuaian dan Riwayat",
      "Di komputer: Pemakaian dari Tabel"
    ],
    "layout": "desktop",
    "slideImages": [],
    "roles": [
      "staf_unit"
    ]
  },
  {
    "id": "scan",
    "title": "Mutasi lewat scan label QR (HP)",
    "who": "Master dan staf",
    "intro": "Cara tercepat di lapangan: pindai label QR di rak, lalu catat.",
    "steps": [
      "Buka <b>Input Data</b> lalu <b>Mutasi</b> (atau <b>Pemakaian</b> di unit), dan ketuk <b>Scan label QR</b>. Izinkan akses kamera saat diminta.",
      "Arahkan kamera ke label. Layar item terbuka dengan nama, lokasi, dan stok sistem. Tidak ada label? Pakai <b>cari nama item</b>.",
      "Pilih jenis mutasi: <b>Penerimaan Barang</b>, <b>Retur dari Unit</b>, <b>Pengiriman ke Unit</b>, <b>Retur ke Distributor</b>, atau <b>Pemusnahan</b>.",
      "Isi jumlah, atau pilih <b>Isi sisa stok</b> dan ketik sisa di rak; selisihnya dihitung otomatis. Isi tanggal, serta distributor, batch, dan expire date untuk penerimaan dan retur ke distributor, atau unit untuk pengiriman dan retur dari unit.",
      "Ketuk <b>Simpan Mutasi</b>, lalu <b>Scan item berikutnya</b>."
    ],
    "notes": [
      "Tidak ada sinyal? Catatan disimpan di HP dan terkirim otomatis saat online kembali.",
      "Jenis, tanggal, dan distributor terakhir dipakai lagi untuk item berikutnya, jadi menerima satu kiriman banyak item jadi cepat."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/m2-scan.webp",
        "w": 780,
        "h": 1688,
        "phone": true,
        "caption": "Layar scan"
      },
      {
        "src": "/panduan/m6-item-mutasi.webp",
        "w": 780,
        "h": 1688,
        "phone": true,
        "caption": "Layar item setelah scan"
      }
    ],
    "slide": [
      "Scan label QR di rak, atau cari nama item",
      "Pilih jenis mutasi",
      "Isi jumlah atau sisa stok",
      "Simpan, lalu scan item berikutnya",
      "Offline: tersimpan di HP dan terkirim nanti"
    ],
    "layout": "phones",
    "slideImages": [
      {
        "src": "/panduan/m2-scan.webp",
        "w": 780,
        "h": 1688,
        "phone": true
      },
      {
        "src": "/panduan/m6-item-mutasi.webp",
        "w": 780,
        "h": 1688,
        "phone": true
      }
    ],
    "roles": [
      "master",
      "staf_farmasi"
    ]
  },
  {
    "id": "pemakaian",
    "title": "Mencatat pemakaian di unit",
    "who": "Staf unit",
    "intro": "Unit rumah sakit hanya mencatat apa yang dipakai. Stok masuk dan kembali dicatat farmasi lewat Pengiriman ke Unit dan Retur dari Unit, dan otomatis tercermin di stok unit.",
    "steps": [
      "Buka <b>Input Data</b> lalu <b>Pemakaian</b>. Ketuk <b>Scan label QR</b> di HP, atau ketik nama item untuk mencarinya di daftar item unit Anda.",
      "Layar item menampilkan <b>Stok unit</b>. Isi <b>Jumlah dipakai</b>, atau pilih <b>Isi sisa stok</b> dan ketik sisa yang ada; selisihnya dihitung otomatis.",
      "Pemakaian pertama item yang belum punya catatan di unit juga meminta <b>Stok awal</b>: jumlah barang di unit sebelum pemakaian itu. Stok unit dimulai dari angka ini, jadi tidak perlu menunggu Stock Opname.",
      "Periksa <b>Tanggal Pemakaian</b>, lalu ketuk <b>Simpan Pemakaian</b>. Lanjut dengan <b>Scan item berikutnya</b>.",
      "Di komputer, kartu <b>Pemakaian dari Tabel</b> di Input Data mengisi banyak item sekaligus: ketik jumlah atau sisa stok di tiap baris, tekan <b>Enter</b> untuk menyimpan."
    ],
    "notes": [
      "Jumlah tidak boleh melebihi stok unit (atau stok awal). Bila stok fisik berbeda dengan sistem, lakukan Stock Opname.",
      "Stok awal hanya diminta sekali per item. Setelah item punya catatan (pemakaian, kiriman farmasi, atau hitungan opname), koreksi dilakukan lewat Stock Opname atau Penyesuaian.",
      "Item belum ada di daftar unit? Minta master mengisinya lewat Impor Item Unit."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/m2-scan.webp",
        "w": 780,
        "h": 1688,
        "phone": true,
        "caption": "Layar scan"
      }
    ],
    "slide": [
      "Scan label atau cari nama item",
      "Isi jumlah dipakai atau sisa stok",
      "Simpan Pemakaian, lanjut item berikutnya",
      "Komputer: Pemakaian dari Tabel"
    ],
    "layout": "phones",
    "slideImages": [
      {
        "src": "/panduan/m2-scan.webp",
        "w": 780,
        "h": 1688,
        "phone": true
      }
    ],
    "roles": [
      "staf_unit"
    ]
  },
  {
    "id": "mutasi-tabel",
    "title": "Mutasi dari Tabel (komputer)",
    "who": "Master dan staf",
    "intro": "Mengisi banyak item sekaligus: jenis, tanggal, dan distributor dipilih sekali, lalu tiap item cukup diisi angkanya.",
    "steps": [
      "Buka <b>Input Data</b> lalu <b>Mutasi dari Tabel</b>. Master memilih inventori di bagian atas.",
      "Pilih <b>Jenis mutasi</b> dan tanggalnya. Untuk penerimaan atau retur ke distributor pilih juga distributornya; untuk pengiriman atau retur dari unit pilih unitnya.",
      "Pilih cara mengisi: <b>Isi sisa stok</b> atau <b>Isi jumlah</b> (lihat bagian berikutnya).",
      "Isi hanya item yang berubah. Perubahan muncul langsung, misalnya <b>−3</b> dengan keterangan “stok jadi 27”.",
      "Tekan <b>Enter</b> atau <b>Simpan</b> untuk menyimpan satu baris. Kursor pindah ke item berikutnya.",
      "Gunakan kotak <b>Cari nama item</b> untuk menemukan item; tabel menampilkan 50 item per halaman."
    ],
    "notes": [
      "Di unit rumah sakit, halamannya bernama <b>Pemakaian dari Tabel</b> dan hanya mencatat pemakaian."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/05-mutasi-tabel.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Mutasi dari Tabel"
      },
      {
        "src": "/panduan/06-mutasi-sisa-stok.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Mengisi sisa stok: perubahan langsung terlihat"
      }
    ],
    "slide": [
      "Pilih jenis, tanggal, dan distributor sekali",
      "Ketik angka tiap item, perubahan langsung terlihat",
      "Enter menyimpan baris dan pindah ke item berikutnya",
      "Cari item dan geser halaman (50 per halaman)"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/06-mutasi-sisa-stok.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master",
      "staf_farmasi"
    ]
  },
  {
    "id": "sisa-vs-jumlah",
    "title": "Isi jumlah atau isi sisa stok?",
    "who": "Master dan staf",
    "intro": "Dua cara mengisi angka yang sama. Hasil yang disimpan identik.",
    "steps": [
      "Contoh: stok sistem 30, lalu 5 keluar. <b>Isi jumlah</b>: ketik <b>5</b>. <b>Isi sisa stok</b>: ketik <b>25</b>. Keduanya menyimpan “5 keluar”.",
      "Untuk barang keluar, sisa stok harus lebih kecil dari stok sistem. Untuk barang masuk, harus lebih besar. Bila tidak, aplikasi menjelaskan alasannya di baris itu."
    ],
    "notes": [
      "Bila hitungan fisik berbeda karena sebab lain, pakai Stock Opname, atau Penyesuaian untuk memperbaiki stok."
    ],
    "table": [
      [
        "Isi jumlah",
        "Ketik berapa yang bergerak. Cocok bila ada surat jalan atau permintaan dengan angka tertulis."
      ],
      [
        "Isi sisa stok",
        "Hitung yang tersisa di rak, lalu ketik angkanya. Aplikasi menghitung berapa yang bergerak. Tidak perlu mengurangi sendiri."
      ]
    ],
    "images": [],
    "slide": [
      "Isi jumlah: ketik berapa yang bergerak",
      "Isi sisa stok: ketik yang tersisa di rak",
      "Contoh: stok 30, keluar 5 = jumlah 5 atau sisa 25",
      "Hasil yang disimpan sama persis"
    ],
    "layout": "table",
    "slideImages": [],
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit"
    ]
  },
  {
    "id": "penerimaan",
    "title": "Penerimaan barang: batch dan expire date",
    "who": "Master dan staf farmasi",
    "intro": "Penerimaan Barang dan Retur ke Distributor wajib mencatat distributor, nomor batch, dan tanggal kedaluwarsa.",
    "steps": [
      "Di Mutasi dari Tabel, pilih jenis <b>Penerimaan Barang</b>. Pilih <b>Nama Distributor</b> di bagian atas.",
      "Setiap baris sekarang punya kolom <b>Nomor batch</b> dan <b>Expire date</b>. Isi keduanya untuk tiap item yang diterima.",
      "Ketik jumlah atau sisa stok, lalu tekan <b>Enter</b>. Batch dan expire date dikosongkan lagi setelah tersimpan."
    ],
    "notes": [
      "Distributor yang belum ada ditambahkan master di Data Master."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/07-mutasi-penerimaan.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Penerimaan barang dengan batch dan expire date"
      }
    ],
    "slide": [
      "Pilih distributor sekali di atas",
      "Isi nomor batch dan expire date tiap item",
      "Ketik jumlah lalu Enter"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/07-mutasi-penerimaan.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master",
      "staf_farmasi"
    ]
  },
  {
    "id": "opname",
    "title": "Stock Opname",
    "who": "Master dan staf farmasi",
    "intro": "Menghitung stok fisik dan membandingkannya dengan stok sistem. Tiap inventori punya satu sesi yang berjalan.",
    "steps": [
      "Buka <b>Stock Opname</b> dan tekan <b>Buat sesi baru</b>, lalu pilih inventori. Hanya satu sesi bisa berjalan di satu inventori; selesaikan dulu yang lama.",
      "Buka sesi. Di bagian atas terlihat <b>Item dihitung</b>, <b>Item selisih</b>, <b>Selisih bersih</b>, dan <b>Hitungan</b>.",
      "Tab <b>Belum dihitung</b> menampilkan item yang belum dihitung. Ketik hasil hitung fisik tiap item; <b>Selisih</b> langsung muncul. Tekan <b>Enter</b> atau <b>Simpan</b>.",
      "Tab <b>Hasil hitung</b> memuat semua hitungan, dengan siapa yang menghitung dan kapan. Centang <b>Hanya yang selisih</b> untuk menyaring.",
      "Atau tekan <b>Lanjut menghitung</b> untuk menghitung lewat scan label atau cari nama (cocok di HP).",
      "Bila semua selesai, tekan <b>Selesaikan sesi</b>. Sesi yang selesai tidak menerima hitungan baru; <b>Buka kembali</b> bila perlu menambah."
    ],
    "notes": [
      "Di inventori farmasi, hitungan tidak mengubah stok sistem. Selisihnya dipakai sebagai dasar mengajukan Penyesuaian.",
      "Di unit rumah sakit, hitungan langsung menjadi stok unit. Hitungan pertama sebuah item yang belum punya catatan menjadi stok awalnya, tanpa selisih.",
      "Barang yang dinonaktifkan tidak muncul di <b>Belum dihitung</b> dan tidak ikut jumlah sesi, tetapi barang aktif yang stoknya 0 tetap ikut dihitung (stok baru bisa jadi belum diterima). Barang nonaktif tetap bisa dicari lewat nama: ia bertanda Nonaktif, bisa dihitung atau ditambahkan ke unit, dan hitungan di atas 0 mengaktifkannya kembali."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/08-stock-opname-daftar.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Daftar sesi Stock Opname"
      },
      {
        "src": "/panduan/10-stock-opname-belum-dihitung.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Menghitung langsung di tabel Belum dihitung"
      }
    ],
    "slide": [
      "Buat sesi baru per inventori",
      "Tab Belum dihitung: ketik hasil, selisih langsung terlihat",
      "Selesaikan sesi bila semua sudah dihitung",
      "Farmasi: selisih jadi dasar penyesuaian. Unit: hitungan jadi stok",
      "Barang nonaktif tidak ikut; aktif stok 0 tetap dihitung"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/10-stock-opname-belum-dihitung.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master",
      "staf_farmasi"
    ]
  },
  {
    "id": "opname-unit",
    "title": "Stock Opname",
    "who": "Staf unit",
    "intro": "Menghitung stok fisik dan membandingkannya dengan stok sistem. Tiap inventori punya satu sesi yang berjalan.",
    "steps": [
      "Buka <b>Stock Opname</b> dan tekan <b>Buat sesi baru</b>, lalu pilih inventori. Hanya satu sesi bisa berjalan di satu inventori; selesaikan dulu yang lama.",
      "Buka sesi. Di bagian atas terlihat <b>Item dihitung</b>, <b>Item selisih</b>, <b>Selisih bersih</b>, dan <b>Hitungan</b>.",
      "Tab <b>Belum dihitung</b> menampilkan item yang belum dihitung. Ketik hasil hitung fisik tiap item; <b>Selisih</b> langsung muncul. Tekan <b>Enter</b> atau <b>Simpan</b>.",
      "Tab <b>Hasil hitung</b> memuat semua hitungan, dengan siapa yang menghitung dan kapan. Centang <b>Hanya yang selisih</b> untuk menyaring.",
      "Atau tekan <b>Lanjut menghitung</b> untuk menghitung lewat scan label atau cari nama (cocok di HP).",
      "Bila semua selesai, tekan <b>Selesaikan sesi</b>. Sesi yang selesai tidak menerima hitungan baru; <b>Buka kembali</b> bila perlu menambah."
    ],
    "notes": [
      "Di unit rumah sakit, hitungan langsung menjadi stok unit. Hitungan pertama sebuah item yang belum punya catatan menjadi stok awalnya, tanpa selisih.",
      "Barang yang dinonaktifkan tidak muncul di <b>Belum dihitung</b> dan tidak ikut jumlah sesi, tetapi barang aktif yang stoknya 0 tetap ikut dihitung (stok baru bisa jadi belum diterima). Barang nonaktif tetap bisa dicari lewat nama: ia bertanda Nonaktif, bisa dihitung atau ditambahkan ke unit, dan hitungan di atas 0 mengaktifkannya kembali."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/08-stock-opname-daftar.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Daftar sesi Stock Opname"
      },
      {
        "src": "/panduan/10-stock-opname-belum-dihitung.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Menghitung langsung di tabel Belum dihitung"
      }
    ],
    "slide": [
      "Buat sesi baru per inventori",
      "Tab Belum dihitung: ketik hasil, selisih langsung terlihat",
      "Selesaikan sesi bila semua sudah dihitung",
      "Farmasi: selisih jadi dasar penyesuaian. Unit: hitungan jadi stok",
      "Barang nonaktif tidak ikut; aktif stok 0 tetap dihitung"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/10-stock-opname-belum-dihitung.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "staf_unit"
    ]
  },
  {
    "id": "opname-hp",
    "title": "Menghitung lewat scan atau cari nama",
    "who": "Master dan staf",
    "intro": "Untuk menghitung di rak dengan HP, atau saat hanya beberapa item.",
    "steps": [
      "Buka <b>Input Data</b> lalu <b>Stock Opname</b>. Pastikan ada sesi yang berjalan; bila belum, buat dulu di menu Stock Opname.",
      "Ketuk <b>Scan label QR</b>, atau ketik nama item di kotak pencarian.",
      "Di layar item, ketik <b>Jumlah hasil hitung fisik</b>. Kotak di bawahnya menampilkan selisih dengan stok sistem.",
      "Ketuk <b>Simpan hasil hitung</b>, lalu <b>Scan item berikutnya</b>."
    ],
    "notes": [
      "Stock Opname perlu koneksi internet saat menyimpan."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/m3-opname.webp",
        "w": 780,
        "h": 1688,
        "phone": true,
        "caption": "Memulai hitungan"
      },
      {
        "src": "/panduan/m7-item-opname.webp",
        "w": 780,
        "h": 1688,
        "phone": true,
        "caption": "Hitung di layar item"
      }
    ],
    "slide": [
      "Scan label atau cari nama item",
      "Ketik hasil hitung fisik",
      "Selisih terlihat sebelum disimpan",
      "Perlu koneksi internet"
    ],
    "layout": "phones",
    "slideImages": [
      {
        "src": "/panduan/m3-opname.webp",
        "w": 780,
        "h": 1688,
        "phone": true
      },
      {
        "src": "/panduan/m7-item-opname.webp",
        "w": 780,
        "h": 1688,
        "phone": true
      }
    ],
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit"
    ]
  },
  {
    "id": "opname-lihat",
    "title": "Melihat hasil Stock Opname",
    "who": "Keuangan dan manajer",
    "intro": "Anda bisa melihat semua sesi Stock Opname dan hasil hitungnya, tetapi tidak membuat sesi atau menghitung.",
    "steps": [
      "Buka <b>Stock Opname</b>. Daftar sesi menampilkan inventori, status (<b>Berjalan</b> atau <b>Selesai</b>), jumlah item dihitung, dan selisihnya.",
      "Saring menurut inventori atau status, lalu buka sebuah sesi.",
      "Di bagian atas sesi: <b>Item dihitung</b>, <b>Item selisih</b>, <b>Selisih bersih</b>, dan <b>Hitungan</b>.",
      "Tab <b>Hasil hitung</b> menampilkan stok sistem, hasil hitung, dan selisih tiap item, serta siapa yang menghitung. Centang <b>Hanya yang selisih</b> untuk menyaring.",
      "Tab <b>Belum dihitung</b> menampilkan item yang belum dihitung di sesi itu."
    ],
    "notes": [
      "Selisih yang perlu dikoreksi diajukan sebagai Penyesuaian oleh master atau staf; keuangan memutuskannya."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/08-stock-opname-daftar.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Daftar sesi"
      },
      {
        "src": "/panduan/09-stock-opname-sesi.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Isi sebuah sesi"
      }
    ],
    "slide": [
      "Daftar sesi per inventori",
      "Ringkasan: dihitung, selisih, selisih bersih",
      "Tab Hasil hitung dan Belum dihitung",
      "Hanya melihat: tidak membuat atau menghitung"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/09-stock-opname-sesi.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "keuangan",
      "manajer"
    ]
  },
  {
    "id": "penyesuaian-ajukan",
    "title": "Mengajukan penyesuaian stok",
    "who": "Master dan staf",
    "intro": "Koreksi stok sistem yang harus disetujui dulu oleh keuangan. Stok baru berubah setelah disetujui.",
    "steps": [
      "Buka <b>Penyesuaian</b> lalu <b>Ajukan penyesuaian</b>, atau tekan <b>Ajukan penyesuaian</b> langsung dari baris yang selisih di sesi Stock Opname (isiannya terisi otomatis).",
      "Pilih inventori dan item (boleh dengan <b>Scan label QR</b>). Pilih <b>Tambah stok</b> atau <b>Kurangi stok</b>, isi jumlah, dan tulis <b>Alasan</b>.",
      "Tekan <b>Ajukan ke keuangan</b>. Status awalnya <b>Menunggu</b>.",
      "Pantau statusnya di daftar Penyesuaian: <b>Menunggu</b>, <b>Disetujui</b>, <b>Ditolak</b>, atau <b>Dibatalkan</b>. Bila ditolak, alasan penolakan terlihat di pengajuan itu.",
      "Salah ajukan? Buka pengajuannya lalu tekan <b>Batalkan pengajuan</b>, selama masih menunggu."
    ],
    "notes": [
      "Setelah disetujui, stok berubah dan penyesuaian muncul di Riwayat lengkap dengan alasannya."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/12-penyesuaian.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Daftar penyesuaian"
      },
      {
        "src": "/panduan/13-penyesuaian-baru.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Form pengajuan"
      }
    ],
    "slide": [
      "Ajukan: item, tambah atau kurangi, jumlah, alasan",
      "Keuangan menyetujui atau menolak",
      "Stok berubah hanya setelah disetujui",
      "Bisa dibatalkan selagi menunggu"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/13-penyesuaian-baru.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit"
    ]
  },
  {
    "id": "penyesuaian-putuskan",
    "title": "Menyetujui atau menolak penyesuaian",
    "who": "Keuangan dan master",
    "intro": "Pengajuan penyesuaian menunggu keputusan Anda. Stok sistem hanya berubah bila Anda menyetujuinya.",
    "steps": [
      "Buka <b>Penyesuaian</b>. Kartu <b>Menunggu persetujuan</b> menunjukkan jumlah pengajuan yang menunggu.",
      "Saring status <b>Menunggu</b>, lalu buka sebuah pengajuan. Periksa item, inventori, perubahan (+ atau −), alasan, dan siapa yang mengajukan.",
      "Tekan <b>Setujui</b> lalu konfirmasi pada pertanyaan “Setujui penyesuaian ini?”. Stok berubah dan penyesuaian muncul di Riwayat dengan alasannya.",
      "Atau tekan <b>Tolak</b> dan tulis alasan penolakan (wajib). Stok tidak berubah dan pengaju melihat alasannya."
    ],
    "notes": [
      "Pengaju bisa membatalkan pengajuannya selama masih menunggu.",
      "Daftar bisa disaring menurut inventori dan status."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/12-penyesuaian.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Daftar penyesuaian"
      }
    ],
    "slide": [
      "Kartu Menunggu persetujuan",
      "Periksa item, perubahan, dan alasan",
      "Setujui: stok berubah dan tercatat di Riwayat",
      "Tolak: alasan wajib, stok tetap"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/12-penyesuaian.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "keuangan",
      "master"
    ]
  },
  {
    "id": "penyesuaian-lihat",
    "title": "Melihat penyesuaian",
    "who": "Manajer",
    "intro": "Anda bisa melihat semua pengajuan penyesuaian stok dan statusnya.",
    "steps": [
      "Buka <b>Penyesuaian</b>. Daftar menampilkan tanggal diajukan, item, inventori, perubahan, alasan, status, dan siapa yang memutuskan.",
      "Saring menurut inventori atau status: <b>Menunggu</b>, <b>Disetujui</b>, <b>Ditolak</b>, atau <b>Dibatalkan</b>.",
      "Penyesuaian yang disetujui juga muncul di Riwayat dan di tabel Pergerakan Stok pada Dashboard."
    ],
    "notes": [
      "Menyetujui atau menolak dilakukan keuangan atau master."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/12-penyesuaian.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Daftar penyesuaian"
      }
    ],
    "slide": [
      "Daftar semua pengajuan",
      "Filter inventori dan status",
      "Yang disetujui tampil di Riwayat"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/12-penyesuaian.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "manajer"
    ]
  },
  {
    "id": "riwayat",
    "title": "Riwayat",
    "who": "Semua peran",
    "intro": "Catatan semua mutasi dan stock opname, terbaru di atas. Tidak bisa diubah, jadi berfungsi sebagai log.",
    "steps": [
      "Pilih tab <b>Semua</b>, <b>Mutasi</b>, atau <b>Stock Opname</b>.",
      "Saring menurut inventori, rentang tanggal <b>Dari</b> dan <b>Sampai</b>, atau <b>Hanya yang saya catat</b>.",
      "Tiap baris menunjukkan tanggal, jenis, item, lokasi, jumlah atau selisih, keterangan, serta siapa yang mencatat dan kapan.",
      "Dari layar sebuah item, <b>Riwayat item ini</b> membuka riwayat khusus item itu."
    ],
    "notes": [],
    "table": null,
    "images": [
      {
        "src": "/panduan/14-riwayat.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Riwayat"
      }
    ],
    "slide": [
      "Semua mutasi, opname, dan penyesuaian",
      "Filter inventori, tanggal, jenis",
      "Siapa mencatat dan kapan",
      "Tidak bisa diubah: berfungsi sebagai log"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/14-riwayat.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit",
      "keuangan",
      "manajer"
    ]
  },
  {
    "id": "label",
    "title": "Label QR",
    "who": "Semua peran",
    "intro": "Mencetak label QR untuk ditempel di rak. Satu label per item di lokasinya.",
    "steps": [
      "Buka <b>Label QR</b> dan pilih inventori. Jumlah item tampil di kartunya.",
      "Setiap label menampilkan QR di atas, lalu nama item dan satuan, lokasi, dan inventori, tersusun vertikal.",
      "Tekan <b>Cetak label</b>. Tunggu QR selesai dibuat, lalu pilih printer di dialog cetak.",
      "Tempel label di rak. Scan label itu dengan HP untuk membuka layar item."
    ],
    "notes": [
      "Label memuat alamat aplikasi tempat halaman dibuka. Cetak dari alamat produksi, bukan dari alamat uji.",
      "Barang yang dinonaktifkan tidak ikut tercetak. Label lama miliknya tetap bisa discan."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/15-label-qr.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Pilih inventori"
      },
      {
        "src": "/panduan/15b-label-qr-cetak.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Label siap cetak"
      }
    ],
    "slide": [
      "Pilih inventori",
      "Label vertikal: QR, item, lokasi, inventori",
      "Cetak, tempel di rak, scan dengan HP"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/15b-label-qr-cetak.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit",
      "keuangan",
      "manajer"
    ]
  },
  {
    "id": "impor-stok",
    "title": "Impor Stok",
    "who": "Master",
    "intro": "Mencatat banyak mutasi sekaligus dari Excel. Setiap baris menjadi satu transaksi, sama seperti diinput satu per satu, dan tampil di Riwayat.",
    "steps": [
      "Buka <b>Impor Stok</b> dan tekan <b>Unduh templat</b>.",
      "Isi templat, satu baris per mutasi, lalu simpan sebagai .xlsx atau .csv.",
      "Tekan <b>Pilih file</b> dan pilih berkas itu. Semua baris diperiksa dulu.",
      "Perbaiki baris yang salah di Excel lalu unggah ulang. Impor baru berjalan setelah semua baris benar.",
      "Bila ada baris yang sama persis dengan transaksi yang sudah ada, periksa dulu, centang pernyataan di bawah tabel, lalu tekan <b>Impor</b>."
    ],
    "notes": [
      "Tidak ada baris yang disimpan sebagian: impor berjalan seluruhnya atau tidak sama sekali."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/16-impor-stok.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Impor Stok"
      }
    ],
    "slide": [
      "Unduh templat Excel",
      "Satu baris = satu mutasi",
      "Diperiksa dulu sebelum disimpan",
      "Tampil di Riwayat seperti input biasa"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/16-impor-stok.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master"
    ]
  },
  {
    "id": "impor-item",
    "title": "Impor Item Unit",
    "who": "Master",
    "intro": "Mengisi daftar item awal unit rumah sakit yang masih kosong, supaya unit bisa langsung mencatat pemakaian dan stock opname.",
    "steps": [
      "Buka <b>Impor Item Unit</b> dan tekan <b>Unduh templat</b>. Kolomnya: <b>Inventori</b>, <b>Barang</b>, <b>ID Barang</b>, <b>Stok Awal</b> (opsional), dan <b>Satuan</b> (opsional).",
      "Isi satu baris per item yang dipegang sebuah unit. Barang yang belum ada di katalog ikut ditambahkan ke katalog. <b>ID Barang</b> dipakai lebih dulu daripada nama.",
      "Bila file hanya berisi satu unit, pilih <b>Inventori tujuan</b> di halaman; bila tidak, kolom Inventori di file menentukan unit tiap baris.",
      "Pilih file. Setiap baris diperiksa dan diberi status <b>Ditambah</b>, <b>Sudah ada</b>, atau <b>Salah</b>.",
      "Bila tidak ada yang salah, tekan <b>Tambahkan</b>. Tidak ada yang tersimpan sebagian: satu baris salah menahan seluruh impor."
    ],
    "notes": [
      "Item yang sudah ada di unit dilewati dan stoknya tidak berubah, jadi file yang sama aman diunggah dua kali.",
      "Stok Awal boleh dikosongkan: petugas unit mengisinya saat mencatat pemakaian pertama item itu, tanpa menunggu Stock Opname. Angka dari impor muncul sebagai isian awalnya."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/17-impor-item-unit.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Impor Item Unit"
      }
    ],
    "slide": [
      "Unduh templat: Inventori, Barang, ID Barang, Stok Awal",
      "Setiap baris diperiksa dulu",
      "Item yang sudah ada dilewati",
      "Satu baris salah menahan seluruh impor"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/17-impor-item-unit.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master"
    ]
  },
  {
    "id": "pengguna",
    "title": "Pengguna",
    "who": "Master",
    "intro": "Membuat akun, mengatur peran dan inventori, mengubah email, dan mereset password pengguna.",
    "steps": [
      "Untuk membuat akun baru, tekan <b>Tambah pengguna</b>. Isi <b>Nama lengkap</b> dan <b>Email</b>, pilih <b>Peran</b> (Staf, Manajer, Keuangan, atau Master), dan pilih <b>Inventori</b> untuk staf. Lalu tekan <b>Buat akun</b>.",
      "Password sementara (contoh: <b>bwef-2fpq-mn5a</b>) tampil satu kali. Tekan <b>Salin sebagai pesan</b> untuk menyalin email dan password siap dikirim ke orangnya. Saat masuk pertama kali, ia diminta membuat password baru sendiri. Bila email itu sudah punya akun (misalnya dari aplikasi lain), pengguna cukup ditambahkan ke daftar dan password-nya tidak berubah: ia masuk dengan password yang sudah dimiliki.",
      "Untuk mengubah <b>Nama</b>, <b>Peran</b>, atau <b>Inventori</b> pengguna yang sudah ada, ubah di barisnya lalu tekan <b>Simpan</b>. Akun yang dibuat langsung di Supabase juga muncul di sini setelah orangnya masuk sekali, dengan status <b>Belum disetujui</b>.",
      "Untuk mengubah email login atau mereset password, tekan <b>Kelola akun</b> pada baris itu. Di jendela yang terbuka, isi email baru lalu tekan <b>Simpan email</b>, atau tekan <b>Buat password sementara</b> lalu <b>Ya, reset</b>.",
      "Password sementara dari reset tampil <b>satu kali</b>. Salin dan berikan ke orangnya. Saat masuk dengan password itu, ia diminta membuat password baru sendiri, dan password baru itu dipakai seterusnya sampai ia meminta reset lagi."
    ],
    "notes": [
      "Akun master sendiri tidak bisa diubah emailnya atau direset passwordnya dari halaman ini.",
      "Password lama langsung tidak berlaku setelah direset. Bila password sementara hilang, buat yang baru.",
      "Akun master sendiri diubah peran dan inventorinya lewat SQL, bukan dari halaman ini.",
      "Contoh alamat email pada gambar diganti agar tidak menampilkan akun asli."
    ],
    "table": null,
    "images": [
      {
        "src": "/panduan/18-pengguna.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Pengguna"
      }
    ],
    "slide": [
      "Tambah pengguna: nama, email, peran, inventori",
      "Password sementara tampil sekali; diganti saat masuk pertama",
      "Email yang sudah punya akun: cukup ditambahkan",
      "Kelola akun: ubah email atau reset password"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/18-pengguna.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master"
    ]
  },
  {
    "id": "master",
    "title": "Data Master",
    "who": "Master",
    "intro": "Daftar distributor dan unit rumah sakit yang dipakai saat mencatat mutasi farmasi.",
    "steps": [
      "Buka <b>Data Master</b>. Dua daftar: <b>Distributor</b> dan <b>Unit</b>.",
      "<b>Tambah</b> untuk entri baru, <b>Ubah</b> untuk mengganti nama, <b>Nonaktifkan</b> untuk menyembunyikannya dari pilihan tanpa menghapus riwayatnya.",
      "<b>Impor</b> memasukkan banyak entri dari ekspor sistem rumah sakit. Pilih kolom nama (dan kolom ID bila ada); impor ulang memperbarui nama berdasarkan ID, bukan menggandakan."
    ],
    "notes": [],
    "table": null,
    "images": [
      {
        "src": "/panduan/19-data-master.webp",
        "w": 1600,
        "h": 1000,
        "phone": false,
        "caption": "Data Master"
      }
    ],
    "slide": [
      "Daftar distributor dan unit",
      "Tambah, ubah, atau nonaktifkan",
      "Impor dari Excel; impor ulang tidak menggandakan"
    ],
    "layout": "desktop",
    "slideImages": [
      {
        "src": "/panduan/19-data-master.webp",
        "w": 1600,
        "h": 1000,
        "phone": false
      }
    ],
    "roles": [
      "master"
    ]
  }
];

export const GUIDE_WORKFLOW: Record<GuideRole, [string, string][]> = {
  "master": [
    [
      "Awal",
      "Tambahkan pengguna (Pengguna, Tambah pengguna), isi daftar item unit (Impor Item Unit), dan cetak label QR."
    ],
    [
      "Harian",
      "Catat mutasi atau pemakaian lewat scan, atau lewat tabel di komputer."
    ],
    [
      "Berkala",
      "Buat sesi Stock Opname per inventori, hitung, lalu selesaikan."
    ],
    [
      "Bila selisih",
      "Ajukan penyesuaian, lalu setujui bersama keuangan; stok dikoreksi."
    ],
    [
      "Pantau",
      "Dashboard dan Pergerakan Stok untuk gambaran, Riwayat untuk bukti."
    ],
    [
      "Barang",
      "Perbaiki nama, atau nonaktifkan barang yang stoknya sudah 0 dan tidak dipakai lagi (Data Stok, Semua Stok)."
    ]
  ],
  "staf_farmasi": [
    [
      "Harian",
      "Catat mutasi: scan label di HP, atau Mutasi dari Tabel di komputer."
    ],
    [
      "Berkala",
      "Stock Opname: hitung stok fisik di sesi yang berjalan, lalu selesaikan sesi."
    ],
    [
      "Bila selisih",
      "Ajukan penyesuaian dengan alasan; keuangan yang memutuskan."
    ],
    [
      "Cek",
      "Riwayat untuk melihat catatan Anda, Data Stok untuk stok terkini."
    ]
  ],
  "staf_unit": [
    [
      "Harian",
      "Catat pemakaian: scan label di HP, atau Pemakaian dari Tabel di komputer."
    ],
    [
      "Berkala",
      "Stock Opname unit: hitungan Anda menjadi stok unit."
    ],
    [
      "Bila selisih",
      "Ajukan penyesuaian dengan alasan; keuangan yang memutuskan."
    ],
    [
      "Item kurang",
      "Minta master menambahkannya lewat Impor Item Unit."
    ]
  ],
  "keuangan": [
    [
      "Periksa",
      "Buka Penyesuaian dan lihat pengajuan yang menunggu."
    ],
    [
      "Putuskan",
      "Setujui bila alasannya jelas, atau tolak dengan alasan."
    ],
    [
      "Pantau",
      "Dashboard, Pergerakan Stok, dan Riwayat untuk melihat dampaknya."
    ],
    [
      "Berkala",
      "Lihat hasil Stock Opname tiap inventori."
    ]
  ],
  "manajer": [
    [
      "Gambaran",
      "Dashboard: kartu ringkasan dan Pergerakan Stok."
    ],
    [
      "Rincian",
      "Data Stok untuk stok per item dan per inventori."
    ],
    [
      "Bukti",
      "Riwayat untuk semua mutasi, opname, dan penyesuaian."
    ],
    [
      "Kontrol",
      "Stock Opname dan Penyesuaian: lihat hasil dan statusnya."
    ]
  ]
};

export const GUIDE_FAQ: { q: string; a: string; roles: GuideRole[] }[] = [
  {
    "q": "Halaman meminta saya memasang aplikasi, padahal sudah.",
    "a": "Buka dari ikon di layar utama, bukan dari browser.",
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit",
      "keuangan",
      "manajer"
    ]
  },
  {
    "q": "Tombol Simpan tidak aktif.",
    "a": "Isi angkanya dulu. Bila ada pesan merah di baris itu, ikuti pesannya.",
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit"
    ]
  },
  {
    "q": "Sisa stok ditolak.",
    "a": "Untuk barang keluar, sisa harus lebih kecil dari stok sistem; untuk barang masuk, lebih besar.",
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit"
    ]
  },
  {
    "q": "Tidak bisa membuat sesi Stock Opname.",
    "a": "Sudah ada sesi yang berjalan di inventori itu. Selesaikan dulu.",
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit"
    ]
  },
  {
    "q": "Barang tidak muncul di daftar.",
    "a": "Barang itu mungkin sudah dinonaktifkan (stoknya 0 dan tidak dipakai lagi). Di Data Stok, pilih filter Barang nonaktif untuk melihatnya. Di Stock Opname, cari namanya; hitungan di atas 0 mengaktifkannya kembali.",
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit",
      "keuangan",
      "manajer"
    ]
  },
  {
    "q": "Barang tidak bisa dinonaktifkan.",
    "a": "Hanya barang yang stoknya 0 di semua inventori yang bisa dinonaktifkan. Selama masih ada stok, barang tetap aktif dan ikut Stock Opname; sesuaikan stoknya dulu bila memang sudah tidak ada.",
    "roles": [
      "master"
    ]
  },
  {
    "q": "Item tidak ada di unit saya.",
    "a": "Minta master mengisinya lewat Impor Item Unit.",
    "roles": [
      "staf_unit"
    ]
  },
  {
    "q": "Saya salah mencatat.",
    "a": "Catatan tidak bisa dihapus. Perbaiki lewat Penyesuaian dan tulis alasannya.",
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit"
    ]
  },
  {
    "q": "Saya tidak melihat menu atau tombol tertentu.",
    "a": "Menu mengikuti peran akun. Hubungi master bila perlu peran lain.",
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit",
      "keuangan",
      "manajer"
    ]
  },
  {
    "q": "Akun saya belum melihat data.",
    "a": "Akun yang dibuat langsung di Supabase menunggu persetujuan master di menu Pengguna: master memberinya peran dan inventori.",
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit",
      "keuangan",
      "manajer"
    ]
  },
  {
    "q": "Saya lupa password.",
    "a": "Minta master membuat password sementara lewat Pengguna, Kelola akun. Saat masuk dengan password itu, Anda membuat password baru sendiri.",
    "roles": [
      "master",
      "staf_farmasi",
      "staf_unit",
      "keuangan",
      "manajer"
    ]
  }
];
