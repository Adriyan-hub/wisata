/* ==========================================================================
   TerraVibe — data destinasi, komunitas & forum (Kendal, Jawa Tengah)
   Data destinasi dipertahankan dari portal lama (harga, kuota, jam, lokasi).
   Koordinat di bawah adalah perkiraan untuk peta 3D (bukan survei resmi).
   ========================================================================== */
(function () {
  'use strict';

  window.TERRAVIBE_DATA = window.TERRAVIBE_DATA || {};

  window.TERRAVIBE_DATA.destinations = {
    curugsewu: {
      name: 'Air Terjun Curug Sewu', filterCat: 'alam', badgeLabel: 'Wisata Alam Terpadu',
      shortLoc: 'Kecamatan Patean, Kendal', shortHours: '08:00 - 17:00 WIB',
      category: 'Alam & Air Terjun', location: 'Desa Curugsewu, Kecamatan Patean, Kabupaten Kendal',
      mapQuery: 'Air Terjun Curug Sewu Patean Kendal', hours: '08:00 - 17:00 WIB (Setiap Hari)',
      ticket: 'Rp 12.000 (Weekday) / Rp 15.000 (Weekend)', parking: 'Motor Rp 3.000 | Mobil Rp 5.000',
      desc: 'Curug Sewu merupakan air terjun bertingkat tertinggi di Jawa Tengah dengan ketinggian mencapai 80 meter. Terletak di kawasan perbukitan Patean yang sejuk, objek wisata ini dilengkapi taman rekreasi keluarga dan gardu pandang panorama.',
      facilities: ['Area Parkir Luas', 'Toilet Bersih', 'Kolam Renang Anak', 'Warung Kuliner', 'Gardu Pandang', 'Mushola'],
      tips: 'Kenakan pakaian hangat karena udara pegunungan cukup dingin dan siapkan kamera untuk berfoto di spot air terjun utama.',
      priceWeekday: 12000, priceWeekend: 15000, dailyQuota: 150, customPhoto: 'curug-sewu.jpg',
      lat: -7.075, lng: 110.115, elevation: 620, difficulty: 'Sedang', difficultyLevel: 2,
      weatherBase: { temp: 24, cond: 'Cerah Berawan' }, arModel: 'waterfall',
      highlight: 'Air terjun bertingkat 80 m — tertinggi di Jawa Tengah.'
    },
    pantaicahaya: {
      name: 'Pantai Cahaya (The Sea Pantai Cahaya)', filterCat: 'pantai', badgeLabel: 'Wisata Bahari & Edukasi',
      shortLoc: 'Kecamatan Rowosari, Kendal', shortHours: '08:00 - 17:00 WIB',
      category: 'Pantai & Edutainment', location: 'Dusun Klampok, Desa Sendangsikucing, Kecamatan Rowosari, Kabupaten Kendal',
      mapQuery: 'The Sea Pantai Cahaya Rowosari Kendal', hours: '08:00 - 17:00 WIB (Setiap Hari)',
      ticket: 'Rp 20.000 (Weekday) / Rp 25.000 (Weekend)', parking: 'Motor Rp 5.000 | Mobil Rp 10.000',
      desc: 'Pantai Cahaya mengusung konsep wisata edutainment di pesisir utara Jawa yang memadukan panorama Beach View (sunrise & sunset), pertunjukan atraksi lumba-lumba (Dolphin Show), kebun binatang mini (Mini Zoo), taman bermain anak, hingga wahana air Water King.',
      facilities: ['Beach View & Sunset', 'Dolphin Show', 'Mini Zoo & Animal Show', 'Water King', 'Taman Bermain Anak', 'Kedai Kopi Tepi Pantai'],
      tips: 'Disarankan membawa topi, kacamata hitam, sunblock, serta handuk dan pakaian ganti jika ingin bermain air atau di tepi pantai.',
      priceWeekday: 20000, priceWeekend: 25000, dailyQuota: 200, customPhoto: 'cahaya.jpg',
      lat: -6.918, lng: 110.185, elevation: 4, difficulty: 'Mudah', difficultyLevel: 1,
      weatherBase: { temp: 31, cond: 'Cerah' }, arModel: 'flora',
      highlight: 'Dolphin Show, Mini Zoo & Water King di satu pantai.'
    },
    kebuntehmedini: {
      name: 'Kebun Teh Medini', filterCat: 'alam', badgeLabel: 'Wisata Agrowisata & Sejarah',
      shortLoc: 'Kecamatan Limbangan, Kendal', shortHours: '07:00 - 17:00 WIB',
      category: 'Agrowisata Pegunungan', location: 'Desa Ngesrepbalong, Kecamatan Limbangan, Kabupaten Kendal (±50 menit dari Semarang)',
      mapQuery: 'Kebun Teh Medini Limbangan Kendal', hours: '07:00 - 17:00 WIB (Setiap Hari)',
      ticket: 'Rp 10.000 (Weekday) / Rp 12.000 (Weekend)', parking: 'Motor Rp 3.000 | Mobil Rp 5.000',
      desc: 'Hamparan kebun teh bersejarah peninggalan kolonial Belanda seluas 386 hektar di lereng Gunung Ungaran pada ketinggian 2.050 mdpl. Selain udara sejuk berkabut dan pemandangan aktivitas pemetik teh di pagi hari, pengunjung juga dapat mengunjungi Promasan serta situs bersejarah Goa Jepang.',
      facilities: ['Bumi Perkemahan (Camping)', 'Spot Panorama Gunung Ungaran', 'Wisata Sejarah Goa Jepang', 'Spot Foto Promasan', 'Warung Teh Hangat', 'Area Parkir'],
      tips: 'Datanglah pada pagi hari untuk melihat langsung aktivitas para pemetik daun teh, kenakan jaket tebal karena berkabut, dan pastikan kendaraan dalam kondisi prima.',
      priceWeekday: 10000, priceWeekend: 12000, dailyQuota: 120, customPhoto: 'kebun-teh-medini.jpg',
      lat: -7.118, lng: 110.285, elevation: 2050, difficulty: 'Sedang', difficultyLevel: 2,
      weatherBase: { temp: 19, cond: 'Berkabut' }, arModel: 'mountain',
      highlight: 'Kebun teh 386 ha di 2.050 mdpl, peninggalan kolonial Belanda.'
    },
    hutanpinus: {
      name: 'Hutan Pinus Nglimut', filterCat: 'alam', badgeLabel: 'Ekowisata & Relaksasi',
      shortLoc: 'Kecamatan Limbangan, Kendal', shortHours: '08:00 - 17:00 WIB',
      category: 'Ekowisata Hutan', location: 'Desa Gonoharjo, Kecamatan Limbangan, Kabupaten Kendal',
      mapQuery: 'Hutan Pinus Nglimut Gonoharjo Kendal', hours: '08:00 - 17:00 WIB (Setiap Hari)',
      ticket: 'Rp 5.000 (Weekday) / Rp 7.000 (Weekend)', parking: 'Motor Rp 3.000 | Mobil Rp 5.000',
      desc: 'Kawasan hutan pinus yang rindang dan sejuk, menawarkan ketenangan dari hiruk-pikuk perkotaan. Lokasi favorit untuk berkemah (camping), hammock santai, serta berburu foto estetik.',
      facilities: ['Camping Ground', 'Hammock Area', 'Toilet Umum', 'Warung Jajanan', 'Spot Swafoto'],
      tips: 'Jaga kebersihan lingkungan hutan pinus dan patuhi peraturan jika mendirikan tenda kemah.',
      priceWeekday: 5000, priceWeekend: 7000, dailyQuota: 100, customPhoto: 'nglimut.jpg',
      lat: -7.102, lng: 110.252, elevation: 980, difficulty: 'Mudah', difficultyLevel: 1,
      weatherBase: { temp: 23, cond: 'Sejuk Berawan' }, arModel: 'flora',
      highlight: 'Hutan pinus rindang — surga hammock & camping.'
    },
    pantaingebum: {
      name: 'Pantai Ngebum Mororejo', filterCat: 'pantai', badgeLabel: 'Wisata Kuliner & Sunrise',
      shortLoc: 'Kecamatan Kaliwungu, Kendal', shortHours: '06:00 - 18:00 WIB',
      category: 'Pantai & Kuliner Pesisir', location: 'Desa Mororejo, Kecamatan Kaliwungu, Kabupaten Kendal (30-40 menit dari Kota Kendal)',
      mapQuery: 'Pantai Ngebum Mororejo Kaliwungu Kendal', hours: '06:00 - 18:00 WIB (Setiap Hari)',
      ticket: 'Rp 5.000 (Weekday) / Rp 10.000 (Weekend)', parking: 'Motor Rp 3.000 | Mobil Rp 5.000',
      desc: 'Pantai populer di pesisir timur Kendal dengan garis pantai panjang, pohon cemara laut yang teduh, dan ombak landai yang tenang. Menjadi lokasi favorit keluarga untuk piknik ringan, menyaksikan sunrise keemasan, serta menikmati kuliner ikan bakar dan kopi panas di tepi pantai.',
      facilities: ['Gazebo & Payung Pantai', 'Warung Seafood & Ikan Bakar', 'Spot Foto Perahu Nelayan', 'Mushola', 'Toilet Umum', 'Area Parkir'],
      tips: 'Datanglah pada pagi hari untuk menyaksikan matahari terbit (sunrise) atau sore hari saat langit keemasan tanpa panas terik, serta awasi anak-anak saat bermain air di bibir pantai.',
      priceWeekday: 5000, priceWeekend: 10000, dailyQuota: 180, customPhoto: 'ngebum.jpg',
      lat: -6.958, lng: 110.272, elevation: 3, difficulty: 'Mudah', difficultyLevel: 1,
      weatherBase: { temp: 30, cond: 'Cerah' }, arModel: 'flora',
      highlight: 'Sunrise keemasan & ikan bakar di bawah cemara laut.'
    },
    pulautiban: {
      name: 'Pulau Tiban Patebon', filterCat: 'pantai', badgeLabel: 'Wisata Pulau & Bahari Unik',
      shortLoc: 'Desa Kartikajaya, Patebon', shortHours: '06:00 - 17:00 WIB',
      category: 'Wisata Pulau Pesisir', location: 'Desa Kartikajaya, Kecamatan Patebon, Kabupaten Kendal',
      mapQuery: 'Pulau Tiban Kartikajaya Patebon Kendal', hours: '06:00 - 17:00 WIB (Setiap Hari)',
      ticket: 'Rp 5.000 (Masuk) / Rp 13.000 (Perahu PP)', parking: 'Motor Rp 3.000 | Mobil Rp 5.000',
      desc: 'Satu-satunya wisata pulau di Kabupaten Kendal yang terbentuk secara alami dari gundukan pasir di perairan pesisir Kartikajaya. Pengunjung merasakan sensasi menyeberang menggunakan perahu nelayan menuju pulau pasir eksotis untuk bersantai, bermain pasir, dan berkemah.',
      facilities: ['Perahu Penyeberangan PP', 'Area Camping Tepi Pulau', 'Spot Foto Pesisir', 'Warung Kuliner Nelayan'],
      tips: 'Perhatikan jadwal pasang surut air laut serta cuaca sebelum menyeberang perahu agar dapat menikmati hamparan pasir pulau dengan nyaman.',
      priceWeekday: 13000, priceWeekend: 15000, dailyQuota: 60, customPhoto: 'pulau-tiban.jpg',
      lat: -6.898, lng: 110.162, elevation: 2, difficulty: 'Sedang', difficultyLevel: 2,
      weatherBase: { temp: 29, cond: 'Cerah Berawan' }, arModel: 'waterfall',
      highlight: 'Satu-satunya pulau pasir alami di Kendal — naik perahu nelayan.'
    },
    curuglawesicepit: {
      name: 'Curug Lawe Sicepit', filterCat: 'alam', badgeLabel: 'Wisata Air Terjun Tersembunyi',
      shortLoc: 'Kecamatan Limbangan, Kendal', shortHours: '08:00 - 16:00 WIB',
      category: 'Alam & Petualangan', location: 'Desa Ngesrepbalong, Kecamatan Limbangan, Kabupaten Kendal',
      mapQuery: 'Curug Lawe Sicepit Limbangan Kendal', hours: '08:00 - 16:00 WIB (Setiap Hari)',
      ticket: 'Rp 5.000 (Weekday) / Rp 7.000 (Weekend)', parking: 'Motor Rp 3.000 | Mobil Rp 5.000',
      desc: 'Curug Lawe Sicepit menawarkan keindahan air terjun eksotis yang diapit oleh tebing hijau dan aliran sungai jernih. Jalur trekking menuju lokasi memanjakan para pecinta alam.',
      facilities: ['Jalur Trekking', 'Spot Foto Alam', 'Area Istirahat', 'Warung Kecil'],
      tips: 'Gunakan alas kaki anti selip karena jalur menuju air terjun cukup licin setelah hujan.',
      priceWeekday: 5000, priceWeekend: 7000, dailyQuota: 80, customPhoto: 'curug-lawe.jpg',
      lat: -7.112, lng: 110.268, elevation: 740, difficulty: 'Sulit', difficultyLevel: 3,
      weatherBase: { temp: 22, cond: 'Hujan Ringan' }, arModel: 'mountain',
      highlight: 'Air terjun tersembunyi di antara tebing hijau.'
    }
  };

  window.TERRAVIBE_DATA.defaultReviews = [
    { id: 'rev-1', nama: 'Ahmad Fauzi', destName: 'Kebun Teh Medini', rating: 5,
      komentar: 'Pemandangan pagi hari luar biasa sejuk dan berkabut. Pemesanan e-tiket online sangat membantu tanpa perlu antre di gerbang.', date: '18 Nov 2026' },
    { id: 'rev-2', nama: 'Siti Nurhaliza', destName: 'Pantai Cahaya (The Sea Pantai Cahaya)', rating: 5,
      komentar: 'Anak-anak senang sekali menonton atraksi lumba-lumba dan bermain di Mini Zoo. Fasilitas bersih dan tertata rapi.', date: '19 Nov 2026' },
    { id: 'rev-3', nama: 'Bryan', destName: 'Curug Lawe Sicepit', rating: 5,
      komentar: 'Mantao — trekking-nya menantang tapi air terjunnya sepadan.', date: '21 Nov 2026' },
    { id: 'rev-4', nama: 'Pier', destName: 'Air Terjun Curug Sewu', rating: 5,
      komentar: 'Wajib di kunjungi — gardu pandangnya bagus banget buat foto.', date: '21 Nov 2026' }
  ];

  /* Travel Stories — foto memakai gambar destinasi lokal (bukan foto orang). */
  window.TERRAVIBE_DATA.defaultStories = [
    { id: 'st-1', author: 'Ahmad Fauzi', destId: 'kebuntehmedini', photo: 'kebun-teh-medini.jpg',
      caption: 'Kabut pagi di Medini — tehnya masih dipetik saat kami sampai. Bawa jaket tebal!', likes: 24, comments: [{ author: 'Siti', text: 'Jam berapa paling bagus ke sana?' }], date: '18 Nov 2026' },
    { id: 'st-2', author: 'Siti Nurhaliza', destId: 'pantaicahaya', photo: 'cahaya.jpg',
      caption: 'Anak-anak tidak mau pulang dari Mini Zoo. Dolphin Show-nya tepat waktu, datang 15 menit lebih awal.', likes: 31, comments: [], date: '19 Nov 2026' },
    { id: 'st-3', author: 'Bryan', destId: 'curuglawesicepit', photo: 'curug-lawe.jpg',
      caption: 'Jalur licin setelah hujan — pakai sepatu anti selip. Airnya jernih banget.', likes: 18, comments: [{ author: 'Pier', text: 'Setuju, trekking-nya seru!' }], date: '21 Nov 2026' },
    { id: 'st-4', author: 'Munir', destId: 'curugsewu', photo: 'curug-sewu.jpg',
      caption: 'Jos gandos — 80 meter air terjun bertingkat, suaranya kedengaran dari parkiran.', likes: 27, comments: [], date: '21 Nov 2026' },
    { id: 'st-5', author: 'Sup', destId: 'pantaingebum', photo: 'ngebum.jpg',
      caption: 'Gaenak kalau pulang tanpa ikan bakar. Sunrise di Ngebum juara.', likes: 12, comments: [], date: '21 Nov 2026' },
    { id: 'st-6', author: 'Ahmad Fauzi', destId: 'pulautiban', photo: 'pulau-tiban.jpg',
      caption: 'Pulau pasir yang muncul saat surut. Cek jadwal pasang surut dulu sebelum naik perahu.', likes: 22, comments: [], date: '20 Nov 2026' }
  ];

  window.TERRAVIBE_DATA.defaultThreads = [
    { id: 'th-1', category: 'Tips Pendakian', title: 'Jalur paling aman ke Curug Lawe Sicepit saat musim hujan?', author: 'Bryan', badge: 'Eco-Explorer', replies: 8, upvotes: 21, date: '21 Nov 2026',
      body: 'Rencana trekking akhir pekan ini. Ada yang tahu kondisi jalurnya setelah hujan semalam? Sepatu apa yang paling aman?' },
    { id: 'th-2', category: 'Hidden Gems', title: 'Spot sunrise selain Pantai Ngebum?', author: 'Siti Nurhaliza', badge: 'Eco-Explorer', replies: 12, upvotes: 34, date: '20 Nov 2026',
      body: 'Sudah dua kali ke Ngebum. Ada rekomendasi spot sunrise lain yang masih sepi?' },
    { id: 'th-3', category: 'Rekomendasi Gear', title: 'Jaket & alas kaki untuk Kebun Teh Medini pagi hari', author: 'Ahmad Fauzi', badge: 'Eco-Explorer', replies: 5, upvotes: 15, date: '19 Nov 2026',
      body: 'Suhu pagi di 2.050 mdpl cukup dingin dan berkabut. Jaket windproof cukup, atau perlu yang lebih tebal?' },
    { id: 'th-4', category: 'Partner Trip', title: 'Cari teman trip ke Pulau Tiban, Sabtu pagi — patungan perahu', author: 'Pier', badge: 'Traveler', replies: 6, upvotes: 18, date: '21 Nov 2026',
      body: 'Berangkat dari Kartikajaya jam 06:30. Perahu PP Rp 13.000/orang. Ada yang mau gabung?' },
    { id: 'th-5', category: 'Tips Pendakian', title: 'Camping di Hutan Pinus Nglimut: apa yang boleh & tidak?', author: 'Munir', badge: 'Eco-Explorer', replies: 9, upvotes: 26, date: '18 Nov 2026',
      body: 'Mau camping semalam di Nglimut. Api unggun boleh? Hammock di pohon mana yang aman?' }
  ];

  window.TERRAVIBE_DATA.forumCategories = ['Semua', 'Tips Pendakian', 'Hidden Gems', 'Rekomendasi Gear', 'Partner Trip'];

  window.TERRAVIBE_DATA.arModels = [
    { id: 'waterfall', name: 'Miniatur Air Terjun', desc: 'Aliran air prosedural + tebing hijau — inspirasi Curug Sewu & Curug Lawe.', destId: 'curugsewu', icon: 'droplets' },
    { id: 'mountain', name: 'Puncak Gunung', desc: 'Puncak bersalju + lereng kebun teh — inspirasi Gunung Ungaran & Medini.', destId: 'kebuntehmedini', icon: 'mountain' },
    { id: 'flora', name: 'Flora Endemik', desc: 'Tanaman pinus & teh endemik pegunungan Kendal dalam pot 3D.', destId: 'hutanpinus', icon: 'leaf' }
  ];

  window.TERRAVIBE_DATA.achievements = [
    { id: 'first-trip', name: 'Penjelajah Pertama', desc: 'Selesaikan 1 pemesanan tiket', icon: 'footprints', test: function (s) { return s.bookings >= 1; } },
    { id: 'collector', name: 'Kolektor Destinasi', desc: 'Simpan 3 destinasi ke wishlist', icon: 'bookmark', test: function (s) { return s.saved >= 3; } },
    { id: 'storyteller', name: 'Pencerita Alam', desc: 'Bagikan 1 Travel Story', icon: 'camera', test: function (s) { return s.stories >= 1; } },
    { id: 'eco', name: 'Eco-Explorer', desc: 'Raih 100 poin Eco-Rewards', icon: 'leaf', test: function (s) { return s.points >= 100; } }
  ];
})();
