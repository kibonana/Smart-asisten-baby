import type { AppLanguage } from '../types';

export interface CategoryTranslation {
  name: string;
  subtitle: string;
}

export const CATEGORY_TRANSLATIONS: Record<string, Record<AppLanguage, CategoryTranslation>> = {
  'botol-susu': {
    id: {
      name: 'Botol Susu',
      subtitle: 'Anti-kolik, PPSU, kaca & standar higienis',
    },
    zh: {
      name: '奶瓶',
      subtitle: '防胀气、PPSU、玻璃与卫生标准',
    },
    en: {
      name: 'Baby Bottles',
      subtitle: 'Anti-colic, PPSU, glass & hygienic standards',
    },
    pt: {
      name: 'Biberões',
      subtitle: 'Anticólica, PPSU, vidro e padrões higiénicos',
    },
    ms: {
      name: 'Botol Susu',
      subtitle: 'Anti-kolik, PPSU, kaca & piawaian bersih',
    },
  },
  'susu-bayi': {
    id: {
      name: 'Susu Bayi',
      subtitle: 'Formula 0-6 bln, 6-12 bln, 1-3 thn & khusus',
    },
    zh: {
      name: '婴儿奶粉',
      subtitle: '0-6个月、6-12个月、1-3岁及特殊配方',
    },
    en: {
      name: 'Baby Milk & Formula',
      subtitle: 'Formula 0-6 mos, 6-12 mos, 1-3 yrs & special',
    },
    pt: {
      name: 'Leite Infantil',
      subtitle: 'Fórmula 0-6 m, 6-12 m, 1-3 anos e especial',
    },
    ms: {
      name: 'Susu Bayi',
      subtitle: 'Formula 0-6 bln, 6-12 bln, 1-3 thn & khas',
    },
  },
  popok: {
    id: {
      name: 'Popok & Diapers',
      subtitle: 'Perekat, celana & anti-ruam lembut',
    },
    zh: {
      name: '纸尿裤与尿片',
      subtitle: '粘扣款、拉拉裤与防红屁屁柔软款',
    },
    en: {
      name: 'Diapers & Pants',
      subtitle: 'Taped, pull-up pants & gentle rash-free',
    },
    pt: {
      name: 'Fraldas',
      subtitle: 'Com fita, tipo cueca e suaves antiassaduras',
    },
    ms: {
      name: 'Lampin & Seluar',
      subtitle: 'Pelekat, seluar & lembut anti-ruam',
    },
  },
  'skincare-bayi': {
    id: {
      name: 'Skincare Bayi',
      subtitle: 'Sabun, lotion, minyak telon & krim ruam',
    },
    zh: {
      name: '婴儿护肤',
      subtitle: '沐浴露、润肤乳、护脐油与护臀膏',
    },
    en: {
      name: 'Baby Skincare',
      subtitle: 'Wash, lotion, baby oil & rash cream',
    },
    pt: {
      name: 'Cuidados da Pele',
      subtitle: 'Sabonete, loção, óleo e creme para assaduras',
    },
    ms: {
      name: 'Penjagaan Kulit Bayi',
      subtitle: 'Sabun, losyen, minyak telon & krim ruam',
    },
  },
  'dot-bayi': {
    id: {
      name: 'Dot & Empeng Bayi',
      subtitle: 'Silikon lembut, ortodontik & anti-bingung puting',
    },
    zh: {
      name: '奶嘴与安抚奶嘴',
      subtitle: '柔软硅胶、正畸款与防乳头混淆',
    },
    en: {
      name: 'Teats & Pacifiers',
      subtitle: 'Soft silicone, orthodontic & anti-confusion',
    },
    pt: {
      name: 'Tetinas e Chupetas',
      subtitle: 'Silicone macio, ortodônticas e anticólica',
    },
    ms: {
      name: 'Puting & Penenang',
      subtitle: 'Silikon lembut, ortodontik & anti-keliru puting',
    },
  },
  'perlengkapan-makan': {
    id: {
      name: 'Perlengkapan Makan',
      subtitle: 'Alat MPASI, sendok silikon, mangkuk & booster seat',
    },
    zh: {
      name: '喂养餐具',
      subtitle: '辅食工具、硅胶勺、餐碗与餐椅',
    },
    en: {
      name: 'Feeding Gear',
      subtitle: 'Weaning tools, silicone spoons, bowls & booster',
    },
    pt: {
      name: 'Alimentação',
      subtitle: 'Conjuntos de papa, colheres de silicone e cadeiras',
    },
    ms: {
      name: 'Kelengkapan Makan',
      subtitle: 'Alat MPASI, sudu silikon, mangkuk & kerusi bayi',
    },
  },
  'perlengkapan-ibu-bayi': {
    id: {
      name: 'Perlengkapan Ibu & Bayi',
      subtitle: 'Pompa ASI, kantong ASI, sterilizer & gendongan',
    },
    zh: {
      name: '母婴用品',
      subtitle: '吸奶器、储奶袋、消毒器与背带',
    },
    en: {
      name: 'Mom & Baby Care',
      subtitle: 'Breast pumps, milk bags, sterilizers & carriers',
    },
    pt: {
      name: 'Mãe e Bebé',
      subtitle: 'Bombas tira-leite, sacos, esterilizadores e porta-bebés',
    },
    ms: {
      name: 'Kelengkapan Ibu & Bayi',
      subtitle: 'Pam susu, beg simpanan, pensteril & gendong',
    },
  },
  'perlengkapan-jalan-bayi': {
    id: {
      name: 'Perlengkapan Jalan Bayi',
      subtitle: 'Stroller, car seat, tas popok & selimut travel',
    },
    zh: {
      name: '外出出行装备',
      subtitle: '婴儿推车、安全座椅、妈咪包与出行毯',
    },
    en: {
      name: 'Travel & Strollers',
      subtitle: 'Strollers, car seats, diaper bags & blankets',
    },
    pt: {
      name: 'Passeio e Viagem',
      subtitle: 'Carrinhos, cadeiras auto, malas e mantas',
    },
    ms: {
      name: 'Kelengkapan Berjalan',
      subtitle: 'Kereta sorong, kerusi kereta, beg lampin & selimut',
    },
  },
};

export const PRIORITY_TRANSLATIONS: Record<string, Record<AppLanguage, string>> = {
  'harga-hemat': {
    id: 'Harga Hemat',
    zh: '高性价比',
    en: 'Best Value',
    pt: 'Melhor Preço',
    ms: 'Harga Jimat',
  },
  'kualitas-bahan': {
    id: 'Kualitas Bahan Terbaik',
    zh: '优质安全材质',
    en: 'Premium Material Quality',
    pt: 'Qualidade do Material',
    ms: 'Kualiti Bahan Terbaik',
  },
  'anti-kolik': {
    id: 'Anti-Kolik / Aman Sensitif',
    zh: '防胀气 / 敏感肌适用',
    en: 'Anti-Colic / Sensitive Safe',
    pt: 'Anticólica / Pele Sensível',
    ms: 'Anti-Kolik / Selamat Sensitif',
  },
  'mudah-dibersihkan': {
    id: 'Mudah Dibersihkan & Praktis',
    zh: '易清洗且实用',
    en: 'Easy to Clean & Practical',
    pt: 'Fácil de Limpar e Prático',
    ms: 'Mudah Dicuci & Praktikal',
  },
  'ukuran-ekonomis': {
    id: 'Ukuran Ekonomis / Jumbo',
    zh: '实惠大包装',
    en: 'Economy / Jumbo Size',
    pt: 'Tamanho Económico / Jumbo',
    ms: 'Saiz Jimat / Jumbo',
  },
};

export const TIER_TRANSLATIONS: Record<
  'GOLD' | 'PLATINUM' | 'PREMIUM',
  Record<AppLanguage, { label: string; tag: string }>
> = {
  GOLD: {
    id: { label: 'Gold', tag: 'Pilihan Ekonomis' },
    zh: { label: 'Gold 实惠版', tag: '经济实惠之选' },
    en: { label: 'Gold', tag: 'Budget Choice' },
    pt: { label: 'Gold', tag: 'Opção Económica' },
    ms: { label: 'Gold', tag: 'Pilihan Jimat' },
  },
  PLATINUM: {
    id: { label: 'Platinum', tag: 'Menengah Seimbang' },
    zh: { label: 'Platinum 优选版', tag: '均衡性价比' },
    en: { label: 'Platinum', tag: 'Balanced Mid-Tier' },
    pt: { label: 'Platinum', tag: 'Equilibrado' },
    ms: { label: 'Platinum', tag: 'Pertengahan Seimbang' },
  },
  PREMIUM: {
    id: { label: 'Premium', tag: 'Kualitas Tertinggi' },
    zh: { label: 'Premium 旗舰版', tag: '高端旗舰品质' },
    en: { label: 'Premium', tag: 'Flagship Quality' },
    pt: { label: 'Premium', tag: 'Qualidade Superior' },
    ms: { label: 'Premium', tag: 'Kualiti Tertinggi' },
  },
};

export const PLAN_LABEL_TRANSLATIONS: Record<string, Record<AppLanguage, string>> = {
  '1m': {
    id: 'Paket 1 Bulan',
    zh: '1个月套餐',
    en: '1-Month Plan',
    pt: 'Plano 1 Mês',
    ms: 'Pakej 1 Bulan',
  },
  '3m': {
    id: 'Paket 3 Bulan',
    zh: '3个月套餐',
    en: '3-Month Plan',
    pt: 'Plano 3 Meses',
    ms: 'Pakej 3 Bulan',
  },
  '6m': {
    id: 'Paket 6 Bulan',
    zh: '6个月套餐',
    en: '6-Month Plan',
    pt: 'Plano 6 Meses',
    ms: 'Pakej 6 Bulan',
  },
  '12m': {
    id: 'Paket 12 Bulan (1 Tahun)',
    zh: '12个月套餐（1年）',
    en: '12-Month Plan (1 Year)',
    pt: 'Plano 12 Meses (1 Ano)',
    ms: 'Pakej 12 Bulan (1 Tahun)',
  },
  ad_1m: {
    id: 'Paket Iklan 1 Bulan',
    zh: '1个月广告套餐',
    en: '1-Month Ad Plan',
    pt: 'Plano de Anúncios 1 Mês',
    ms: 'Pakej Iklan 1 Bulan',
  },
  ad_3m: {
    id: 'Paket Iklan 3 Bulan',
    zh: '3个月广告套餐',
    en: '3-Month Ad Plan',
    pt: 'Plano de Anúncios 3 Meses',
    ms: 'Pakej Iklan 3 Bulan',
  },
  ad_6m: {
    id: 'Paket Iklan 6 Bulan',
    zh: '6个月广告套餐',
    en: '6-Month Ad Plan',
    pt: 'Plano de Anúncios 6 Meses',
    ms: 'Pakej Iklan 6 Bulan',
  },
  ad_12m: {
    id: 'Paket Iklan 12 Bulan (1 Tahun)',
    zh: '12个月广告套餐（1年）',
    en: '12-Month Ad Plan (1 Year)',
    pt: 'Plano de Anúncios 12 Meses (1 Ano)',
    ms: 'Pakej Iklan 12 Bulan (1 Tahun)',
  },
};

export interface TrialGuideTranslation {
  title: string;
  description: string;
}

export const TRIAL_GUIDE_TRANSLATIONS: Record<string, Record<AppLanguage, TrialGuideTranslation>> = {
  landing_consumer: {
    id: {
      title: 'Mode Belanja Konsumen',
      description:
        'Pelanggan mencari produk bayi, membandingkan maksimal 3 barang sekaligus dengan AI, melihat harga & promo toko, lalu checkout pesanan tanpa perlu antre bertanya ke pegawai.',
    },
    zh: {
      title: '顾客购物模式',
      description:
        '顾客可浏览婴儿商品，使用AI同时对比最多3款商品，查看门店价格与优惠，然后直接下单结账，无需排队询问店员。',
    },
    en: {
      title: 'Consumer Shopping Mode',
      description:
        'Customers browse baby products, compare up to 3 items at once with AI, view store prices & promos, and check out orders without waiting to ask staff.',
    },
    pt: {
      title: 'Modo de Compra do Cliente',
      description:
        'Os clientes pesquisam produtos para bebé, comparam até 3 artigos ao mesmo tempo com IA, veem preços e promoções da loja e finalizam pedidos sem esperar pelo atendimento.',
    },
    ms: {
      title: 'Mod Belanja Pelanggan',
      description:
        'Pelanggan mencari produk bayi, membandingkan sehingga 3 barangan serentak dengan AI, melihat harga & promosi kedai, lalu membuat pesanan tanpa beratur.',
    },
  },
  landing_priority_order: {
    id: {
      title: 'Orderan Prioritas (Pelanggan Jarak Jauh)',
      description:
        'Fitur ini membuat tautan & barcode khusus pelanggan agar bisa memesan dari rumah dan mengutamakan penyiapan pesanan saat tiba di toko. (Terkunci di akun Trial; aktif penuh pada paket berlangganan toko).',
    },
    zh: {
      title: '优先订单（远程顾客）',
      description:
        '生成门店专属链接与二维码，让顾客在家下单并在到店时优先备货。（试用账号已锁定；订阅门店套餐后完整开启）。',
    },
    en: {
      title: 'Priority Orders (Remote Customers)',
      description:
        'Generates a store link & QR code so customers can order from home for priority pickup preparation at the store. (Locked in Trial; unlocked in paid store plans).',
    },
    pt: {
      title: 'Pedidos Prioritários (Clientes à Distância)',
      description:
        'Cria um link e código QR da loja para que os clientes façam pedidos em casa com preparação prioritária ao chegar. (Bloqueado no Trial; ativo nos planos pagos).',
    },
    ms: {
      title: 'Pesanan Keutamaan (Pelanggan Jarak Jauh)',
      description:
        'Menjana pautan & kod QR khas supaya pelanggan boleh memesan dari rumah dan diutamakan apabila tiba di kedai. (Dikunci dalam Trial; aktif penuh pada pakej langganan).',
    },
  },
  landing_staff: {
    id: {
      title: 'Menu Pegawai & Owner',
      description:
        'Portal khusus staf toko dan pemilik (Owner) untuk mengelola katalog, harga, stok, orderan masuk, cetak struk thermal Bluetooth, hingga melihat laporan analisa AI & omset toko.',
    },
    zh: {
      title: '店员与店主菜单',
      description:
        '门店员工与店主专属后台，用于管理商品目录、价格、库存、接单、蓝牙小票打印以及查看AI分析与营收报表。',
    },
    en: {
      title: 'Staff & Owner Menu',
      description:
        'Dedicated portal for store staff and owners to manage catalog, pricing, stock, incoming orders, Bluetooth thermal printing, and AI sales analytics.',
    },
    pt: {
      title: 'Menu de Funcionários e Proprietário',
      description:
        'Portal dedicado à equipa e ao proprietário para gerir catálogo, preços, stock, pedidos recebidos, impressão térmica Bluetooth e relatórios de vendas com IA.',
    },
    ms: {
      title: 'Menu Kakitangan & Pemilik',
      description:
        'Portal khas kakitangan dan pemilik kedai untuk mengurus katalog, harga, stok, pesanan masuk, cetak resit Bluetooth serta melihat laporan analitik AI & jualan.',
    },
  },
  catalog_search: {
    id: {
      title: 'Pencarian Cepat & Filter Stok',
      description:
        'Pelanggan dapat mengetik merek, nama produk, ukuran, atau rentang harga di sini. Pencarian yang tidak ditemukan otomatis tercatat ke Dashboard Owner sebagai rekomendasi pengadaan stok baru.',
    },
    zh: {
      title: '快速搜索与筛选',
      description:
        '顾客可按品牌、商品名称、规格或价格区间搜索。未搜到的关键词会自动记录到店主看板，作为补货选品参考。',
    },
    en: {
      title: 'Quick Search & Filters',
      description:
        'Customers can search by brand, product name, size, or price range. Zero-result searches are automatically logged to the Owner Dashboard as restock insights.',
    },
    pt: {
      title: 'Pesquisa Rápida e Filtros',
      description:
        'Os clientes podem pesquisar por marca, nome do produto, tamanho ou faixa de preço. Pesquisas sem resultado são registadas no Painel do Proprietário como sugestões de reposição.',
    },
    ms: {
      title: 'Carian Pantas & Penapis',
      description:
        'Pelanggan boleh menaip jenama, nama produk, saiz atau julat harga di sini. Carian tiada hasil direkodkan ke Papan Pemuka Pemilik sebagai cadangan stok baharu.',
    },
  },
  catalog_categories: {
    id: {
      title: 'Kategori Produk Bayi Lengkap',
      description:
        'Mengelompokkan seluruh stok toko ke 8 kategori utama (Botol Susu, Susu Bayi, Popok, Skincare, Dot, Makan, Ibu & Bayi, Jalan) agar pelanggan mudah menemukan kebutuhannya.',
    },
    zh: {
      title: '完整母婴商品分类',
      description:
        '将全店商品划分为8大核心分类（奶瓶、婴儿奶粉、纸尿裤、护肤、奶嘴、餐具、母婴用品、出行），方便顾客快速查找所需。',
    },
    en: {
      title: 'Complete Baby Product Categories',
      description:
        'Organizes store inventory into 8 core categories (Bottles, Milk, Diapers, Skincare, Pacifiers, Feeding, Mom & Baby, Travel) so shoppers find items easily.',
    },
    pt: {
      title: 'Categorias Completas de Bebé',
      description:
        'Organiza todo o stock da loja em 8 categorias principais para que os clientes encontrem rapidamente o que precisam.',
    },
    ms: {
      title: 'Kategori Produk Bayi Lengkap',
      description:
        'Mengelompokkan stok kedai kepada 8 kategori utama (Botol Susu, Susu Bayi, Lampin, Penjagaan Kulit, Puting, Makan, Ibu & Bayi, Berjalan) supaya mudah dicari.',
    },
  },
  catalog_compare_bar: {
    id: {
      title: 'Perbandingan Cerdas AI (Maks. 3 Produk)',
      description:
        'Pelanggan cukup memilih 2–3 produk sejenis lalu menekan "Bandingkan", maka AI langsung menyusun perbandingan komposisi, keamanan bayi, dan rekomendasi harga terbaik.',
    },
    zh: {
      title: 'AI智能对比（最多3款商品）',
      description:
        '顾客只需勾选2–3款同类商品并点击“开始对比”，AI即可生成成分、婴幼儿安全性及最佳性价比推荐报告。',
    },
    en: {
      title: 'Smart AI Comparison (Max 3 Products)',
      description:
        'Customers pick 2–3 similar items and tap "Compare" to get an instant AI breakdown of ingredients, baby safety, and best value recommendations.',
    },
    pt: {
      title: 'Comparação Inteligente com IA (Máx. 3)',
      description:
        'Os clientes escolhem 2–3 produtos semelhantes e tocam em "Comparar" para obter uma análise instantânea de ingredientes, segurança infantil e melhor custo-benefício.',
    },
    ms: {
      title: 'Perbandingan Pintar AI (Maks. 3 Produk)',
      description:
        'Pelanggan hanya perlu memilih 2–3 produk serupa lalu menekan "Bandingkan" untuk menerima analisis AI tentang bahan, keselamatan bayi dan nilai terbaik.',
    },
  },
  compare_tiers: {
    id: {
      title: 'Peringkat Nilai AI: Gold, Platinum & Premium',
      description:
        'Setiap produk dibandingkan secara objektif berdasar komposisi, kelebihan, kekurangan, serta pengelompokan Tier agar orang tua mudah memilih sesuai kebutuhan dan anggaran.',
    },
    zh: {
      title: 'AI价值评级：Gold、Platinum 与 Premium',
      description:
        '从成分、优缺点与评级档位客观对比各款商品，帮助家长按预算与需求轻松选择。',
    },
    en: {
      title: 'AI Value Tiers: Gold, Platinum & Premium',
      description:
        'Each item is objectively compared by ingredients, pros, cons, and tier classification so parents can pick what fits their baby and budget.',
    },
    pt: {
      title: 'Níveis de Valor IA: Gold, Platinum e Premium',
      description:
        'Cada produto é comparado de forma objetiva por composição, vantagens, desvantagens e classificação por nível para facilitar a escolha dos pais.',
    },
    ms: {
      title: 'Tahap Nilai AI: Gold, Platinum & Premium',
      description:
        'Setiap produk dibandingkan secara objektif berdasarkan komposisi, kelebihan, kekurangan dan tahap supaya ibu bapa mudah memilih mengikut bajet.',
    },
  },
  compare_buy_now: {
    id: {
      title: 'Checkout Langsung dari Hasil Perbandingan',
      description:
        'Begitu cocok dengan salah satu produk hasil analisa AI, pelanggan bisa langsung menekan Beli Sekarang untuk membuat pesanan & struk digital yang langsung masuk ke kasir/pegawai.',
    },
    zh: {
      title: '对比结果页直接下单',
      description:
        '选中心仪商品后，顾客可直接点击“立即购买”生成订单与电子小票，订单同步推送给门店收银台。',
    },
    en: {
      title: 'Direct Checkout from Comparison',
      description:
        'Once parents choose their favorite product from the AI report, they can tap Buy Now to send an order & digital receipt directly to store staff.',
    },
    pt: {
      title: 'Compra Direta a partir da Comparação',
      description:
        'Ao escolher o produto ideal na análise da IA, o cliente pode tocar em Comprar Agora para enviar o pedido e o recibo digital diretamente ao caixa.',
    },
    ms: {
      title: 'Checkout Terus daripada Hasil Perbandingan',
      description:
        'Setelah memilih produk terbaik daripada analisis AI, pelanggan boleh menekan Beli Sekarang untuk menghantar pesanan & resit digital terus ke juruwang.',
    },
  },
  rating_smileys: {
    id: {
      title: 'Survei Kepuasan Pelanggan Instan',
      description:
        'Pelanggan memilih 1 dari 5 ekspresi (Sangat Puas s/d Kecewa) dan opsional menulis saran. Hasilnya langsung direkap real-time pada Dashboard Owner.',
    },
    zh: {
      title: '即时顾客满意度评价',
      description:
        '顾客可从5个表情中选择满意度并填写建议，所有评分会实时汇总至店主看板。',
    },
    en: {
      title: 'Instant Customer Satisfaction Survey',
      description:
        'Customers pick 1 of 5 expressions and optional feedback. Results update live in the Owner Dashboard.',
    },
    pt: {
      title: 'Inquérito Instantâneo de Satisfação',
      description:
        'Os clientes escolhem 1 de 5 expressões e podem deixar comentários. Os resultados aparecem em tempo real no Painel do Proprietário.',
    },
    ms: {
      title: 'Tinjauan Kepuasan Pelanggan Segera',
      description:
        'Pelanggan memilih 1 daripada 5 ekspresi dan cadangan pilihan. Keputusan terus dikemas kini secara langsung di Papan Pemuka Pemilik.',
    },
  },
  staff_printer_bar: {
    id: {
      title: 'Koneksi Printer Thermal Bluetooth (58mm / 80mm)',
      description:
        'Menghubungkan tablet/HP pegawai ke printer struk Bluetooth toko untuk mencetak struk orderan dan laporan harian langsung tanpa kabel tambahan.',
    },
    zh: {
      title: '蓝牙热敏小票打印机连接（58mm / 80mm）',
      description:
        '将员工平板或手机无线连接至门店蓝牙小票机，无需数据线即可直接打印订单与日结报表。',
    },
    en: {
      title: 'Bluetooth Thermal Printer Connection (58mm / 80mm)',
      description:
        'Pairs the staff phone/tablet wirelessly with your store Bluetooth receipt printer to print orders and daily reports.',
    },
    pt: {
      title: 'Ligação a Impressora Térmica Bluetooth (58mm / 80mm)',
      description:
        'Emparelha o telemóvel ou tablet da loja com a impressora térmica Bluetooth para imprimir pedidos e relatórios diários sem fios.',
    },
    ms: {
      title: 'Sambungan Pencetak Termal Bluetooth (58mm / 80mm)',
      description:
        'Menyambungkan telefon/tablet kakitangan ke pencetak resit Bluetooth kedai untuk mencetak resit pesanan dan laporan harian tanpa kabel.',
    },
  },
  staff_tab_products: {
    id: {
      title: 'Katalog & Kelola Produk',
      description:
        'Tempat pegawai menambah, mengubah, memfoto dengan AI Background Remover, atau menghapus produk toko.',
    },
    zh: {
      title: '商品目录与管理',
      description: '员工可在此新增、编辑、使用AI智能抠图美化商品照片或删除商品。',
    },
    en: {
      title: 'Catalog & Product Management',
      description:
        'Where staff add, edit, enhance photos with AI Background Remover, or delete store products.',
    },
    pt: {
      title: 'Catálogo e Gestão de Produtos',
      description:
        'Onde a equipa adiciona, edita, melhora fotos com remoção de fundo por IA ou elimina produtos da loja.',
    },
    ms: {
      title: 'Katalog & Pengurusan Produk',
      description:
        'Tempat kakitangan menambah, mengedit, mencantikkan foto dengan Pembuang Latar AI atau memadam produk kedai.',
    },
  },
  staff_tab_inventory: {
    id: {
      title: 'Edit Cepat Harga, Diskon & Stok',
      description:
        'Mengubah harga normal, diskon persen/nominal, dan jumlah stok banyak produk sekaligus dalam satu tabel cepat tanpa membuka modal satu per satu.',
    },
    zh: {
      title: '快速编辑价格、折扣与库存',
      description: '无需逐个打开弹窗，在一个表格中即可批量修改商品原价、折扣与库存数量。',
    },
    en: {
      title: 'Quick Edit Prices, Discounts & Stock',
      description:
        'Update regular prices, percent/nominal discounts, and stock counts across multiple items in one fast table.',
    },
    pt: {
      title: 'Edição Rápida de Preços, Descontos e Stock',
      description:
        'Altere preços normais, descontos e quantidades em stock de vários artigos numa tabela rápida sem abrir formulários individuais.',
    },
    ms: {
      title: 'Edit Pantas Harga, Diskaun & Stok',
      description:
        'Ubah harga asal, diskaun peratus/nominal dan jumlah stok banyak produk serentak dalam satu jadual pantas.',
    },
  },
  staff_tab_orders: {
    id: {
      title: 'Antrean Orderan Konsumen Masuk',
      description:
        'Setiap checkout pelanggan otomatis masuk ke sini lengkap dengan alarm notifikasi dan tombol Terima / Siap Diambil / Selesai & Potong Stok.',
    },
    zh: {
      title: '顾客新订单队列',
      description:
        '顾客提交的每笔订单都会伴随提示音进入此处，支持接单、备货完成及完结扣减库存。',
    },
    en: {
      title: 'Incoming Consumer Orders Queue',
      description:
        'Every customer checkout arrives here with sound alerts and Accept / Ready / Complete & Deduct Stock actions.',
    },
    pt: {
      title: 'Fila de Pedidos Recebidos',
      description:
        'Todos os pedidos finalizados chegam aqui com alerta sonoro e ações para Aceitar, Marcar como Pronto ou Concluir e Atualizar Stock.',
    },
    ms: {
      title: 'Barisan Pesanan Pelanggan Masuk',
      description:
        'Setiap pesanan pelanggan masuk ke sini dengan penggera notifikasi serta butang Terima / Sedia Diambil / Selesai & Tolak Stok.',
    },
  },
  staff_tab_history: {
    id: {
      title: 'Riwayat & Struk Penjualan Toko',
      description:
        'Menyimpan seluruh catatan order yang telah selesai, cetak ulang struk, dan ringkasan pembayaran per periode.',
    },
    zh: {
      title: '门店历史订单与小票记录',
      description: '保存所有已完成订单记录、支持重打小票及按时间汇总收款明细。',
    },
    en: {
      title: 'Store Order History & Receipts',
      description:
        'Stores all completed orders, reprintable receipts, and payment summaries by period.',
    },
    pt: {
      title: 'Histórico de Pedidos e Recibos',
      description:
        'Guarda todos os pedidos concluídos, permite reimprimir recibos e mostra resumos de pagamentos por período.',
    },
    ms: {
      title: 'Sejarah & Resit Jualan Kedai',
      description:
        'Menyimpan semua rekod pesanan selesai, cetakan semula resit dan ringkasan bayaran mengikut tempoh.',
    },
  },
  staff_tab_owner_dash: {
    id: {
      title: 'Dashboard Analisa & Omset Owner',
      description:
        'Menu khusus pemilik toko (terlindungi password Owner) berisi grafik omset, produk terlaris, produk sering dibandingkan AI, pencarian kosong, dan kepuasan pelanggan.',
    },
    zh: {
      title: '店主经营分析与营收看板',
      description:
        '受店主密码保护的专属分析面板，包含营收趋势、热销排行、AI高频对比商品、无结果热词与顾客满意度。',
    },
    en: {
      title: 'Owner Analytics & Revenue Dashboard',
      description:
        'Password-protected owner suite showing revenue metrics, top-selling SKUs, top AI-compared items, zero-result searches, and customer satisfaction.',
    },
    pt: {
      title: 'Painel de Análise e Faturação do Proprietário',
      description:
        'Área protegida por palavra-passe do proprietário com faturação, produtos mais vendidos, itens mais comparados por IA, pesquisas sem resultado e satisfação.',
    },
    ms: {
      title: 'Papan Pemuka Analitik & Hasil Pemilik',
      description:
        'Menu khas pemilik kedai (dilindungi kata laluan Owner) dengan metrik jualan, produk terlaris, produk kerap dibandingkan AI dan kepuasan pelanggan.',
    },
  },
  staff_tab_ads: {
    id: {
      title: 'Pengelola Iklan Video & Banner Toko',
      description:
        'Menampilkan status paket iklan toko dan mengunggah video iklan / gambar promo yang tampil di layar utama konsumen.',
    },
    zh: {
      title: '门店视频与横幅广告管理',
      description: '查看门店广告套餐状态，上传或设置显示在顾客首页的视频广告与促销横幅。',
    },
    en: {
      title: 'Store Video & Banner Ad Manager',
      description:
        'Shows your store ad package status and lets you upload promo videos & banners shown on customer screens.',
    },
    pt: {
      title: 'Gestor de Vídeos e Banners Publicitários',
      description:
        'Mostra o estado do pacote de anúncios da loja e permite carregar vídeos e banners exibidos no ecrã inicial dos clientes.',
    },
    ms: {
      title: 'Pengurus Iklan Video & Sepanduk Kedai',
      description:
        'Memaparkan status pakej iklan kedai serta memuat naik video iklan dan gambar promosi di skrin utama pelanggan.',
    },
  },
  staff_tab_customize: {
    id: {
      title: 'Kustomisasi Tema Latar Aplikasi',
      description:
        'Meninjau dan menyesuaikan nuansa warna pastel serta latar tematik Hari Besar Nasional Indonesia secara otomatis.',
    },
    zh: {
      title: '应用背景主题自定义',
      description: '预览与调整柔和粉彩风格以及印尼法定节假日自动主题背景。',
    },
    en: {
      title: 'App Background Theme Customization',
      description:
        'Preview and review soft pastel themes and automatic Indonesian national holiday backdrops.',
    },
    pt: {
      title: 'Personalização do Tema de Fundo',
      description:
        'Pré-visualize e ajuste os tons pastel suaves e os cenários temáticos automáticos de feriados.',
    },
    ms: {
      title: 'Penyesuaian Tema Latar Aplikasi',
      description:
        'Pratonton dan laraskan tona pastel lembut serta latar belakang bertema hari kebesaran secara automatik.',
    },
  },
  staff_add_product: {
    id: {
      title: 'Tambah Produk + Foto & AI Otomatis',
      description:
        'Membuka form input produk baru. Unggah foto produk maka AI otomatis membersihkan background menjadi studio putih bersih dan mengisi detail komposisi & anjuran usia.',
    },
    zh: {
      title: '新增商品 + AI修图与自动填表',
      description:
        '打开新增商品表单。上传商品照片后，AI自动去除杂乱背景并填充成分与适用年龄说明。',
    },
    en: {
      title: 'Add Product + Photo & Auto AI',
      description:
        'Opens the new product form. Upload a photo for automatic studio background cleanup and AI-filled specs, ingredients & age guidance.',
    },
    pt: {
      title: 'Adicionar Produto + Foto e IA Automática',
      description:
        'Abre o formulário de novo produto. Carregue uma foto para limpeza automática de fundo e preenchimento por IA de ingredientes e idade recomendada.',
    },
    ms: {
      title: 'Tambah Produk + Foto & AI Automatik',
      description:
        'Membuka borang produk baharu. Muat naik foto supaya AI membersihkan latar belakang dan mengisi komposisi serta cadangan umur.',
    },
  },
  staff_ai_helper: {
    id: {
      title: 'Bantuan AI Pengisi Deskripsi & Komposisi',
      description:
        'Cukup ketik Brand dan Nama Produk, klik "Bantuan AI", maka komposisi bahan, manfaat, anjuran usia, serta petunjuk pemakaian terisi otomatis.',
    },
    zh: {
      title: 'AI智能填写商品描述与成分',
      description:
        '只需输入品牌与商品名称并点击“AI助手”，系统自动填充成分配方、核心功效、适用年龄与使用说明。',
    },
    en: {
      title: 'AI Description & Ingredients Assistant',
      description:
        'Enter Brand and Product Name, tap "AI Assistant", and composition, benefits, age guide, and usage notes fill in automatically.',
    },
    pt: {
      title: 'Assistente IA de Descrição e Ingredientes',
      description:
        'Basta introduzir a Marca e o Nome do Produto e tocar em "Assistente IA" para preencher automaticamente composição, benefícios e idade.',
    },
    ms: {
      title: 'Bantuan AI Pengisi Huraian & Komposisi',
      description:
        'Cukup taip Jenama dan Nama Produk, klik "Bantuan AI", dan bahan, manfaat, cadangan umur serta cara guna diisi automatik.',
    },
  },
  staff_backup: {
    id: {
      title: 'Backup & Restore Data Lokal Toko',
      description:
        'Mengunduh salinan database katalog toko dalam format JSON atau memulihkan file backup jika diperlukan kapan saja.',
    },
    zh: {
      title: '门店本地数据备份与恢复',
      description: '随时将门店商品目录导出为JSON备份文件，或从备份文件恢复数据。',
    },
    en: {
      title: 'Store Local Data Backup & Restore',
      description:
        'Export a JSON backup copy of your store catalog or restore from a saved backup file anytime.',
    },
    pt: {
      title: 'Cópia de Segurança e Restauro Local',
      description:
        'Exporte uma cópia de segurança JSON do catálogo da loja ou restaure a partir de um ficheiro guardado a qualquer momento.',
    },
    ms: {
      title: 'Sandaran & Pulihkan Data Tempatan Kedai',
      description:
        'Muat turun salinan pangkalan data katalog kedai dalam format JSON atau pulihkan daripada fail sandaran pada bila-bila masa.',
    },
  },
  owner_kpi: {
    id: {
      title: 'Ringkasan Omset, Order & Penilaian',
      description:
        'Memantau total pemasukan toko, jumlah transaksi selesai, rata-rata nilai keranjang, serta indeks kepuasan pelanggan dalam periode terpilih.',
    },
    zh: {
      title: '营收、订单与满意度概览',
      description: '实时监控选定周期内的门店总营收、成交单数、客单价及顾客满意度评分。',
    },
    en: {
      title: 'Revenue, Orders & Rating Overview',
      description:
        'Track total store revenue, completed transactions, average basket size, and customer satisfaction for the selected period.',
    },
    pt: {
      title: 'Resumo de Faturação, Pedidos e Avaliação',
      description:
        'Acompanhe a receita total, pedidos concluídos, valor médio por compra e satisfação dos clientes no período selecionado.',
    },
    ms: {
      title: 'Ringkasan Hasil, Pesanan & Penilaian',
      description:
        'Pantau jumlah hasil kedai, transaksi selesai, purata nilai troli serta indeks kepuasan pelanggan dalam tempoh dipilih.',
    },
  },
  owner_sellout: {
    id: {
      title: 'Laporan Penjualan per Kategori & SKU',
      description:
        'Mengelompokkan omset berdasarkan kategori dan menampilkan rincian unit terjual per produk agar pemilik tahu barang apa yang paling laris.',
    },
    zh: {
      title: '按分类与单品销售报表',
      description: '按商品分类汇总销售额并列出各单品销量明细，帮助店主快速识别爆款商品。',
    },
    en: {
      title: 'Sell-Out Report by Category & SKU',
      description:
        'Breaks down revenue by category and units sold per SKU so owners immediately spot top-performing items.',
    },
    pt: {
      title: 'Relatório de Vendas por Categoria e SKU',
      description:
        'Agrupa a faturação por categoria e mostra unidades vendidas por artigo para identificar os produtos mais procurados.',
    },
    ms: {
      title: 'Laporan Jualan mengikut Kategori & SKU',
      description:
        'Mengelompokkan hasil mengikut kategori dan memaparkan jumlah unit terjual bagi setiap produk untuk mengenal pasti item terlaris.',
    },
  },
  owner_activity: {
    id: {
      title: 'Pantauan Minat & Pencarian Kosong Konsumen',
      description:
        'Menunjukkan produk yang paling sering dibandingkan oleh pelanggan serta kata kunci yang belum ada stoknya di toko sebagai panduan belanja barang baru.',
    },
    zh: {
      title: '顾客关注与缺货搜索洞察',
      description: '展示顾客最常对比的商品及店内尚未备货的搜索热词，助力精准进货。',
    },
    en: {
      title: 'Customer Interest & Zero-Result Searches',
      description:
        'Reveals the most AI-compared products and missing search queries so owners know what new stock to order.',
    },
    pt: {
      title: 'Interesse dos Clientes e Pesquisas Sem Resultado',
      description:
        'Mostra os produtos mais comparados por IA e os termos pesquisados sem stock para orientar novas compras.',
    },
    ms: {
      title: 'Pantauan Minat & Carian Kosong Pelanggan',
      description:
        'Menunjukkan produk paling kerap dibandingkan pelanggan serta kata kunci tiada stok sebagai panduan pembelian stok baharu.',
    },
  },
  owner_satisfaction: {
    id: {
      title: 'Rekapitulasi Penilaian Pelanggan',
      description:
        'Menampilkan persentase tiap tingkat kepuasan pelanggan dan daftar komentar/masukan terbaru untuk peningkatan kualitas pelayanan toko.',
    },
    zh: {
      title: '顾客满意度明细统计',
      description: '显示各满意度等级占比以及最新顾客留言，助力持续提升门店服务质量。',
    },
    en: {
      title: 'Customer Satisfaction Breakdown',
      description:
        'Displays percentage breakdown across all 5 rating levels plus recent customer feedback comments.',
    },
    pt: {
      title: 'Detalhe de Satisfação dos Clientes',
      description:
        'Apresenta a percentagem de cada nível de satisfação e os comentários mais recentes para melhorar o atendimento.',
    },
    ms: {
      title: 'Pecahan Penilaian Pelanggan',
      description:
        'Memaparkan peratusan setiap tahap kepuasan pelanggan dan senarai ulasan terkini bagi meningkatkan mutu perkhidmatan.',
    },
  },
  owner_product_report: {
    id: {
      title: 'Laporan Lengkap Stok & Performa Produk',
      description:
        'Menampilkan sisa stok, total terjual, jumlah perbandingan AI, harga, serta diskon seluruh produk toko dalam satu tabel laporan.',
    },
    zh: {
      title: '完整库存与商品绩效报表',
      description: '在一张表格中汇总全店商品的剩余库存、累计销量、AI对比次数、售价与折扣。',
    },
    en: {
      title: 'Complete Stock & Product Performance Report',
      description:
        'Shows remaining stock, units sold, AI comparison count, price, and discounts across all store items in one table.',
    },
    pt: {
      title: 'Relatório Completo de Stock e Desempenho',
      description:
        'Apresenta stock atual, unidades vendidas, comparações por IA, preços e descontos de todos os produtos da loja.',
    },
    ms: {
      title: 'Laporan Lengkap Stok & Prestasi Produk',
      description:
        'Memaparkan baki stok, jumlah terjual, kekerapan perbandingan AI, harga dan diskaun semua produk dalam satu jadual.',
    },
  },
  sales_register_store: {
    id: {
      title: 'Pendaftaran Toko oleh Sales & Persetujuan Pengembang',
      description:
        'Tim Sales mendaftarkan calon toko beserta pilihan paket langganan, paket iklan, serta bukti pembayaran. Pengembang tinggal menekan Accept agar akun toko langsung aktif.',
    },
    zh: {
      title: '销售提交门店注册与开发者审核',
      description:
        '销售团队为新门店填报订阅套餐、广告套餐与付款凭证，开发者点击确认即可立即激活门店账号。',
    },
    en: {
      title: 'Sales Store Registration & Developer Approval',
      description:
        'Sales reps submit new store registrations with plan selection, ad package, and payment proof. Developers approve with one click to activate.',
    },
    pt: {
      title: 'Registo de Loja por Vendas e Aprovação',
      description:
        'Os comerciais registam novas lojas com escolha de plano, pacote de anúncios e comprovativo. O programador aprova com um clique.',
    },
    ms: {
      title: 'Pendaftaran Kedai oleh Jualan & Kelulusan Pembangun',
      description:
        'Pasukan Jualan mendaftarkan kedai baharu berserta pakej langganan, pakej iklan dan bukti bayaran untuk diaktifkan oleh Pembangun.',
    },
  },
};

export const COMMON_DICT: Record<string, Record<AppLanguage, string>> = {
  // General & Brand
  'app.name': {
    id: 'Smart Baby Assistant',
    zh: 'Smart Baby Assistant 智能母婴助手',
    en: 'Smart Baby Assistant',
    pt: 'Smart Baby Assistant',
    ms: 'Smart Baby Assistant',
  },
  'app.shortName': {
    id: 'Smart Baby Assistant',
    zh: 'Smart Baby 智能母婴',
    en: 'Smart Baby Assistant',
    pt: 'Smart Baby Assistant',
    ms: 'Smart Baby Assistant',
  },
  'app.subtitleTag': {
    id: 'Asisten Cerdas & Kasir Perlengkapan Bayi',
    zh: '智能母婴导购与收银系统',
    en: 'Smart Baby Retail & AI Shopping Assistant',
    pt: 'Assistente Inteligente para Lojas de Bebé',
    ms: 'Pembantu Pintar & Juruwang Barangan Bayi',
  },
  'common.close': { id: 'Tutup', zh: '关闭', en: 'Close', pt: 'Fechar', ms: 'Tutup' },
  'common.cancel': { id: 'Batal', zh: '取消', en: 'Cancel', pt: 'Cancelar', ms: 'Batal' },
  'common.save': { id: 'Simpan', zh: '保存', en: 'Save', pt: 'Guardar', ms: 'Simpan' },
  'common.saving': { id: 'Menyimpan...', zh: '保存中...', en: 'Saving...', pt: 'A guardar...', ms: 'Menyimpan...' },
  'common.delete': { id: 'Hapus', zh: '删除', en: 'Delete', pt: 'Eliminar', ms: 'Padam' },
  'common.edit': { id: 'Edit', zh: '编辑', en: 'Edit', pt: 'Editar', ms: 'Edit' },
  'common.loading': { id: 'Memuat...', zh: '加载中...', en: 'Loading...', pt: 'A carregar...', ms: 'Memuatkan...' },
  'common.refresh': { id: 'Muat Ulang', zh: '刷新', en: 'Refresh', pt: 'Atualizar', ms: 'Muat Semula' },
  'common.back': { id: 'Kembali', zh: '返回', en: 'Back', pt: 'Voltar', ms: 'Kembali' },
  'common.search': { id: 'Cari', zh: '搜索', en: 'Search', pt: 'Pesquisar', ms: 'Cari' },
  'common.active': { id: 'Aktif', zh: '启用', en: 'Active', pt: 'Ativo', ms: 'Aktif' },
  'common.inactive': { id: 'Nonaktif', zh: '停用', en: 'Inactive', pt: 'Inativo', ms: 'Tidak Aktif' },
  'common.yes': { id: 'Ya', zh: '是', en: 'Yes', pt: 'Sim', ms: 'Ya' },
  'common.no': { id: 'Tidak', zh: '否', en: 'No', pt: 'Não', ms: 'Tidak' },
  'common.show': { id: 'Tampilkan', zh: '显示', en: 'Show', pt: 'Mostrar', ms: 'Papar' },
  'common.hide': { id: 'Sembunyikan', zh: '隐藏', en: 'Hide', pt: 'Ocultar', ms: 'Sembunyi' },
  'common.months': { id: 'Bulan', zh: '个月', en: 'Months', pt: 'Meses', ms: 'Bulan' },
  'common.monthUnit': { id: 'bulan', zh: '个月', en: 'months', pt: 'meses', ms: 'bulan' },
  'common.products': { id: 'produk', zh: '款商品', en: 'products', pt: 'produtos', ms: 'produk' },
  'common.items': { id: 'item', zh: '件', en: 'items', pt: 'itens', ms: 'item' },
  'common.stock': { id: 'Stok', zh: '库存', en: 'Stock', pt: 'Stock', ms: 'Stok' },
  'common.all': { id: 'Semua', zh: '全部', en: 'All', pt: 'Todos', ms: 'Semua' },
  'common.none': { id: 'Tanpa', zh: '无', en: 'None', pt: 'Nenhum', ms: 'Tiada' },
  'common.or': { id: 'atau', zh: '或', en: 'or', pt: 'ou', ms: 'atau' },
  'common.optional': { id: 'Opsional', zh: '选填', en: 'Optional', pt: 'Opcional', ms: 'Pilihan' },

  // Language Switcher
  'lang.selectLabel': {
    id: 'Pilih Bahasa Aplikasi',
    zh: '选择应用语言',
    en: 'Select App Language',
    pt: 'Selecionar Idioma da Aplicação',
    ms: 'Pilih Bahasa Aplikasi',
  },
  'lang.menuTitle': {
    id: 'Bahasa / Language',
    zh: '语言 / Language',
    en: 'Language',
    pt: 'Idioma / Language',
    ms: 'Bahasa / Language',
  },

  // Initial Login View
  'login.heroHeadline': {
    id: 'Masuk Toko',
    zh: '门店登录',
    en: 'Store Sign In',
    pt: 'Acesso à Loja',
    ms: 'Log Masuk Kedai',
  },
  'login.heroSub': {
    id: 'Asisten belanja perlengkapan bayi berteknologi AI',
    zh: 'AI智能母婴门店导购与管理助手',
    en: 'AI-powered baby retail & shopping assistant',
    pt: 'Assistente inteligente de compras para bebés com IA',
    ms: 'Pembantu beli-belah barangan bayi berkuasa AI',
  },
  'login.offlineNotice': {
    id: 'Anda sedang offline. Login akun membutuhkan koneksi internet yang stabil untuk memverifikasi ke server.',
    zh: '当前处于离线状态。账号登录需要稳定的网络连接以向服务器验证。',
    en: 'You are currently offline. Signing in requires a stable internet connection.',
    pt: 'Está atualmente offline. Iniciar sessão requer ligação estável à internet.',
    ms: 'Anda sedang luar talian. Log masuk memerlukan sambungan internet yang stabil.',
  },
  'login.userIdLabel': {
    id: 'User ID',
    zh: '账号 ID / User ID',
    en: 'User ID',
    pt: 'ID de Utilizador',
    ms: 'ID Pengguna',
  },
  'login.userIdPlaceholder': {
    id: 'Masukkan User ID Anda',
    zh: '请输入您的 User ID',
    en: 'Enter your User ID',
    pt: 'Introduza o seu ID de Utilizador',
    ms: 'Masukkan ID Pengguna anda',
  },
  'login.passwordLabel': {
    id: 'Password',
    zh: '登录密码',
    en: 'Password',
    pt: 'Palavra-passe',
    ms: 'Kata Laluan',
  },
  'login.passwordPlaceholder': {
    id: 'Masukkan Password Anda',
    zh: '请输入您的密码',
    en: 'Enter your password',
    pt: 'Introduza a sua palavra-passe',
    ms: 'Masukkan kata laluan anda',
  },
  'login.showPassword': {
    id: 'Tampilkan password',
    zh: '显示密码',
    en: 'Show password',
    pt: 'Mostrar palavra-passe',
    ms: 'Papar kata laluan',
  },
  'login.hidePassword': {
    id: 'Sembunyikan password',
    zh: '隐藏密码',
    en: 'Hide password',
    pt: 'Ocultar palavra-passe',
    ms: 'Sembunyi kata laluan',
  },
  'login.submitBtn': {
    id: 'Masuk',
    zh: '登录',
    en: 'Sign In',
    pt: 'Entrar',
    ms: 'Masuk',
  },
  'login.verifying': {
    id: 'Memverifikasi...',
    zh: '正在验证...',
    en: 'Verifying...',
    pt: 'A verificar...',
    ms: 'Mengesahkan...',
  },
  'login.trialBtn': {
    id: 'Trial Account',
    zh: '试用账号 Trial Account',
    en: 'Trial Account',
    pt: 'Conta Trial',
    ms: 'Akaun Percubaan',
  },
  'login.trialLoading': {
    id: 'Membuka Trial...',
    zh: '正在开启试用...',
    en: 'Opening Trial...',
    pt: 'A abrir Trial...',
    ms: 'Membuka Percubaan...',
  },
  'login.footerHint': {
    id: 'Masuk dengan akun Toko, Sales, atau klik Trial Account untuk simulasi 30 menit.',
    zh: '使用门店账号、销售账号登录，或点击试用账号体验30分钟免费模拟。',
    en: 'Sign in with your Store or Sales account, or tap Trial Account for a 30-minute simulation.',
    pt: 'Entre com conta de Loja, Vendas ou toque em Conta Trial para simulação de 30 minutos.',
    ms: 'Log masuk dengan akaun Kedai, Jualan atau klik Akaun Percubaan untuk simulasi 30 minit.',
  },
  'login.errMissingCreds': {
    id: 'Silakan masukkan User ID dan Password.',
    zh: '请输入账号 ID 和密码。',
    en: 'Please enter both User ID and Password.',
    pt: 'Por favor, introduza o ID de Utilizador e a Palavra-passe.',
    ms: 'Sila masukkan ID Pengguna dan Kata Laluan.',
  },
  'login.errOffline': {
    id: 'Tidak dapat login saat offline. Periksa koneksi internet Anda lalu coba lagi.',
    zh: '离线时无法登录，请检查网络连接后重试。',
    en: 'Unable to sign in while offline. Check your internet connection and try again.',
    pt: 'Não é possível iniciar sessão offline. Verifique a ligação à internet e tente novamente.',
    ms: 'Tidak dapat log masuk semasa luar talian. Semak sambungan internet dan cuba lagi.',
  },
  'login.errInvalidCreds': {
    id: 'User ID atau Password tidak sesuai. Periksa kembali atau hubungi Pengembang.',
    zh: '账号 ID 或密码不正确，请核对后重试或联系开发者。',
    en: 'Incorrect User ID or Password. Please double-check or contact the Developer.',
    pt: 'ID de Utilizador ou Palavra-passe incorretos. Verifique ou contacte o Programador.',
    ms: 'ID Pengguna atau Kata Laluan tidak sepadan. Semak semula atau hubungi Pembangun.',
  },
  'login.errTrialStart': {
    id: 'Gagal memulai Trial Account. Coba lagi.',
    zh: '启动试用账号失败，请重试。',
    en: 'Failed to start Trial Account. Please try again.',
    pt: 'Falha ao iniciar Conta Trial. Tente novamente.',
    ms: 'Gagal memulakan Akaun Percubaan. Sila cuba lagi.',
  },
  'login.errGeneric': {
    id: 'Terjadi kesalahan saat masuk. Coba lagi.',
    zh: '登录时发生错误，请重试。',
    en: 'An error occurred while signing in. Please try again.',
    pt: 'Ocorreu um erro ao iniciar sessão. Tente novamente.',
    ms: 'Ralat berlaku semasa log masuk. Cuba lagi.',
  },

  // App Shell & Navigation
  'app.barcodeLoading': {
    id: 'Menyiapkan Katalog Toko...',
    zh: '正在加载门店商品目录...',
    en: 'Loading Store Catalog...',
    pt: 'A carregar o Catálogo da Loja...',
    ms: 'Menyediakan Katalog Kedai...',
  },
  'app.barcodeSub': {
    id: 'Menghubungkan ke data produk & stok toko terkini',
    zh: '正在同步最新商品信息与门店库存',
    en: 'Syncing the latest store products & stock',
    pt: 'A sincronizar produtos e stock atualizados',
    ms: 'Menghubungkan ke data produk & stok terkini',
  },
  'app.barcodeErrorTitle': {
    id: 'Tautan Toko Tidak Valid',
    zh: '门店链接无效',
    en: 'Invalid Store Link',
    pt: 'Link da Loja Inválido',
    ms: 'Pautan Kedai Tidak Sah',
  },
  'app.barcodeRetry': {
    id: 'Masuk Sebagai Toko / Login',
    zh: '前往门店登录',
    en: 'Go to Store Sign In',
    pt: 'Ir para Login da Loja',
    ms: 'Log Masuk Sebagai Kedai',
  },
  'app.offlineBanner': {
    id: 'Koneksi internet terputus (Mode Offline) · Katalog tersimpan tetap dapat dilihat; checkout & pembaruan realtime menunggu koneksi kembali.',
    zh: '网络连接已断开（离线模式）· 已缓存目录仍可浏览；下单结账与实时更新将在联网后继续。',
    en: 'Internet disconnected (Offline Mode) · Saved catalog stays viewable; checkout & live sync resume when online.',
    pt: 'Sem ligação à internet (Modo Offline) · O catálogo guardado continua visível; pedidos e sincronização retomam ao ligar.',
    ms: 'Sambungan internet terputus (Mod Luar Talian) · Katalog tersimpan kekal boleh dilihat; checkout & kemas kini masa nyata menunggu sambungan.',
  },
  'app.trialBadgeLabel': {
    id: 'TRIAL',
    zh: '试用中',
    en: 'TRIAL',
    pt: 'TRIAL',
    ms: 'PERCUBAAN',
  },
  'app.trialExpiredNotice': {
    id: 'Waktu simulasi Trial Account 30 menit telah berakhir. Data kembali bersih — Anda dapat mencoba Trial kembali atau masuk dengan akun toko.',
    zh: '30分钟试用模拟已结束，数据已自动重置——您可以再次试用或使用正式门店账号登录。',
    en: 'Your 30-minute Trial simulation has ended. Data has been reset — try again or sign in with a store account.',
    pt: 'A simulação Trial de 30 minutos terminou. Os dados foram repostos — experimente novamente ou entre com uma conta de loja.',
    ms: 'Tempoh simulasi Akaun Percubaan 30 minit telah tamat. Data ditetapkan semula — cuba lagi atau log masuk dengan akaun kedai.',
  },
  'app.demoBanner': {
    id: 'Toko Sedang Melihat Pratinjau Aplikasi (Data produk Anda aman tersimpan)',
    zh: '当前正在预览应用界面（您的门店商品数据已安全保存）',
    en: 'Store Preview Mode (Your product data is safely stored)',
    pt: 'Modo de Pré-visualização da Loja (Os seus dados estão protegidos)',
    ms: 'Sedang Melihat Pratonton Aplikasi (Data produk anda selamat tersimpan)',
  },
  'app.headerShopBtn': {
    id: 'Belanja',
    zh: '去购物',
    en: 'Shop',
    pt: 'Comprar',
    ms: 'Belanja',
  },
  'app.headerAdminTooltip': {
    id: 'Portal Pengembang / Keluar',
    zh: '开发者后台 / 退出',
    en: 'Developer Portal / Sign Out',
    pt: 'Portal Programador / Sair',
    ms: 'Portal Pembangun / Log Keluar',
  },
  'app.headerLogoutTooltip': {
    id: 'Keluar Akun Toko',
    zh: '退出当前门店账号',
    en: 'Sign Out Store Account',
    pt: 'Terminar Sessão da Loja',
    ms: 'Log Keluar Akaun Kedai',
  },
  'app.navHome': { id: 'Beranda', zh: '首页', en: 'Home', pt: 'Início', ms: 'Utama' },
  'app.navCatalog': { id: 'Katalog', zh: '目录', en: 'Catalog', pt: 'Catálogo', ms: 'Katalog' },
  'app.navCompare': { id: 'Pencarian AI', zh: 'AI对比', en: 'AI Compare', pt: 'IA Comparar', ms: 'Carian AI' },
  'app.navRating': { id: 'Penilaian', zh: '评价', en: 'Rating', pt: 'Avaliação', ms: 'Penilaian' },
  'app.navStaff': { id: 'Pegawai', zh: '员工后台', en: 'Staff', pt: 'Equipa', ms: 'Kakitangan' },
  'app.adContextStore': { id: 'Iklan Toko', zh: '门店广告', en: 'Store Ad', pt: 'Anúncio da Loja', ms: 'Iklan Kedai' },
  'app.adContextDev': { id: 'Iklan Partner', zh: '合作品牌广告', en: 'Partner Ad', pt: 'Anúncio Parceiro', ms: 'Iklan Rakan' },
  'app.postOrderWaitTitle': {
    id: 'Mohon Tunggu Sebentar ya Ayah Bunda',
    zh: '请爸爸妈妈稍等片刻哦',
    en: 'Please Wait a Moment, Mom & Dad',
    pt: 'Aguarde um Momento, Mamã e Papá',
    ms: 'Sila Tunggu Sebentar ya Ibu Bapa',
  },
  'app.postOrderWaitSubtitle': {
    id: 'Pesanan Anda sedang dipersiapkan oleh pegawai toko...',
    zh: '门店员工正在为您精心准备订单...',
    en: 'Our store staff is preparing your order right now...',
    pt: 'A equipa da loja está a preparar o seu pedido...',
    ms: 'Pesanan anda sedang disediakan oleh kakitangan kedai...',
  },
  'app.postOrderNumber': {
    id: 'No. Order: {{id}}',
    zh: '订单号：{{id}}',
    en: 'Order No.: {{id}}',
    pt: 'Pedido N.º: {{id}}',
    ms: 'No. Pesanan: {{id}}',
  },
  'app.postOrderWaitNote': {
    id: 'Anda boleh melanjutkan melihat katalog sambil menunggu pesanan disiapkan, atau lihat kembali struk di kasir.',
    zh: '您可以在等待备货期间继续浏览商品目录，或在收银台查看小票详情。',
    en: 'Feel free to keep browsing our catalog while we prepare your order, or present your receipt at checkout.',
    pt: 'Pode continuar a explorar o catálogo enquanto preparamos o seu pedido, ou dirigir-se ao balcão.',
    ms: 'Anda boleh terus melihat katalog sementara pesanan disediakan, atau semak resit di kaunter.',
  },
  'app.postOrderContinue': {
    id: 'Lanjut Lihat Katalog',
    zh: '继续浏览目录',
    en: 'Browse Catalog',
    pt: 'Ver Catálogo',
    ms: 'Terus Lihat Katalog',
  },
  'app.postOrderDoneTitle': {
    id: 'Pesanan Siap & Selesai!',
    zh: '订单已备齐完成！',
    en: 'Your Order is Ready!',
    pt: 'Pedido Pronto e Concluído!',
    ms: 'Pesanan Sedia & Selesai!',
  },
  'app.postOrderDoneSubtitle': {
    id: 'Terima kasih telah berbelanja di {{store}}.',
    zh: '感谢您在 {{store}} 购物。',
    en: 'Thank you for shopping at {{store}}.',
    pt: 'Obrigado por comprar em {{store}}.',
    ms: 'Terima kasih kerana membeli-belah di {{store}}.',
  },
  'app.postOrderDoneAsk': {
    id: 'Bagaimana pengalaman belanja & layanan asisten bayi kami hari ini?',
    zh: '今天您的购物与智能母婴导购体验如何？欢迎给我们评分！',
    en: 'How was your shopping & Smart Baby Assistant experience today?',
    pt: 'Como foi a sua experiência de compra hoje com o nosso assistente?',
    ms: 'Bagaimana pengalaman membeli-belah & pembantu bayi kami hari ini?',
  },
  'app.postOrderRateBtn': {
    id: 'Beri Penilaian Sekarang',
    zh: '立即给予评价',
    en: 'Rate Us Now',
    pt: 'Avaliar Agora',
    ms: 'Beri Penilaian Sekarang',
  },

  // Landing View
  'landing.subtitle': {
    id: 'Asisten Perbandingan & Rekomendasi Produk Bayi',
    zh: '智能母婴商品对比与导购推荐助手',
    en: 'AI Baby Product Comparison & Shopping Guide',
    pt: 'Assistente de Comparação e Recomendação Infantil',
    ms: 'Pembantu Perbandingan & Cadangan Produk Bayi',
  },
  'landing.greetingCustomer': {
    id: 'Hallo Ayah Bunda!',
    zh: '爸爸妈妈好！',
    en: 'Hello Mom & Dad!',
    pt: 'Olá Mamã e Papá!',
    ms: 'Hai Ibu & Ayah!',
  },
  'landing.greetingWelcome': {
    id: 'Selamat Datang di {{store}}!',
    zh: '欢迎光临 {{store}}！',
    en: 'Welcome to {{store}}!',
    pt: 'Bem-vindos à {{store}}!',
    ms: 'Selamat Datang ke {{store}}!',
  },
  'landing.heroDescCustomer': {
    id: 'Biar kami bantu temukan perlengkapan si kecil yang paling tepat. Pilih hingga 3 produk di katalog, lalu lihat perbandingan bahan, keamanan, & rekomendasi terbaik.',
    zh: '让我们帮您挑选最适合宝宝的用品。在目录中勾选最多3款商品，即可获取成分、安全性与最佳性价比推荐。',
    en: 'Let us help you find the best essentials for your little one. Pick up to 3 items from the catalog for instant ingredient, safety & value comparisons.',
    pt: 'Ajudamos a encontrar os melhores artigos para o seu bebé. Escolha até 3 produtos para comparar ingredientes, segurança e qualidade.',
    ms: 'Biar kami bantu cari kelengkapan si manja yang paling sesuai. Pilih hingga 3 produk untuk perbandingan bahan, keselamatan & cadangan terbaik.',
  },
  'landing.heroDescStore': {
    id: 'Membantu Ayah Bunda memilih produk bayi terbaik lewat katalog cerdas, perbandingan produk transparan, dan informasi komposisi yang akurat.',
    zh: '通过智能商品目录、透明化多品对比与权威成分解读，贴心帮助爸爸妈妈挑选优质母婴产品。',
    en: 'Helping parents pick the finest baby essentials through an intelligent catalog, transparent comparisons, and verified ingredient info.',
    pt: 'Ajudamos os pais a escolher os melhores produtos para bebés com catálogo inteligente, comparações claras e informação fiável.',
    ms: 'Membantu ibu bapa memilih produk bayi terbaik melalui katalog pintar, perbandingan telus dan maklumat komposisi yang tepat.',
  },
  'landing.blockedNotice': {
    id: 'Mode belanja konsumen sementara nonaktif karena paket langganan toko belum aktif atau masa berlangganannya telah habis. Hubungi pemilik toko / Pengembang untuk mengaktifkan paket.',
    zh: '因门店订阅套餐未激活或已到期，顾客购物模式暂时停用。请联系店主或开发者续费开启。',
    en: 'Consumer shopping mode is paused because the store subscription is inactive or expired. Please contact the owner or developer.',
    pt: 'O modo de compra está temporariamente suspenso porque o plano da loja expirou ou está inativo. Contacte o proprietário.',
    ms: 'Mod belanja pelanggan dinyahaktifkan sementara kerana pakej langganan kedai belum aktif atau telah tamat.',
  },
  'landing.shopBtn': {
    id: 'Mulai Belanja',
    zh: '开始购物',
    en: 'Start Shopping',
    pt: 'Começar a Comprar',
    ms: 'Mula Membeli-belah',
  },
  'landing.shopBtnRole': {
    id: 'Konsumen',
    zh: '顾客模式',
    en: 'Customer',
    pt: 'Cliente',
    ms: 'Pelanggan',
  },
  'landing.priorityOrderBtn': {
    id: 'Orderan Prioritas',
    zh: '优先订单（远程下单）',
    en: 'Priority Order',
    pt: 'Pedido Prioritário',
    ms: 'Pesanan Keutamaan',
  },
  'landing.priorityOrderSub': {
    id: 'Pelanggan Jarak Jauh',
    zh: '线上远程选购 · 到店优先取货',
    en: 'Remote Shoppers',
    pt: 'Clientes à Distância',
    ms: 'Pelanggan Jarak Jauh',
  },
  'landing.priorityLocked': {
    id: 'Terkunci Trial',
    zh: '试用已锁定',
    en: 'Trial Locked',
    pt: 'Trial Bloqueado',
    ms: 'Dikunci Trial',
  },
  'landing.staffBtn': {
    id: 'Menu Pegawai & Owner',
    zh: '员工与店主后台',
    en: 'Staff & Owner Menu',
    pt: 'Menu Equipa e Proprietário',
    ms: 'Menu Kakitangan & Pemilik',
  },
  'landing.feature1Title': {
    id: 'Perbandingan Akurat',
    zh: '精准多品对比',
    en: 'Accurate Comparison',
    pt: 'Comparação Precisa',
    ms: 'Perbandingan Tepat',
  },
  'landing.feature1Desc': {
    id: 'Lihat kelebihan, kekurangan, serta nilai terbaik untuk si kecil',
    zh: '直观对比优缺点与性价比，轻松为宝宝做出明智选择',
    en: 'Compare pros, cons, and the best overall value for your little one',
    pt: 'Veja vantagens, desvantagens e o melhor valor para o seu bebé',
    ms: 'Lihat kelebihan, kekurangan serta nilai terbaik untuk si manja',
  },
  'landing.feature2Title': {
    id: 'Rekomendasi Cerdas',
    zh: 'AI 智能推荐',
    en: 'Smart Recommendations',
    pt: 'Recomendações Inteligentes',
    ms: 'Cadangan Pintar',
  },
  'landing.feature2Desc': {
    id: 'Disesuaikan dengan kebutuhan & anggaran Ayah Bunda',
    zh: '根据宝宝需求与家庭预算精准匹配优选好物',
    en: 'Tailored to your baby’s needs and your family budget',
    pt: 'Adaptado às necessidades do bebé e ao seu orçamento',
    ms: 'Disesuaikan dengan keperluan & bajet ibu bapa',
  },
  'landing.feature3Title': {
    id: 'Kandungan & Keamanan',
    zh: '成分与安全解析',
    en: 'Ingredients & Safety',
    pt: 'Ingredientes e Segurança',
    ms: 'Kandungan & Keselamatan',
  },
  'landing.feature3Desc': {
    id: 'Data bahan, spesifikasi, & usia pemakaian terverifikasi resmi',
    zh: '核对官方成分配方、规格参数与适用月龄，让育儿更安心',
    en: 'Verified ingredient profiles, specs, and age guidelines',
    pt: 'Composição, especificações e idade recomendada verificadas',
    ms: 'Data bahan, spesifikasi & cadangan umur yang disahkan',
  },
  'landing.priorityLockedMsg': {
    id: 'Orderan Prioritas Pelanggan Jarak Jauh terkunci pada mode Trial Account. Fitur ini terbuka penuh saat toko berlangganan paket aktif.',
    zh: '远程顾客优先订单在试用模式中已锁定。门店开通正式订阅套餐后将完整解锁。',
    en: 'Priority Orders for remote customers are locked in Trial mode and unlocked with an active store subscription.',
    pt: 'Os Pedidos Prioritários estão bloqueados no modo Trial e ficam disponíveis com uma subscrição ativa.',
    ms: 'Pesanan Keutamaan dikunci dalam mod Trial dan dibuka penuh apabila kedai melanggan pakej aktif.',
  },
  'landing.priorityBlockedMsg': {
    id: 'Tautan Orderan Prioritas tidak tersedia saat masa langganan toko belum aktif.',
    zh: '门店套餐未激活，无法生成优先订单链接。',
    en: 'Priority Order link is unavailable while the store subscription is inactive.',
    pt: 'O link de Pedido Prioritário está indisponível com a subscrição inativa.',
    ms: 'Pautan Pesanan Keutamaan tidak tersedia apabila langganan kedai belum aktif.',
  },
  'landing.priorityModalTitle': {
    id: 'Orderan Prioritas · Pelanggan Jarak Jauh',
    zh: '优先订单 · 远程顾客专属码',
    en: 'Priority Order · Remote Customers',
    pt: 'Pedido Prioritário · Clientes à Distância',
    ms: 'Pesanan Keutamaan · Pelanggan Jarak Jauh',
  },
  'landing.priorityModalSub': {
    id: 'Bagikan Barcode atau Tautan khusus ini ke WhatsApp, Instagram, atau stiker meja kasir toko',
    zh: '可将下方专属二维码或链接分享至微信、WhatsApp、Instagram或门店收银台',
    en: 'Share this dedicated QR Barcode or link via WhatsApp, Instagram, or on your checkout counter',
    pt: 'Partilhe este Código QR ou link no WhatsApp, Instagram ou balcão da loja',
    ms: 'Kongsi Kod Bar QR atau pautan khas ini ke WhatsApp, Instagram atau kaunter juruwang',
  },
  'landing.priorityScanDesc': {
    id: 'Saat pelanggan scan barcode atau membuka tautan ini dari mana saja, mereka langsung masuk ke halaman belanja toko dan pesanan yang masuk ke pegawai ditandai Prioritas (Jarak Jauh).',
    zh: '顾客随时随地扫码或打开链接即可直接浏览门店商品并下单，员工端会自动标记为“优先订单（远程顾客）”。',
    en: 'When shoppers scan or open this link from anywhere, they jump straight into your store catalog and orders arrive marked Priority.',
    pt: 'Quando o cliente lê o QR ou abre o link de qualquer lugar, acede direto à loja e o pedido entra marcado como Prioritário.',
    ms: 'Apabila pelanggan mengimbas kod bar atau membuka pautan ini, mereka terus ke halaman kedai dan pesanan ditandakan sebagai Keutamaan.',
  },
  'landing.priorityLinkLabel': {
    id: 'Tautan Khusus Orderan Prioritas Toko',
    zh: '门店优先订单专属链接',
    en: 'Store Priority Order Link',
    pt: 'Link Exclusivo de Pedido Prioritário',
    ms: 'Pautan Khas Pesanan Keutamaan Kedai',
  },
  'landing.priorityCopied': { id: 'Tautan Tersalin!', zh: '链接已复制！', en: 'Link Copied!', pt: 'Link Copiado!', ms: 'Pautan Disalin!' },
  'landing.priorityCopyBtn': { id: 'Salin Tautan', zh: '复制链接', en: 'Copy Link', pt: 'Copiar Link', ms: 'Salin Pautan' },
  'landing.priorityDownloadBtn': {
    id: 'Unduh Barcode PNG',
    zh: '下载二维码 PNG',
    en: 'Download Barcode PNG',
    pt: 'Transferir QR PNG',
    ms: 'Muat Turun Kod Bar PNG',
  },
  'landing.priorityDownloadSuccess': {
    id: 'Kartu Barcode PNG berhasil diunduh.',
    zh: '二维码海报 PNG 下载成功。',
    en: 'Barcode card PNG downloaded successfully.',
    pt: 'Cartão QR PNG transferido com sucesso.',
    ms: 'Kad Kod Bar PNG berjaya dimuat turun.',
  },
  'landing.priorityCanvasStore': {
    id: 'ORDERAN PRIORITAS · PELANGGAN JARAK JAUH',
    zh: '优先订单 · 远程顾客专属下单码',
    en: 'PRIORITY ORDER · REMOTE CUSTOMERS',
    pt: 'PEDIDO PRIORITÁRIO · CLIENTES À DISTÂNCIA',
    ms: 'PESANAN KEUTAMAAN · PELANGGAN JARAK JAUH',
  },
  'landing.priorityCanvasFooter': {
    id: 'Scan dari rumah · Pesanan otomatis masuk daftar prioritas toko',
    zh: '居家扫码下单 · 门店自动优先备货处理',
    en: 'Scan from home · Orders automatically enter store priority queue',
    pt: 'Leia em casa · O pedido entra na fila prioritária da loja',
    ms: 'Imbas dari rumah · Pesanan terus masuk senarai keutamaan kedai',
  },

  // Ads & Video Interstitial & App Update & PWA & Error Boundary
  'ad.interstitialSponsored': {
    id: 'Sponsor Resmi',
    zh: '官方赞助广告',
    en: 'Official Sponsor',
    pt: 'Patrocinador Oficial',
    ms: 'Penaja Rasmi',
  },
  'ad.interstitialTitle': {
    id: 'Info Promo & Sponsor Pilihan',
    zh: '精选优惠与赞助信息',
    en: 'Featured Promo & Sponsor Info',
    pt: 'Promoção e Patrocínio em Destaque',
    ms: 'Info Promosi & Penaja Pilihan',
  },
  'ad.skipWait': {
    id: 'Tunggu {{s}} detik untuk Skip',
    zh: '请等待 {{s}} 秒后跳过',
    en: 'Wait {{s}}s to Skip',
    pt: 'Aguarde {{s}}s para Saltar',
    ms: 'Tunggu {{s}} saat untuk Langkau',
  },
  'ad.skipNow': {
    id: 'Skip Iklan',
    zh: '跳过广告',
    en: 'Skip Ad',
    pt: 'Saltar Anúncio',
    ms: 'Langkau Iklan',
  },
  'ad.tapToContinue': {
    id: 'Video selesai atau tekan Skip Iklan di pojok kanan atas untuk lanjut belanja.',
    zh: '视频播放中，您可等待播放结束或点击右上角“跳过广告”继续购物。',
    en: 'Tap Skip Ad in the top right after countdown or wait for the video to finish.',
    pt: 'Toque em Saltar Anúncio no topo direito após a contagem ou aguarde o fim do vídeo.',
    ms: 'Tekan Langkau Iklan di bucu kanan atas atau tunggu video tamat untuk terus membeli-belah.',
  },
  'ad.bannerTag': {
    id: 'Promo Toko',
    zh: '门店促销',
    en: 'Store Promo',
    pt: 'Promoção da Loja',
    ms: 'Promosi Kedai',
  },
  'ad.videoBarTag': {
    id: 'Video Promo',
    zh: '推广视频',
    en: 'Promo Video',
    pt: 'Vídeo Promocional',
    ms: 'Video Promosi',
  },
  'ad.videoBarClose': {
    id: 'Tutup video iklan',
    zh: '关闭广告视频',
    en: 'Close video ad',
    pt: 'Fechar vídeo publicitário',
    ms: 'Tutup iklan video',
  },
  'update.badge': {
    id: 'Pembaruan Aplikasi Tersedia',
    zh: '发现新版本更新',
    en: 'App Update Available',
    pt: 'Atualização Disponível',
    ms: 'Kemas Kini Aplikasi Tersedia',
  },
  'update.title': {
    id: 'Versi Baru v{{version}} Tersedia!',
    zh: '全新版本 v{{version}} 已发布！',
    en: 'New Version v{{version}} Available!',
    pt: 'Nova Versão v{{version}} Disponível!',
    ms: 'Versi Baharu v{{version}} Tersedia!',
  },
  'update.current': {
    id: 'Versi terpasang saat ini: v{{current}} (Build {{code}})',
    zh: '当前已安装版本：v{{current}}（内部版本号 {{code}}）',
    en: 'Currently installed: v{{current}} (Build {{code}})',
    pt: 'Versão instalada: v{{current}} (Build {{code}})',
    ms: 'Versi terpasang sekarang: v{{current}} (Build {{code}})',
  },
  'update.notesTitle': {
    id: 'Catatan Pembaruan:',
    zh: '更新日志：',
    en: 'Release Notes:',
    pt: 'Notas de Lançamento:',
    ms: 'Nota Kemas Kini:',
  },
  'update.forceNote': {
    id: 'Pembaruan ini wajib dipasang untuk kelancaran koneksi dan fitur aplikasi terbaru.',
    zh: '此更新为必需版本，安装后可确保功能完整与稳定连接。',
    en: 'This mandatory update is required for smooth connectivity and the latest features.',
    pt: 'Esta atualização obrigatória é necessária para garantir todas as funcionalidades e ligação estável.',
    ms: 'Kemas kini ini wajib dipasang bagi kelancaran sambungan dan ciri terkini aplikasi.',
  },
  'update.laterBtn': {
    id: 'Nanti Saja',
    zh: '稍后提醒',
    en: 'Later',
    pt: 'Mais Tarde',
    ms: 'Nanti Sahaja',
  },
  'update.updateBtn': {
    id: 'Update Sekarang',
    zh: '立即更新',
    en: 'Update Now',
    pt: 'Atualizar Agora',
    ms: 'Kemas Kini Sekarang',
  },
  'pwa.installBtn': {
    id: 'Pasang Aplikasi',
    zh: '安装应用',
    en: 'Install App',
    pt: 'Instalar App',
    ms: 'Pasang Aplikasi',
  },
  'pwa.iosGuideTitle': {
    id: 'Pasang di iPhone / iPad',
    zh: '在 iPhone / iPad 上安装',
    en: 'Install on iPhone / iPad',
    pt: 'Instalar no iPhone / iPad',
    ms: 'Pasang di iPhone / iPad',
  },
  'pwa.iosGuideBody': {
    id: 'Ketuk tombol Bagikan (Share) di browser Safari lalu pilih "Tambah ke Layar Utama" (Add to Home Screen).',
    zh: '在 Safari 浏览器点击“分享”图标，然后选择“添加到主屏幕”。',
    en: 'Tap Share in Safari, then choose "Add to Home Screen".',
    pt: 'Toque em Partilhar no Safari e selecione "Adicionar ao ecrã principal".',
    ms: 'Ketik butang Kongsi (Share) dalam pelayar Safari kemudian pilih "Tambah ke Skrin Utama".',
  },
  'errorBoundary.title': {
    id: 'Terjadi Gangguan Tampilan',
    zh: '页面显示遇到意外异常',
    en: 'Something Went Wrong',
    pt: 'Ocorreu um Erro de Apresentação',
    ms: 'Berlaku Gangguan Paparan',
  },
  'errorBoundary.desc': {
    id: 'Aplikasi mengalami kesalahan tak terduga. Jangan khawatir, data toko Anda tetap aman tersimpan.',
    zh: '应用遇到了意外错误，不用担心，您的门店数据仍安全保存。',
    en: 'An unexpected display error occurred. Don’t worry, your store data remains safely stored.',
    pt: 'Ocorreu um erro inesperado. Não se preocupe, os dados da sua loja continuam protegidos.',
    ms: 'Aplikasi mengalami ralat yang tidak dijangka. Jangan risau, data kedai anda masih selamat.',
  },
  'errorBoundary.reloadBtn': {
    id: 'Muat Ulang Halaman',
    zh: '重新加载页面',
    en: 'Reload Page',
    pt: 'Recarregar Página',
    ms: 'Muat Semula Halaman',
  },
};
