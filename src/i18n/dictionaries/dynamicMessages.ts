import type { AppLanguage } from '../types';

/**
 * Translates common runtime/backend/printer/validation Indonesian strings
 * into the currently active language without touching server contracts or DB writes.
 */
const EXACT_DYNAMIC_MAP: Record<string, Record<AppLanguage, string>> = {
  'User ID dan password wajib diisi.': {
    id: 'User ID dan password wajib diisi.',
    zh: '请填写账号 ID 和密码。',
    en: 'User ID and password are required.',
    pt: 'O ID de Utilizador e a palavra-passe são obrigatórios.',
    ms: 'ID Pengguna dan kata laluan wajib diisi.',
  },
  'User ID atau password salah.': {
    id: 'User ID atau password salah.',
    zh: '账号 ID 或密码错误。',
    en: 'Incorrect User ID or password.',
    pt: 'ID de Utilizador ou palavra-passe incorretos.',
    ms: 'ID Pengguna atau kata laluan salah.',
  },
  'User ID atau password tidak sesuai.': {
    id: 'User ID atau password tidak sesuai.',
    zh: '账号 ID 或密码不匹配。',
    en: 'Incorrect User ID or password.',
    pt: 'ID de Utilizador ou palavra-passe inválidos.',
    ms: 'ID Pengguna atau kata laluan tidak sepadan.',
  },
  'Respons login tidak valid.': {
    id: 'Respons login tidak valid.',
    zh: '登录响应无效。',
    en: 'Invalid login response.',
    pt: 'Resposta de login inválida.',
    ms: 'Respons log masuk tidak sah.',
  },
  'Masa paket toko tidak aktif atau telah dinonaktifkan Pengembang.': {
    id: 'Masa paket toko tidak aktif atau telah dinonaktifkan Pengembang.',
    zh: '门店套餐未激活或已被开发者停用。',
    en: 'Store package is inactive or has been deactivated by the Developer.',
    pt: 'O plano da loja está inativo ou foi desativado pelo Programador.',
    ms: 'Tempoh pakej kedai tidak aktif atau telah dinyahaktifkan oleh Pembangun.',
  },
  'Akun Sales Anda sedang dinonaktifkan oleh Pengembang.': {
    id: 'Akun Sales Anda sedang dinonaktifkan oleh Pengembang.',
    zh: '您的销售账号已被开发者停用。',
    en: 'Your Sales account is currently deactivated by the Developer.',
    pt: 'A sua conta comercial foi desativada pelo Programador.',
    ms: 'Akaun Jualan anda sedang dinyahaktifkan oleh Pembangun.',
  },
  'Gagal masuk akun Pengembang dalam mode offline.': {
    id: 'Gagal masuk akun Pengembang dalam mode offline.',
    zh: '离线模式下无法登录开发者账号。',
    en: 'Failed to sign in to Developer account in offline mode.',
    pt: 'Falha ao iniciar sessão de Programador no modo offline.',
    ms: 'Gagal log masuk akaun Pembangun dalam mod luar talian.',
  },
  'Gagal masuk dalam mode offline. Periksa User ID & Password Anda.': {
    id: 'Gagal masuk dalam mode offline. Periksa User ID & Password Anda.',
    zh: '离线登录失败，请检查您的账号 ID 与密码。',
    en: 'Offline sign in failed. Please check your User ID & Password.',
    pt: 'Falha ao entrar offline. Verifique o seu ID e palavra-passe.',
    ms: 'Gagal log masuk dalam mod luar talian. Semak ID Pengguna & Kata Laluan anda.',
  },
  'Tautan barcode toko tidak valid atau belum terdaftar.': {
    id: 'Tautan barcode toko tidak valid atau belum terdaftar.',
    zh: '门店二维码链接无效或尚未注册。',
    en: 'Invalid or unregistered store barcode link.',
    pt: 'Link de código QR da loja inválido ou não registado.',
    ms: 'Pautan kod bar kedai tidak sah atau belum didaftarkan.',
  },
  'Gagal memuat data toko dari barcode.': {
    id: 'Gagal memuat data toko dari barcode.',
    zh: '无法从二维码加载门店数据。',
    en: 'Failed to load store data from barcode.',
    pt: 'Falha ao carregar dados da loja a partir do código QR.',
    ms: 'Gagal memuat data kedai daripada kod bar.',
  },
  'Perangkat offline & data toko belum pernah disinkronkan sebelumnya.': {
    id: 'Perangkat offline & data toko belum pernah disinkronkan sebelumnya.',
    zh: '设备处于离线状态，且此前未同步过该门店数据。',
    en: 'Device is offline and this store has not been synced previously.',
    pt: 'Dispositivo offline e esta loja ainda não foi sincronizada.',
    ms: 'Peranti luar talian & data kedai belum pernah disegerakkan sebelum ini.',
  },
  'User ID atau Password Owner salah.': {
    id: 'User ID atau Password Owner salah.',
    zh: '店主账号 ID 或密码错误。',
    en: 'Incorrect Owner User ID or Password.',
    pt: 'ID de Proprietário ou palavra-passe incorretos.',
    ms: 'ID Pengguna atau Kata Laluan Pemilik salah.',
  },
  'Data produk berhasil diperbarui.': {
    id: 'Data produk berhasil diperbarui.',
    zh: '商品信息更新成功。',
    en: 'Product updated successfully.',
    pt: 'Produto atualizado com sucesso.',
    ms: 'Data produk berjaya dikemas kini.',
  },
  'Produk baru berhasil ditambahkan.': {
    id: 'Produk baru berhasil ditambahkan.',
    zh: '新商品添加成功。',
    en: 'New product added successfully.',
    pt: 'Novo produto adicionado com sucesso.',
    ms: 'Produk baharu berjaya ditambah.',
  },
  'Produk berhasil dihapus.': {
    id: 'Produk berhasil dihapus.',
    zh: '商品已成功删除。',
    en: 'Product deleted successfully.',
    pt: 'Produto eliminado com sucesso.',
    ms: 'Produk berjaya dipadam.',
  },
  'Harga & stok produk berhasil disimpan.': {
    id: 'Harga & stok produk berhasil disimpan.',
    zh: '商品价格与库存保存成功。',
    en: 'Product price & stock saved successfully.',
    pt: 'Preço e stock guardados com sucesso.',
    ms: 'Harga & stok produk berjaya disimpan.',
  },
  'Printer Bluetooth belum terhubung. Silakan hubungkan printer terlebih dahulu.': {
    id: 'Printer Bluetooth belum terhubung. Silakan hubungkan printer terlebih dahulu.',
    zh: '尚未连接蓝牙打印机，请先连接打印机。',
    en: 'Bluetooth printer not connected. Please connect a printer first.',
    pt: 'Impressora Bluetooth não ligada. Ligue a impressora primeiro.',
    ms: 'Pencetak Bluetooth belum disambungkan. Sila sambungkan pencetak dahulu.',
  },
  'Web Bluetooth tidak didukung di browser ini. Gunakan Chrome di Android / Laptop atau tampilkan struk PDF/layar.': {
    id: 'Web Bluetooth tidak didukung di browser ini. Gunakan Chrome di Android / Laptop atau tampilkan struk PDF/layar.',
    zh: '当前浏览器不支持 Web Bluetooth，请在 Android 或电脑上使用 Chrome，或改用网页/PDF小票打印。',
    en: 'Web Bluetooth is not supported in this browser. Use Chrome on Android/Desktop or print via screen/PDF.',
    pt: 'Web Bluetooth não suportado neste navegador. Use Chrome no Android/PC ou imprima o recibo no ecrã/PDF.',
    ms: 'Web Bluetooth tidak disokong dalam pelayar ini. Gunakan Chrome pada Android / Komputer atau paparkan resit PDF/skrin.',
  },
  'Struk berhasil dicetak ke printer Bluetooth.': {
    id: 'Struk berhasil dicetak ke printer Bluetooth.',
    zh: '小票已成功发送至蓝牙打印机！',
    en: 'Receipt printed to Bluetooth printer successfully.',
    pt: 'Recibo impresso na impressora Bluetooth com sucesso.',
    ms: 'Resit berjaya dicetak ke pencetak Bluetooth.',
  },
  'Struk tes berhasil dicetak ke printer Bluetooth.': {
    id: 'Struk tes berhasil dicetak ke printer Bluetooth.',
    zh: '测试小票打印成功！',
    en: 'Test receipt printed to Bluetooth printer successfully.',
    pt: 'Recibo de teste impresso com sucesso.',
    ms: 'Resit ujian berjaya dicetak ke pencetak Bluetooth.',
  },
  'Akun Sales baru berhasil dibuat.': {
    id: 'Akun Sales baru berhasil dibuat.',
    zh: '新销售账号创建成功。',
    en: 'New Sales account created successfully.',
    pt: 'Nova conta de vendas criada com sucesso.',
    ms: 'Akaun Jualan baharu berjaya dicipta.',
  },
  'Password Sales berhasil diperbarui.': {
    id: 'Password Sales berhasil diperbarui.',
    zh: '销售密码更新成功。',
    en: 'Sales password updated successfully.',
    pt: 'Palavra-passe comercial atualizada com sucesso.',
    ms: 'Kata laluan Jualan berjaya dikemas kini.',
  },
  'Pengajuan toko berhasil dikirim ke Pengembang untuk ditinjau.': {
    id: 'Pengajuan toko berhasil dikirim ke Pengembang untuk ditinjau.',
    zh: '门店申请已提交给开发者等待审核。',
    en: 'Store submission sent to Developer for review.',
    pt: 'Registo da loja enviado para aprovação do Programador.',
    ms: 'Permohonan kedai berjaya dihantar kepada Pembangun untuk semakan.',
  },
  'Paket iklan berbayar berhasil diperbarui.': {
    id: 'Paket iklan berbayar berhasil diperbarui.',
    zh: '付费广告套餐已更新。',
    en: 'Paid ad package updated successfully.',
    pt: 'Pacote de anúncios atualizado com sucesso.',
    ms: 'Pakej iklan berbayar berjaya dikemas kini.',
  },
  'Konfigurasi iklan berhasil disimpan.': {
    id: 'Konfigurasi iklan berhasil disimpan.',
    zh: '广告配置保存成功。',
    en: 'Ad configuration saved successfully.',
    pt: 'Configuração de anúncios guardada com sucesso.',
    ms: 'Konfigurasi iklan berjaya disimpan.',
  },
  'Pengaturan harga paket & diskon berhasil disimpan.': {
    id: 'Pengaturan harga paket & diskon berhasil disimpan.',
    zh: '套餐价格与折扣设置已保存。',
    en: 'Plan pricing & discount settings saved.',
    pt: 'Preços e descontos dos planos guardados com sucesso.',
    ms: 'Tetapan harga pakej & diskaun berjaya disimpan.',
  },
  'Konfigurasi update APK berhasil disimpan ke Firestore.': {
    id: 'Konfigurasi update APK berhasil disimpan ke Firestore.',
    zh: 'APK 版本更新配置已保存至 Firestore。',
    en: 'APK update configuration saved to Firestore.',
    pt: 'Configuração de atualização APK guardada no Firestore.',
    ms: 'Konfigurasi kemas kini APK berjaya disimpan ke Firestore.',
  },
  'Format gambar tidak valid.': {
    id: 'Format gambar tidak valid.',
    zh: '图片格式无效。',
    en: 'Invalid image format.',
    pt: 'Formato de imagem inválido.',
    ms: 'Format gambar tidak sah.',
  },
  'Gagal membaca file gambar background.': {
    id: 'Gagal membaca file gambar background.',
    zh: '读取背景图片文件失败。',
    en: 'Failed to read background image file.',
    pt: 'Falha ao ler o ficheiro da imagem de fundo.',
    ms: 'Gagal membaca fail gambar latar belakang.',
  },
  'Format gambar background tidak valid.': {
    id: 'Format gambar background tidak valid.',
    zh: '背景图片格式无效。',
    en: 'Invalid background image format.',
    pt: 'Formato de imagem de fundo inválido.',
    ms: 'Format gambar latar belakang tidak sah.',
  },
  'Browser/perangkat ini belum mendukung Web Bluetooth API. Gunakan mode Cetak Browser / Simulasi Struk saat mencetak order.': {
    id: 'Browser/perangkat ini belum mendukung Web Bluetooth API. Gunakan mode Cetak Browser / Simulasi Struk saat mencetak order.',
    zh: '当前浏览器/设备暂不支持 Web Bluetooth API，请在打印订单时使用浏览器打印或小票预览模式。',
    en: 'This browser/device does not support Web Bluetooth API. Use Browser Print / Receipt Preview when printing orders.',
    pt: 'Este navegador/dispositivo ainda não suporta Web Bluetooth API. Use Impressão do Navegador / Pré-visualização ao imprimir pedidos.',
    ms: 'Pelayar/peranti ini belum menyokong Web Bluetooth API. Gunakan mod Cetak Pelayar / Simulasi Resit semasa mencetak pesanan.',
  },
  'Web Bluetooth tidak didukung di browser/perangkat ini. Gunakan Cetak Browser / Simulasi Struk.': {
    id: 'Web Bluetooth tidak didukung di browser/perangkat ini. Gunakan Cetak Browser / Simulasi Struk.',
    zh: '当前浏览器/设备不支持 Web Bluetooth，请改用浏览器打印或小票预览模式。',
    en: 'Web Bluetooth is not supported on this browser/device. Use Browser Print / Receipt Preview.',
    pt: 'Web Bluetooth não suportado neste navegador/dispositivo. Use Impressão do Navegador / Pré-visualização.',
    ms: 'Web Bluetooth tidak disokong pada pelayar/peranti ini. Gunakan Cetak Pelayar / Simulasi Resit.',
  },
  'Pemilihan perangkat printer Bluetooth dibatalkan.': {
    id: 'Pemilihan perangkat printer Bluetooth dibatalkan.',
    zh: '已取消选择蓝牙打印机设备。',
    en: 'Bluetooth printer device selection cancelled.',
    pt: 'Seleção da impressora Bluetooth cancelada.',
    ms: 'Pemilihan peranti pencetak Bluetooth dibatalkan.',
  },
  'Pemilihan printer Bluetooth dibatalkan. Anda dapat menyambungkan printer atau memakai Cetak Browser / Simulasi Struk.': {
    id: 'Pemilihan printer Bluetooth dibatalkan. Anda dapat menyambungkan printer atau memakai Cetak Browser / Simulasi Struk.',
    zh: '已取消选择蓝牙打印机。您可以连接打印机或改用浏览器打印 / 小票预览。',
    en: 'Bluetooth printer selection cancelled. You can connect a printer or use Browser Print / Receipt Preview.',
    pt: 'Seleção da impressora Bluetooth cancelada. Pode ligar uma impressora ou usar Impressão do Navegador.',
    ms: 'Pemilihan pencetak Bluetooth dibatalkan. Anda boleh menyambungkan pencetak atau guna Cetak Pelayar / Simulasi Resit.',
  },
  'Gagal menyambungkan ke printer Bluetooth.': {
    id: 'Gagal menyambungkan ke printer Bluetooth.',
    zh: '无法连接到蓝牙打印机。',
    en: 'Failed to connect to Bluetooth printer.',
    pt: 'Falha ao ligar à impressora Bluetooth.',
    ms: 'Gagal menyambungkan ke pencetak Bluetooth.',
  },
  'Perangkat tersambung tetapi layanan printer thermal ESC/POS tidak ditemukan.': {
    id: 'Perangkat tersambung tetapi layanan printer thermal ESC/POS tidak ditemukan.',
    zh: '设备已连接，但未找到 ESC/POS 热敏打印服务。',
    en: 'Device connected, but no ESC/POS thermal printer service was found.',
    pt: 'Dispositivo ligado, mas serviço de impressora térmica ESC/POS não encontrado.',
    ms: 'Peranti disambungkan tetapi perkhidmatan pencetak terma ESC/POS tidak ditemui.',
  },
  'Tidak dapat menyambungkan printer Bluetooth saat ini.': {
    id: 'Tidak dapat menyambungkan printer Bluetooth saat ini.',
    zh: '当前无法连接蓝牙打印机。',
    en: 'Unable to connect to the Bluetooth printer right now.',
    pt: 'Não foi possível ligar à impressora Bluetooth neste momento.',
    ms: 'Tidak dapat menyambungkan pencetak Bluetooth buat masa ini.',
  },
  'Memperbarui media Iklan Pengembang': {
    id: 'Memperbarui media Iklan Pengembang',
    zh: '正在更新开发者广告媒体',
    en: 'Updated Developer Ads media',
    pt: 'Média de Anúncios do Programador atualizada',
    ms: 'Mengemas kini media Iklan Pembangun',
  },
  'Memperbarui harga paket toko, paket iklan & diskon': {
    id: 'Memperbarui harga paket toko, paket iklan & diskon',
    zh: '已更新门店套餐价格、广告套餐和折扣',
    en: 'Updated store plan pricing, ad plans & discounts',
    pt: 'Preços dos planos da loja, anúncios e descontos atualizados',
    ms: 'Mengemas kini harga pakej kedai, pakej iklan & diskaun',
  },
  'Durasi video iklan maksimal adalah 3 menit!': {
    id: 'Durasi video iklan maksimal adalah 3 menit!',
    zh: '广告视频时长最长为 3 分钟！',
    en: 'Maximum ad video duration is 3 minutes!',
    pt: 'A duração máxima do vídeo de anúncio é de 3 minutos!',
    ms: 'Tempoh maksimum video iklan ialah 3 minit!',
  },
  'Password Trial Account salah. Gunakan password demo: 1111.': {
    id: 'Password Trial Account salah. Gunakan password demo: 1111.',
    zh: '试用账号密码错误，请使用演示密码：1111。',
    en: 'Incorrect Trial Account password. Use the demo password: 1111.',
    pt: 'Palavra-passe da Conta de Teste incorreta. Use a palavra-passe demo: 1111.',
    ms: 'Kata laluan Akaun Percubaan salah. Gunakan kata laluan demo: 1111.',
  },
  'User ID tidak ditemukan atau password salah. Periksa kembali kredensial Anda.': {
    id: 'User ID tidak ditemukan atau password salah. Periksa kembali kredensial Anda.',
    zh: '未找到账号 ID 或密码错误，请重新核对您的登录信息。',
    en: 'User ID not found or incorrect password. Please double-check your credentials.',
    pt: 'ID de Utilizador não encontrado ou palavra-passe incorreta. Verifique as suas credenciais.',
    ms: 'ID Pengguna tidak ditemui atau kata laluan salah. Sila semak semula maklumat anda.',
  },
  'Layanan autentikasi lokal/cloud sedang diproses. Silakan coba masuk kembali.': {
    id: 'Layanan autentikasi lokal/cloud sedang diproses. Silakan coba masuk kembali.',
    zh: '本地/云端验证服务正在准备中，请重试登录。',
    en: 'Local/cloud authentication service is initializing. Please try signing in again.',
    pt: 'O serviço de autenticação local/cloud está a ser processado. Tente iniciar sessão novamente.',
    ms: 'Perkhidmatan pengesahan tempatan/awan sedang diproses. Sila cuba log masuk semula.',
  },
  'Koneksi internet tidak stabil atau server tidak terjangkau. Pastikan perangkat terhubung atau gunakan akun yang sudah pernah masuk di perangkat ini.': {
    id: 'Koneksi internet tidak stabil atau server tidak terjangkau. Pastikan perangkat terhubung atau gunakan akun yang sudah pernah masuk di perangkat ini.',
    zh: '网络连接不稳定或无法连接服务器，请确保网络畅通或使用曾在此设备登录过的账号。',
    en: 'Unstable internet connection or server unreachable. Ensure you are connected or use an account that previously signed in on this device.',
    pt: 'Ligação à internet instável ou servidor inacessível. Verifique a ligação ou use uma conta já autenticada neste dispositivo.',
    ms: 'Sambungan internet tidak stabil atau pelayan tidak dapat dicapai. Pastikan peranti disambungkan atau gunakan akaun yang pernah log masuk pada peranti ini.',
  },
  'Password Pengembang salah.': {
    id: 'Password Pengembang salah.',
    zh: '开发者密码错误。',
    en: 'Incorrect Developer password.',
    pt: 'Palavra-passe de Programador incorreta.',
    ms: 'Kata laluan Pembangun salah.',
  },
  'Password Pengembang wajib diisi.': {
    id: 'Password Pengembang wajib diisi.',
    zh: '请填写开发者密码。',
    en: 'Developer password is required.',
    pt: 'A palavra-passe de Programador é obrigatória.',
    ms: 'Kata laluan Pembangun wajib diisi.',
  },
};

export function translateDynamicMessage(text: string, lang: AppLanguage): string {
  if (!text || lang === 'id') return text;
  const trimmed = text.trim();
  const exact = EXACT_DYNAMIC_MAP[trimmed];
  if (exact && exact[lang]) return exact[lang];

  // Pattern matchers for parameterized runtime notices
  const rules: Array<{
    regex: RegExp;
    map: Record<AppLanguage, (...args: string[]) => string>;
  }> = [
    {
      regex: /^Tunggu (\d+) detik untuk Skip$/,
      map: {
        id: (s) => `Tunggu ${s} detik untuk Skip`,
        zh: (s) => `请等待 ${s} 秒后跳过`,
        en: (s) => `Wait ${s}s to Skip`,
        pt: (s) => `Aguarde ${s}s para Saltar`,
        ms: (s) => `Tunggu ${s} saat untuk Langkau`,
      },
    },
    {
      regex: /^Stok tidak mencukupi untuk (.+)\. Tersisa (\d+)$/,
      map: {
        id: (n, q) => `Stok tidak mencukupi untuk ${n}. Tersisa ${q}`,
        zh: (n, q) => `${n} 库存不足，仅剩 ${q} 件`,
        en: (n, q) => `Insufficient stock for ${n}. Remaining: ${q}`,
        pt: (n, q) => `Stock insuficiente para ${n}. Restam ${q}`,
        ms: (n, q) => `Stok tidak mencukupi untuk ${n}. Baki: ${q}`,
      },
    },
    {
      regex: /^Order (.+) selesai & stok otomatis berkurang!$/,
      map: {
        id: (id) => `Order ${id} selesai & stok otomatis berkurang!`,
        zh: (id) => `订单 ${id} 已完成并自动扣减库存！`,
        en: (id) => `Order ${id} completed & stock automatically deducted!`,
        pt: (id) => `Pedido ${id} concluído e stock abatido automaticamente!`,
        ms: (id) => `Pesanan ${id} selesai & stok ditolak secara automatik!`,
      },
    },
    {
      regex: /^Toko "(.+)" berhasil didaftarkan & langsung aktif!$/,
      map: {
        id: (n) => `Toko "${n}" berhasil didaftarkan & langsung aktif!`,
        zh: (n) => `门店“${n}”注册成功并已立即激活！`,
        en: (n) => `Store "${n}" registered and activated successfully!`,
        pt: (n) => `Loja "${n}" registada e ativada com sucesso!`,
        ms: (n) => `Kedai "${n}" berjaya didaftarkan & terus aktif!`,
      },
    },
    {
      regex: /^Printer "(.+)" berhasil terhubung\.$/,
      map: {
        id: (d) => `Printer "${d}" berhasil terhubung.`,
        zh: (d) => `已成功连接打印机“${d}”。`,
        en: (d) => `Printer "${d}" connected successfully.`,
        pt: (d) => `Impressora "${d}" ligada com sucesso.`,
        ms: (d) => `Pencetak "${d}" berjaya disambungkan.`,
      },
    },
    {
      regex: /^Perangkat "(.+)" terdeteksi, tetapi layanan cetak thermal ESC\/POS tidak ditemukan\.$/,
      map: {
        id: (d) => `Perangkat "${d}" terdeteksi, tetapi layanan cetak thermal ESC/POS tidak ditemukan.`,
        zh: (d) => `检测到设备“${d}”，但未找到 ESC/POS 热敏打印服务。`,
        en: (d) => `Device "${d}" detected, but no ESC/POS thermal print service was found.`,
        pt: (d) => `Dispositivo "${d}" detetado, mas o serviço térmico ESC/POS não foi encontrado.`,
        ms: (d) => `Peranti "${d}" dikesan, tetapi perkhidmatan cetakan terma ESC/POS tidak ditemui.`,
      },
    },
    {
      regex: /^Struk berhasil dicetak ke (.+)\.$/,
      map: {
        id: (d) => `Struk berhasil dicetak ke ${d}.`,
        zh: (d) => `小票已成功打印至 ${d}。`,
        en: (d) => `Receipt printed successfully to ${d}.`,
        pt: (d) => `Recibo impresso com sucesso para ${d}.`,
        ms: (d) => `Resit berjaya dicetak ke ${d}.`,
      },
    },
    {
      regex: /^Tersambung otomatis ke (.+) dan struk dicetak\.$/,
      map: {
        id: (d) => `Tersambung otomatis ke ${d} dan struk dicetak.`,
        zh: (d) => `已自动连接至 ${d} 并完成打印。`,
        en: (d) => `Auto-connected to ${d} and receipt printed.`,
        pt: (d) => `Ligado automaticamente a ${d} e recibo impresso.`,
        ms: (d) => `Disambung automatik ke ${d} dan resit dicetak.`,
      },
    },
    {
      regex: /^Tersambung dengan (.+) dan struk berhasil dicetak\.$/,
      map: {
        id: (d) => `Tersambung dengan ${d} dan struk berhasil dicetak.`,
        zh: (d) => `已连接 ${d} 并成功打印小票。`,
        en: (d) => `Connected to ${d} and receipt printed successfully.`,
        pt: (d) => `Ligado a ${d} e recibo impresso com sucesso.`,
        ms: (d) => `Disambungkan dengan ${d} dan resit berjaya dicetak.`,
      },
    },
    {
      regex: /^Membuka menu (.+)$/,
      map: {
        id: (m) => `Membuka menu ${m}`,
        zh: (m) => `打开菜单 ${m}`,
        en: (m) => `Opened menu ${m}`,
        pt: (m) => `Abriu o menu ${m}`,
        ms: (m) => `Membuka menu ${m}`,
      },
    },
  ];

  for (const rule of rules) {
    const match = trimmed.match(rule.regex);
    if (match) {
      return rule.map[lang](...match.slice(1));
    }
  }

  return text;
}
