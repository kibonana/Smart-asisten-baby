import type { AppLanguage } from '../types';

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
  'Akun toko sedang dinonaktifkan sementara oleh Pengembang.': {
    id: 'Akun toko sedang dinonaktifkan sementara oleh Pengembang.',
    zh: '该门店账号已被开发者暂时停用。',
    en: 'This store account is currently disabled by the Developer.',
    pt: 'Esta conta de loja foi desativada pelo Programador.',
    ms: 'Akaun kedai ini sedang dinyahaktifkan oleh Pembangun.',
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
  'Konfigurasi iklan berhasil disimpan.': {
    id: 'Konfigurasi iklan berhasil disimpan.',
    zh: '广告配置保存成功。',
    en: 'Ad configuration saved successfully.',
    pt: 'Configuração de anúncios guardada com sucesso.',
    ms: 'Konfigurasi iklan berjaya disimpan.',
  },
  'Konfigurasi update APK berhasil disimpan ke Firestore.': {
    id: 'Konfigurasi update APK berhasil disimpan ke Firestore.',
    zh: 'APK 版本更新配置已保存至 Firestore。',
    en: 'APK update configuration saved to Firestore.',
    pt: 'Configuração de atualização APK guardada no Firestore.',
    ms: 'Konfigurasi kemas kini APK berjaya disimpan ke Firestore.',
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
