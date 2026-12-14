import type { AppLanguage } from '../types';

export const CONSUMER_DICT: Record<string, Record<AppLanguage, string>> = {
  'catalog.title': {
    id: 'Katalog Produk Toko', en: 'Store Product Catalog', de: 'Produktkatalog', vi: 'Danh mục sản phẩm', tl: 'Katalogo ng Produkto',
    ko: '매장 상품 카탈로그', ja: '店舗商品カタログ', ar: 'كتالوج منتجات المتجر', zh: '门店商品目录', pt: 'Catálogo de Produtos da Loja', ms: 'Katalog Produk Kedai',
  },
  'catalog.subtitle': {
    id: 'Cari produk berdasarkan nama, merek, atau kategori, lalu tambahkan ke keranjang belanja Anda.',
    en: 'Search products by name, brand, or category, and add items to your cart.',
    de: 'Suchen Sie nach Name, Marke oder Kategorie und legen Sie Artikel in den Warenkorb.',
    vi: 'Tìm sản phẩm theo tên, thương hiệu hoặc danh mục rồi thêm vào giỏ hàng.',
    tl: 'Maghanap ng produkto ayon sa pangalan, tatak, o kategorya at idagdag sa cart.',
    ko: '상품명, 브랜드, 카테고리별로 검색해 장바구니에 담아보세요.',
    ja: '商品名・ブランド・カテゴリーから検索してカートに追加できます。',
    ar: 'ابحث عن المنتجات حسب الاسم أو العلامة التجارية أو الفئة وأضفها إلى سلتك.',
    zh: '按名称、品牌或分类搜索商品，并加入购物车下单。',
    pt: 'Pesquise produtos por nome, marca ou categoria e adicione ao carrinho.',
    ms: 'Cari produk mengikut nama, jenama atau kategori, lalu tambah ke troli belanja anda.',
  },
  'catalog.searchPlaceholder': {
    id: 'Cari nama produk, merek, kode barang, atau kategori...',
    en: 'Search product name, brand, code, or category...',
    de: 'Produktname, Marke, Code oder Kategorie suchen...',
    vi: 'Tìm tên sản phẩm, thương hiệu, mã hoặc danh mục...',
    tl: 'Maghanap ng produkto, tatak, code, o kategorya...',
    ko: '상품명, 브랜드, 상품 코드, 카테고리 검색...',
    ja: '商品名・ブランド・コード・カテゴリーを検索...',
    ar: 'ابحث عن اسم المنتج أو العلامة أو الرمز أو الفئة...',
    zh: '搜索商品名称、品牌、条码或分类...',
    pt: 'Pesquisar nome do produto, marca, código ou categoria...',
    ms: 'Cari nama produk, jenama, kod barang atau kategori...',
  },
  'catalog.clearSearch': {
    id: 'Hapus pencarian', en: 'Clear search', de: 'Suche löschen', vi: 'Xóa tìm kiếm', tl: 'I-clear ang paghahanap',
    ko: '검색 지우기', ja: '検索をクリア', ar: 'مسح البحث', zh: '清除搜索', pt: 'Limpar pesquisa', ms: 'Kosongkan carian',
  },
  'catalog.searchBtn': {
    id: 'Cari', en: 'Search', de: 'Suchen', vi: 'Tìm', tl: 'Hanapin',
    ko: '검색', ja: '検索', ar: 'بحث', zh: '搜索', pt: 'Pesquisar', ms: 'Cari',
  },
  'catalog.filterBrandAll': {
    id: 'Semua Merek', en: 'All Brands', de: 'Alle Marken', vi: 'Tất cả thương hiệu', tl: 'Lahat ng Tatak',
    ko: '전체 브랜드', ja: 'すべてのブランド', ar: 'جميع العلامات', zh: '全部品牌', pt: 'Todas as Marcas', ms: 'Semua Jenama',
  },
  'catalog.filterPriceAll': {
    id: 'Semua Harga', en: 'All Prices', de: 'Alle Preise', vi: 'Tất cả mức giá', tl: 'Lahat ng Presyo',
    ko: '전체 가격', ja: 'すべての価格帯', ar: 'جميع الأسعار', zh: '全部价格', pt: 'Todos os Preços', ms: 'Semua Harga',
  },
  'catalog.filterStockOnly': {
    id: 'Hanya Stok Tersedia', en: 'In Stock Only', de: 'Nur auf Lager', vi: 'Chỉ hiện còn hàng', tl: 'May Stock Lamang',
    ko: '재고 있는 상품만', ja: '在庫ありのみ', ar: 'المتوفر بالمخزون فقط', zh: '仅看有货商品', pt: 'Apenas com Stock', ms: 'Stok Tersedia Sahaja',
  },
  'catalog.sortDefault': {
    id: 'Urutkan: Rekomendasi', en: 'Sort: Recommended', de: 'Sortierung: Empfohlen', vi: 'Sắp xếp: Đề xuất', tl: 'Ayos: Inirerekomenda',
    ko: '정렬: 추천순', ja: '並び替え: おすすめ順', ar: 'الترتيب: الموصى به', zh: '排序：默认推荐', pt: 'Ordenar: Recomendados', ms: 'Susun: Disyorkan',
  },
  'catalog.sortPriceAsc': {
    id: 'Harga Terendah', en: 'Price: Low to High', de: 'Preis: Aufsteigend', vi: 'Giá thấp đến cao', tl: 'Presyo: Mababa hanggang Mataas',
    ko: '낮은 가격순', ja: '価格が安い順', ar: 'السعر: من الأقل للأعلى', zh: '价格从低到高', pt: 'Preço: Menor para Maior', ms: 'Harga Terendah',
  },
  'catalog.sortPriceDesc': {
    id: 'Harga Tertinggi', en: 'Price: High to Low', de: 'Preis: Absteigend', vi: 'Giá cao đến thấp', tl: 'Presyo: Mataas hanggang Mababa',
    ko: '높은 가격순', ja: '価格が高い順', ar: 'السعر: من الأعلى للأقل', zh: '价格从高到低', pt: 'Preço: Maior para Menor', ms: 'Harga Tertinggi',
  },
  'catalog.allCategories': {
    id: 'Semua Kategori', en: 'All Categories', de: 'Alle Kategorien', vi: 'Tất cả danh mục', tl: 'Lahat ng Kategorya',
    ko: '전체 카테고리', ja: 'すべてのカテゴリー', ar: 'جميع الفئات', zh: '全部分类', pt: 'Todas as Categorias', ms: 'Semua Kategori',
  },
  'catalog.stockReady': {
    id: 'Stok Tersedia ({{qty}})', en: 'In Stock ({{qty}})', de: 'Auf Lager ({{qty}})', vi: 'Còn hàng ({{qty}})', tl: 'May Stock ({{qty}})',
    ko: '재고 있음 ({{qty}})', ja: '在庫あり ({{qty}})', ar: 'متوفر ({{qty}})', zh: '现货充足 ({{qty}})', pt: 'Em Stock ({{qty}})', ms: 'Stok Tersedia ({{qty}})',
  },
  'catalog.stockLow': {
    id: 'Stok Terbatas ({{qty}})', en: 'Low Stock ({{qty}})', de: 'Wenige auf Lager ({{qty}})', vi: 'Sắp hết hàng ({{qty}})', tl: 'Kaunti na lang ({{qty}})',
    ko: '품절 임박 ({{qty}})', ja: '残りわずか ({{qty}})', ar: 'كمية محدودة ({{qty}})', zh: '库存紧张 ({{qty}})', pt: 'Stock Reduzido ({{qty}})', ms: 'Stok Terhad ({{qty}})',
  },
  'catalog.stockOut': {
    id: 'Stok Habis', en: 'Out of Stock', de: 'Ausverkauft', vi: 'Hết hàng', tl: 'Ubos na ang Stock',
    ko: '품절', ja: '在庫切れ', ar: 'نفد المخزون', zh: '暂时缺货', pt: 'Esgotado', ms: 'Stok Habis',
  },
  'catalog.discountPercent': {
    id: 'Hemat {{val}}%', en: 'Save {{val}}%', de: '{{val}}% sparen', vi: 'Giảm {{val}}%', tl: 'Makatipid {{val}}%',
    ko: '{{val}}% 할인', ja: '{{val}}% オフ', ar: 'وفر {{val}}%', zh: '立省 {{val}}%', pt: 'Poupe {{val}}%', ms: 'Jimat {{val}}%',
  },
  'catalog.discountNominal': {
    id: 'Potongan {{val}}', en: '{{val}} Off', de: '{{val}} Rabatt', vi: 'Giảm {{val}}', tl: 'Bawas {{val}}',
    ko: '{{val}} 할인', ja: '{{val}} 引き', ar: 'خصم {{val}}', zh: '直减 {{val}}', pt: 'Desconto {{val}}', ms: 'Diskaun {{val}}',
  },
  'catalog.detailBtn': {
    id: 'Detail Produk', en: 'Product Details', de: 'Produktdetails', vi: 'Chi tiết', tl: 'Detalye',
    ko: '상세 정보', ja: '商品詳細', ar: 'تفاصيل المنتج', zh: '商品详情', pt: 'Detalhes', ms: 'Butiran Produk',
  },
  'catalog.addToCart': {
    id: 'Beli / Keranjang', en: 'Add to Cart', de: 'In den Warenkorb', vi: 'Thêm vào giỏ', tl: 'Idagdag sa Cart',
    ko: '장바구니 담기', ja: 'カートに追加', ar: 'أضف إلى السلة', zh: '加入购物车', pt: 'Adicionar ao Carrinho', ms: 'Tambah ke Troli',
  },
  'catalog.emptySearchTitle': {
    id: 'Produk Belum Ditemukan', en: 'No Products Found', de: 'Keine Produkte gefunden', vi: 'Không tìm thấy sản phẩm', tl: 'Walang Nahanap na Produkto',
    ko: '상품을 찾을 수 없습니다', ja: '商品が見つかりません', ar: 'لم يتم العثور على منتجات', zh: '暂未找到相关商品', pt: 'Nenhum Produto Encontrado', ms: 'Produk Tidak Ditemui',
  },
  'catalog.emptySearchDesc': {
    id: 'Pencarian "{{q}}" belum tersedia di stok toko saat ini. Coba kata kunci atau kategori lain.',
    en: '"{{q}}" is not currently available in store stock. Try another keyword or category.',
    de: '„{{q}}“ ist derzeit nicht vorrätig. Versuchen Sie ein anderes Suchwort oder eine andere Kategorie.',
    vi: 'Không tìm thấy "{{q}}" trong kho. Hãy thử từ khóa hoặc danh mục khác.',
    tl: 'Walang "{{q}}" sa stock ngayon. Subukan ang ibang keyword o kategorya.',
    ko: '"{{q}}" 상품은 현재 재고가 없습니다. 다른 검색어나 카테고리를 이용해 보세요.',
    ja: '「{{q}}」の在庫が見つかりませんでした。別のキーワードやカテゴリーをお試しください。',
    ar: 'لم يتم العثور على "{{q}}" في المخزون حاليًا. جرّب كلمة بحث أو فئة أخرى.',
    zh: '门店当前暂无“{{q}}”。请尝试其他关键词或分类。',
    pt: '"{{q}}" não está disponível em stock. Tente outra palavra-chave ou categoria.',
    ms: 'Carian "{{q}}" belum tersedia dalam stok kedai buat masa ini.',
  },
  'catalog.emptyCategory': {
    id: 'Belum ada produk aktif pada kategori ini.', en: 'No active products in this category yet.', de: 'Noch keine aktiven Produkte in dieser Kategorie.', vi: 'Chưa có sản phẩm nào trong danh mục này.', tl: 'Wala pang aktibong produkto sa kategoryang ito.',
    ko: '이 카테고리에 등록된 상품이 없습니다.', ja: 'このカテゴリーにはまだ商品がありません。', ar: 'لا توجد منتجات نشطة في هذه الفئة بعد.', zh: '该分类下暂无在售商品。', pt: 'Ainda não há produtos ativos nesta categoria.', ms: 'Belum ada produk aktif dalam kategori ini.',
  },
  'catalog.resetFilters': {
    id: 'Tampilkan Semua Produk', en: 'Show All Products', de: 'Alle Produkte zeigen', vi: 'Hiện tất cả sản phẩm', tl: 'Ipakita Lahat ng Produkto',
    ko: '전체 상품 보기', ja: 'すべての商品を表示', ar: 'عرض جميع المنتجات', zh: '显示全部商品', pt: 'Mostrar Todos os Produtos', ms: 'Papar Semua Produk',
  },
  'catalog.cartBarCount': {
    id: '{{count}} barang di keranjang · Total {{total}}', en: '{{count}} item(s) in cart · Total {{total}}', de: '{{count}} Artikel im Warenkorb · Summe {{total}}', vi: '{{count}} món trong giỏ · Tổng {{total}}', tl: '{{count}} item sa cart · Kabuuan {{total}}',
    ko: '장바구니 {{count}}개 · 합계 {{total}}', ja: 'カート内 {{count}}点 · 合計 {{total}}', ar: '{{count}} منتج في السلة · الإجمالي {{total}}', zh: '购物车共 {{count}} 件 · 合计 {{total}}', pt: '{{count}} artigo(s) no carrinho · Total {{total}}', ms: '{{count}} barangan di troli · Jumlah {{total}}',
  },
  'catalog.checkoutBtn': {
    id: 'Lanjut Pesan / Checkout', en: 'Proceed to Checkout', de: 'Zur Kasse', vi: 'Tiến hành đặt hàng', tl: 'Mag-checkout',
    ko: '주문 및 결제하기', ja: 'レジへ進む', ar: 'إتمام الطلب والدفع', zh: '去结算 / 提交订单', pt: 'Finalizar Pedido', ms: 'Terus Pesan / Checkout',
  },
  'catalog.detailModalTitle': {
    id: 'Informasi Lengkap Produk', en: 'Complete Product Info', de: 'Vollständige Produktinfos', vi: 'Thông tin chi tiết sản phẩm', tl: 'Kumpletong Impormasyon ng Produkto',
    ko: '상품 상세 정보', ja: '商品の詳細情報', ar: 'معلومات المنتج الكاملة', zh: '商品完整信息', pt: 'Informação Completa do Produto', ms: 'Maklumat Lengkap Produk',
  },
  'catalog.sizeLabel': {
    id: 'Ukuran / Isi', en: 'Size / Volume', de: 'Größe / Inhalt', vi: 'Kích cỡ / Dung tích', tl: 'Sukat / Laman',
    ko: '크기 / 용량', ja: 'サイズ・容量', ar: 'الحجم / السعة', zh: '规格 / 净含量', pt: 'Tamanho / Volume', ms: 'Saiz / Kandungan',
  },
  'catalog.compositionLabel': {
    id: 'Komposisi / Bahan', en: 'Ingredients / Material', de: 'Zutaten / Material', vi: 'Thành phần / Chất liệu', tl: 'Mga Sangkap / Materyales',
    ko: '성분 / 소재', ja: '成分・素材', ar: 'المكونات / المواد', zh: '成分 / 材质', pt: 'Composição / Material', ms: 'Komposisi / Bahan',
  },
  'catalog.benefitsLabel': {
    id: 'Keunggulan / Catatan', en: 'Highlights', de: 'Vorteile', vi: 'Ưu điểm nổi bật', tl: 'Mga Kalamangan',
    ko: '주요 특징', ja: '特長', ar: 'المميزات', zh: '核心特点', pt: 'Destaques', ms: 'Kelebihan Utama',
  },
  'catalog.specsLabel': {
    id: 'Spesifikasi', en: 'Specifications', de: 'Spezifikationen', vi: 'Thông số', tl: 'Mga Detalye',
    ko: '사양', ja: '仕様', ar: 'المواصفات', zh: '规格参数', pt: 'Especificações', ms: 'Spesifikasi',
  },
  'catalog.usageLabel': {
    id: 'Cara Pemakaian', en: 'Usage Instructions', de: 'Anwendungshinweise', vi: 'Hướng dẫn sử dụng', tl: 'Paraan ng Paggamit',
    ko: '사용 방법', ja: '使用方法', ar: 'طريقة الاستخدام', zh: '使用说明', pt: 'Modo de Utilização', ms: 'Cara Penggunaan',
  },
  'catalog.sourceLabel': {
    id: 'Sumber Data', en: 'Info Source', de: 'Datenquelle', vi: 'Nguồn thông tin', tl: 'Pinagmulan ng Datos',
    ko: '정보 출처', ja: '情報元', ar: 'مصدر البيانات', zh: '信息来源', pt: 'Fonte', ms: 'Sumber Maklumat',
  },
  'catalog.cartDrawerTitle': {
    id: 'Keranjang Belanja Anda', en: 'Your Shopping Cart', de: 'Ihr Warenkorb', vi: 'Giỏ hàng của bạn', tl: 'Ang Iyong Shopping Cart',
    ko: '장바구니', ja: 'ショッピングカート', ar: 'سلة التسوق الخاصة بك', zh: '您的购物车', pt: 'O Seu Carrinho', ms: 'Troli Belanja Anda',
  },
  'catalog.cartEmpty': {
    id: 'Keranjang masih kosong. Tambahkan produk dari katalog.', en: 'Your cart is empty. Add products from the catalog.', de: 'Ihr Warenkorb ist leer.', vi: 'Giỏ hàng đang trống.', tl: 'Walang laman ang cart mo.',
    ko: '장바구니가 비어 있습니다.', ja: 'カートは空です。', ar: 'سلتك فارغة حاليًا.', zh: '购物车还是空的，请从商品目录添加。', pt: 'O carrinho está vazio.', ms: 'Troli masih kosong.',
  },
  'catalog.cartMaxStock': {
    id: 'Stok maksimal tercapai ({{qty}}).', en: 'Maximum available stock reached ({{qty}}).', de: 'Maximaler Bestand erreicht ({{qty}}).', vi: 'Đã đạt số lượng tối đa ({{qty}}).', tl: 'Naabot na ang maximum na stock ({{qty}}).',
    ko: '최대 구매 가능 재고({{qty}})에 도달했습니다.', ja: '在庫上限（{{qty}}点）に達しました。', ar: 'تم الوصول إلى الحد الأقصى للمخزون المتاح ({{qty}}).', zh: '已达当前最大库存（{{qty}}件）。', pt: 'Stock máximo disponível atingido ({{qty}}).', ms: 'Stok maksimum dicapai ({{qty}}).',
  },

  'checkout.title': {
    id: 'Checkout & Pesan Produk', en: 'Checkout & Place Order', de: 'Kasse & Bestellen', vi: 'Thanh toán & Đặt hàng', tl: 'Mag-checkout at Umorder',
    ko: '주문 및 결제', ja: 'チェックアウト・注文確定', ar: 'إتمام الطلب والدفع', zh: '确认下单与结算', pt: 'Finalizar e Enviar Pedido', ms: 'Checkout & Pesan Produk',
  },
  'checkout.subtitle': {
    id: 'Periksa daftar belanja Anda. Pesanan langsung diteruskan ke pegawai/kasir toko.',
    en: 'Review your items below. Your order goes directly to store staff & cashier.',
    de: 'Prüfen Sie Ihre Artikel. Die Bestellung geht direkt an das Ladenpersonal.',
    vi: 'Kiểm tra lại đơn hàng. Đơn sẽ được chuyển ngay tới nhân viên & thu ngân.',
    tl: 'Suriin ang iyong mga item. Direktang ipapadala sa staff at cashier ang order.',
    ko: '주문 목록을 확인하세요. 매장 직원과 계산대에 즉시 전달됩니다.',
    ja: 'ご注文内容をご確認ください。店舗スタッフ・レジへ即座に送信されます。',
    ar: 'راجع قائمة مشترياتك أدناه. يُرسل الطلب مباشرة إلى موظفي المتجر والصندوق.',
    zh: '请核对购物清单。提交后订单将立即推送至门店员工与收银台。',
    pt: 'Reveja os artigos abaixo. O pedido segue diretamente para a equipa da loja.',
    ms: 'Semak senarai belanja anda. Pesanan terus dihantar kepada kakitangan/juruwang kedai.',
  },
  'checkout.customerNameLabel': {
    id: 'Nama Pemesan *', en: 'Customer Name *', de: 'Kundenname *', vi: 'Tên khách hàng *', tl: 'Pangalan ng Umorder *',
    ko: '주문자 이름 *', ja: 'お名前 *', ar: 'اسم العميل *', zh: '顾客姓名 *', pt: 'Nome do Cliente *', ms: 'Nama Pelanggan *',
  },
  'checkout.customerNamePlaceholder': {
    id: 'Contoh: Budi Santoso', en: 'Example: Alex Smith', de: 'Beispiel: Max Mustermann', vi: 'Ví dụ: Nguyễn Minh', tl: 'Halimbawa: Juan Dela Cruz',
    ko: '예: 김민수', ja: '例: 田中 太郎', ar: 'مثال: أحمد محمد', zh: '例如：张明', pt: 'Exemplo: Ana Silva', ms: 'Contoh: Puan Aisyah',
  },
  'checkout.phoneLabel': {
    id: 'Nomor HP / WhatsApp *', en: 'Phone / WhatsApp Number *', de: 'Telefon / WhatsApp *', vi: 'Số điện thoại / WhatsApp *', tl: 'Numero sa Telepono / WhatsApp *',
    ko: '휴대폰 / WhatsApp 번호 *', ja: '電話番号 / WhatsApp *', ar: 'رقم الجوال / واتساب *', zh: '联系电话 / WhatsApp *', pt: 'Telemóvel / WhatsApp *', ms: 'Nombor Telefon / WhatsApp *',
  },
  'checkout.paymentLabel': {
    id: 'Metode Pembayaran', en: 'Payment Method', de: 'Zahlungsmethode', vi: 'Phương thức thanh toán', tl: 'Paraan ng Pagbabayad',
    ko: '결제 수단', ja: 'お支払い方法', ar: 'طريقة الدفع', zh: '支付方式', pt: 'Método de Pagamento', ms: 'Kaedah Pembayaran',
  },
  'checkout.payCash': {
    id: 'Cash (Tunai di Toko)', en: 'Cash at Store', de: 'Barzahlung im Geschäft', vi: 'Tiền mặt tại cửa hàng', tl: 'Cash sa Tindahan',
    ko: '매장 현금 결제', ja: '店頭現金払い', ar: 'الدفع نقدًا في المتجر', zh: '现金支付', pt: 'Dinheiro na Loja', ms: 'Tunai di Kedai',
  },
  'checkout.payQris': {
    id: 'E-Wallet / QRIS', en: 'E-Wallet / QRIS', de: 'E-Wallet / QRIS', vi: 'Ví điện tử / QRIS', tl: 'E-Wallet / QRIS',
    ko: '전자지갑 / QRIS', ja: '電子マネー / QRIS', ar: 'المحفظة الإلكترونية / QRIS', zh: 'QRIS 扫码支付', pt: 'E-Wallet / QRIS', ms: 'E-Wallet / QRIS',
  },
  'checkout.payTransfer': {
    id: 'Transfer Bank', en: 'Bank Transfer', de: 'Banküberweisung', vi: 'Chuyển khoản ngân hàng', tl: 'Bank Transfer',
    ko: '계좌이체', ja: '銀行振込', ar: 'تحويل بنكي', zh: '银行转账', pt: 'Transferência Bancária', ms: 'Pindahan Bank',
  },
  'checkout.summaryTitle': {
    id: 'Ringkasan Belanja', en: 'Order Summary', de: 'Bestellübersicht', vi: 'Tóm tắt đơn hàng', tl: 'Buod ng Order',
    ko: '주문 요약', ja: '注文概要', ar: 'ملخص الطلب', zh: '购物清单汇总', pt: 'Resumo do Pedido', ms: 'Ringkasan Belanja',
  },
  'checkout.totalLabel': {
    id: 'Total Pembayaran', en: 'Total Amount', de: 'Gesamtbetrag', vi: 'Tổng thanh toán', tl: 'Kabuuang Babayaran',
    ko: '총 결제 금액', ja: 'お支払い合計', ar: 'المبلغ الإجمالي', zh: '应付总额', pt: 'Total a Pagar', ms: 'Jumlah Bayaran',
  },
  'checkout.submitBtn': {
    id: 'Kirim Pesanan ke Toko', en: 'Send Order to Store', de: 'Bestellung absenden', vi: 'Gửi đơn tới cửa hàng', tl: 'Ipadala ang Order sa Tindahan',
    ko: '매장에 주문 전송', ja: '店舗へ注文を送信', ar: 'إرسال الطلب إلى المتجر', zh: '提交订单至门店', pt: 'Enviar Pedido para a Loja', ms: 'Hantar Pesanan ke Kedai',
  },
  'checkout.submitting': {
    id: 'Mengirim Pesanan...', en: 'Sending Order...', de: 'Bestellung wird gesendet...', vi: 'Đang gửi đơn...', tl: 'Ipinapadala ang Order...',
    ko: '주문 전송 중...', ja: '注文を送信中...', ar: 'جارٍ إرسال الطلب...', zh: '正在提交订单...', pt: 'A enviar pedido...', ms: 'Menghantar Pesanan...',
  },
  'checkout.receiptTitle': {
    id: 'Pesanan Berhasil Dikirim!', en: 'Order Submitted Successfully!', de: 'Bestellung erfolgreich gesendet!', vi: 'Đặt hàng thành công!', tl: 'Matagumpay na Naipadala ang Order!',
    ko: '주문이 접수되었습니다!', ja: 'ご注文が送信されました！', ar: 'تم إرسال الطلب بنجاح!', zh: '订单提交成功！', pt: 'Pedido Enviado com Sucesso!', ms: 'Pesanan Berjaya Dihantar!',
  },
  'checkout.receiptSub': {
    id: 'Tunjukkan nomor pesanan atau struk digital ini kepada pegawai toko.',
    en: 'Please show this order number or digital receipt to store staff.',
    de: 'Bitte zeigen Sie diese Bestellnummer oder den digitalen Beleg dem Personal.',
    vi: 'Vui lòng xuất trình mã đơn hoặc hóa đơn điện tử này cho nhân viên.',
    tl: 'Ipakita ang order number o digital na resibo sa staff ng tindahan.',
    ko: '매장 직원에게 주문 번호 또는 디지털 영수증을 보여주세요.',
    ja: '注文番号またはデジタルレシートを店舗スタッフにご提示ください。',
    ar: 'يرجى إظهار رقم الطلب أو الإيصال الرقمي هذا لموظفي المتجر.',
    zh: '请向门店工作人员出示此订单号或电子小票。',
    pt: 'Mostre este número de pedido ou recibo digital à equipa da loja.',
    ms: 'Tunjukkan nombor pesanan atau resit digital ini kepada kakitangan kedai.',
  },
  'checkout.downloadReceiptBtn': {
    id: 'Simpan / Cetak Struk', en: 'Save / Print Receipt', de: 'Beleg speichern / drucken', vi: 'Lưu / In hóa đơn', tl: 'I-save / I-print ang Resibo',
    ko: '영수증 저장 / 인쇄', ja: 'レシートを保存 / 印刷', ar: 'حفظ / طباعة الإيصال', zh: '保存 / 打印小票', pt: 'Guardar / Imprimir Recibo', ms: 'Simpan / Cetak Resit',
  },
  'checkout.waitStatusBtn': {
    id: 'Pantau Status Pesanan', en: 'Track Order Status', de: 'Bestellstatus verfolgen', vi: 'Theo dõi đơn hàng', tl: 'Subaybayan ang Order',
    ko: '주문 상태 확인', ja: '注文状況を確認', ar: 'تتبع حالة الطلب', zh: '查看备货进度', pt: 'Acompanhar Pedido', ms: 'Pantau Status Pesanan',
  },
  'checkout.errEmptyCart': {
    id: 'Keranjang belanja kosong.', en: 'Your cart is empty.', de: 'Ihr Warenkorb ist leer.', vi: 'Giỏ hàng trống.', tl: 'Walang laman ang cart.',
    ko: '장바구니가 비어 있습니다.', ja: 'カートが空です。', ar: 'سلة التسوق فارغة.', zh: '购物车为空，无法下单。', pt: 'O carrinho está vazio.', ms: 'Troli belanja kosong.',
  },
  'checkout.errOffline': {
    id: 'Pesanan tidak dapat dikirim saat offline.', en: 'Cannot submit order while offline.', de: 'Bestellung im Offline-Modus nicht möglich.', vi: 'Không thể gửi đơn khi ngoại tuyến.', tl: 'Hindi maipadala ang order habang offline.',
    ko: '오프라인 상태에서는 주문할 수 없습니다.', ja: 'オフライン中は注文を送信できません。', ar: 'لا يمكن إرسال الطلب أثناء عدم الاتصال بالإنترنت.', zh: '离线状态下无法发送订单。', pt: 'Não é possível enviar pedidos offline.', ms: 'Pesanan tidak dapat dihantar semasa luar talian.',
  },
  'checkout.errMissingName': {
    id: 'Mohon isi nama pemesan terlebih dahulu.', en: 'Please enter the customer name first.', de: 'Bitte geben Sie zuerst den Kundennamen ein.', vi: 'Vui lòng nhập tên khách hàng trước.', tl: 'Ilagay muna ang pangalan ng umorder.',
    ko: '먼저 주문자 이름을 입력해 주세요.', ja: '先にお名前をご入力ください。', ar: 'يرجى إدخال اسم العميل أولًا.', zh: '请先填写您的姓名。', pt: 'Por favor, preencha o nome do cliente.', ms: 'Sila isi nama pelanggan terlebih dahulu.',
  },
};
