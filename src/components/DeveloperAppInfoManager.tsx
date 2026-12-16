import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { AppInfoItemRecord } from '../types';
import type { AppLanguage } from '../i18n/types';
import { useI18n } from '../i18n/I18nContext';
import {
  APP_INFO_MAX_QUESTION_LEN,
  deleteAppInfoItem,
  formatAspectRatioLabel,
  loadCachedAppInfoItems,
  processAnswerImageFile,
  reorderAppInfoItems,
  saveAppInfoItem,
  subscribeAppInfoItems,
} from '../services/appInfoService';

interface DeveloperAppInfoManagerProps {
  onChanged?: (activityText: string) => void;
}

interface CopyStrings {
  title: string;
  subtitle: string;
  countBadge: (count: number) => string;
  formAddTitle: string;
  formEditTitle: string;
  questionLabel: string;
  questionPlaceholder: string;
  imageLabel: string;
  imageHint: string;
  uploadBtn: string;
  changeImageBtn: string;
  processingImage: string;
  ratioPreserved: string;
  saveNewBtn: string;
  saveEditBtn: string;
  savingBtn: string;
  cancelEditBtn: string;
  listTitle: string;
  emptyTitle: string;
  emptyDesc: string;
  moveUp: string;
  moveDown: string;
  previewBtn: string;
  editBtn: string;
  deleteBtn: string;
  confirmDeletePrompt: string;
  confirmDeleteYes: string;
  confirmDeleteCancel: string;
  errQuestionShort: string;
  errImageRequired: string;
  errSaveFailed: string;
  errDeleteFailed: string;
  errReorderFailed: string;
  okAdded: string;
  okUpdated: string;
  okDeleted: string;
  okReordered: string;
  previewModalClose: string;
}

const COPY: Record<AppLanguage, CopyStrings> = {
  id: {
    title: 'Info Aplikasi (Pusat Informasi)',
    subtitle:
      'Buat daftar pertanyaan dan unggah gambar jawaban dengan proporsi asli. Semua perubahan langsung tampil di menu Pusat Informasi pada beranda awal.',
    countBadge: (n) => `${n} Pertanyaan`,
    formAddTitle: 'Tambah Pertanyaan Baru',
    formEditTitle: 'Edit Pertanyaan',
    questionLabel: 'Teks Pertanyaan',
    questionPlaceholder: 'Contoh: Bagaimana cara belanja tanpa antre di Duluin?',
    imageLabel: 'Gambar Jawaban',
    imageHint: 'Ukuran & rasio asli gambar dijaga penuh (misal 9:16, 4:5, 1:1, 16:9 — tidak terpotong).',
    uploadBtn: 'Unggah Gambar Jawaban',
    changeImageBtn: 'Ganti Gambar Jawaban',
    processingImage: 'Memproses gambar...',
    ratioPreserved: 'Proporsi asli terjaga',
    saveNewBtn: 'Tambah ke Pusat Informasi',
    saveEditBtn: 'Simpan Perubahan',
    savingBtn: 'Menyimpan...',
    cancelEditBtn: 'Batal Edit',
    listTitle: 'Daftar Pertanyaan Aktif',
    emptyTitle: 'Belum ada pertanyaan di Info Aplikasi',
    emptyDesc: 'Tambahkan pertanyaan pertama beserta gambar jawabannya di atas agar tampil di Pusat Informasi pengguna.',
    moveUp: 'Naikkan urutan',
    moveDown: 'Turunkan urutan',
    previewBtn: 'Lihat Gambar',
    editBtn: 'Edit',
    deleteBtn: 'Hapus',
    confirmDeletePrompt: 'Hapus pertanyaan ini?',
    confirmDeleteYes: 'Ya, Hapus',
    confirmDeleteCancel: 'Batal',
    errQuestionShort: 'Pertanyaan minimal 2 karakter.',
    errImageRequired: 'Silakan unggah gambar jawaban terlebih dahulu.',
    errSaveFailed: 'Gagal menyimpan pertanyaan Info Aplikasi.',
    errDeleteFailed: 'Gagal menghapus pertanyaan.',
    errReorderFailed: 'Gagal memperbarui urutan pertanyaan.',
    okAdded: 'Pertanyaan baru berhasil ditambahkan dan langsung tampil di Pusat Informasi.',
    okUpdated: 'Perubahan pertanyaan dan gambar jawaban berhasil disimpan.',
    okDeleted: 'Pertanyaan berhasil dihapus dari Pusat Informasi.',
    okReordered: 'Urutan pertanyaan berhasil diperbarui.',
    previewModalClose: 'Tutup',
  },
  en: {
    title: 'App Info (Information Center)',
    subtitle:
      'Create questions and upload answer images in their original aspect ratio. Changes sync live to the Information Center on the home screen.',
    countBadge: (n) => `${n} Questions`,
    formAddTitle: 'Add New Question',
    formEditTitle: 'Edit Question',
    questionLabel: 'Question Text',
    questionPlaceholder: 'Example: How do I shop without waiting in line on Duluin?',
    imageLabel: 'Answer Image',
    imageHint: 'Original aspect ratio is preserved without cropping (e.g. 9:16, 4:5, 1:1, 16:9).',
    uploadBtn: 'Upload Answer Image',
    changeImageBtn: 'Replace Answer Image',
    processingImage: 'Processing image...',
    ratioPreserved: 'Original ratio preserved',
    saveNewBtn: 'Add to Information Center',
    saveEditBtn: 'Save Changes',
    savingBtn: 'Saving...',
    cancelEditBtn: 'Cancel Edit',
    listTitle: 'Published Questions',
    emptyTitle: 'No App Info questions yet',
    emptyDesc: 'Add your first question and answer image above to publish it to the Information Center.',
    moveUp: 'Move up',
    moveDown: 'Move down',
    previewBtn: 'View Image',
    editBtn: 'Edit',
    deleteBtn: 'Delete',
    confirmDeletePrompt: 'Delete this question?',
    confirmDeleteYes: 'Yes, Delete',
    confirmDeleteCancel: 'Cancel',
    errQuestionShort: 'Question must be at least 2 characters.',
    errImageRequired: 'Please upload an answer image first.',
    errSaveFailed: 'Failed to save App Info question.',
    errDeleteFailed: 'Failed to delete question.',
    errReorderFailed: 'Failed to update question order.',
    okAdded: 'Question added and synced live to Information Center.',
    okUpdated: 'Question and answer image updated.',
    okDeleted: 'Question removed from Information Center.',
    okReordered: 'Question order updated.',
    previewModalClose: 'Close',
  },
  de: {
    title: 'App-Info (Informationszentrum)',
    subtitle: 'Fragen erstellen und Antwortbilder im Originalformat hochladen. Synchronisiert live mit dem Startbildschirm.',
    countBadge: (n) => `${n} Fragen`,
    formAddTitle: 'Neue Frage hinzufügen',
    formEditTitle: 'Frage bearbeiten',
    questionLabel: 'Fragetext',
    questionPlaceholder: 'Beispiel: Wie funktioniert Duluin ohne Warteschlange?',
    imageLabel: 'Antwortbild',
    imageHint: 'Das Original-Seitenverhältnis bleibt vollständig erhalten (z. B. 9:16, 16:9).',
    uploadBtn: 'Antwortbild hochladen',
    changeImageBtn: 'Bild ersetzen',
    processingImage: 'Bild wird verarbeitet...',
    ratioPreserved: 'Originalformat erhalten',
    saveNewBtn: 'Hinzufügen',
    saveEditBtn: 'Änderungen speichern',
    savingBtn: 'Speichern...',
    cancelEditBtn: 'Abbrechen',
    listTitle: 'Veröffentlichte Fragen',
    emptyTitle: 'Noch keine Fragen vorhanden',
    emptyDesc: 'Fügen Sie oben Ihre erste Frage mit Antwortbild hinzu.',
    moveUp: 'Nach oben',
    moveDown: 'Nach unten',
    previewBtn: 'Bild ansehen',
    editBtn: 'Bearbeiten',
    deleteBtn: 'Löschen',
    confirmDeletePrompt: 'Diese Frage löschen?',
    confirmDeleteYes: 'Ja, löschen',
    confirmDeleteCancel: 'Abbrechen',
    errQuestionShort: 'Frage muss mindestens 2 Zeichen enthalten.',
    errImageRequired: 'Bitte zuerst ein Antwortbild hochladen.',
    errSaveFailed: 'Speichern fehlgeschlagen.',
    errDeleteFailed: 'Löschen fehlgeschlagen.',
    errReorderFailed: 'Sortierung fehlgeschlagen.',
    okAdded: 'Frage hinzugefügt und synchronisiert.',
    okUpdated: 'Frage aktualisiert.',
    okDeleted: 'Frage gelöscht.',
    okReordered: 'Reihenfolge aktualisiert.',
    previewModalClose: 'Schließen',
  },
  vi: {
    title: 'Thông tin ứng dụng (Trung tâm thông tin)',
    subtitle: 'Tạo câu hỏi và tải ảnh trả lời đúng tỷ lệ gốc. Đồng bộ trực tiếp ra màn hình chính.',
    countBadge: (n) => `${n} Câu hỏi`,
    formAddTitle: 'Thêm câu hỏi mới',
    formEditTitle: 'Chỉnh sửa câu hỏi',
    questionLabel: 'Nội dung câu hỏi',
    questionPlaceholder: 'Ví dụ: Cách mua sắm không cần xếp hàng trên Duluin?',
    imageLabel: 'Ảnh câu trả lời',
    imageHint: 'Giữ nguyên tỷ lệ gốc của ảnh (9:16, 4:5, 1:1, 16:9) không cắt xén.',
    uploadBtn: 'Tải ảnh trả lời',
    changeImageBtn: 'Đổi ảnh trả lời',
    processingImage: 'Đang xử lý ảnh...',
    ratioPreserved: 'Giữ nguyên tỷ lệ gốc',
    saveNewBtn: 'Thêm vào Trung tâm thông tin',
    saveEditBtn: 'Lưu thay đổi',
    savingBtn: 'Đang lưu...',
    cancelEditBtn: 'Hủy',
    listTitle: 'Danh sách câu hỏi',
    emptyTitle: 'Chưa có câu hỏi nào',
    emptyDesc: 'Hãy thêm câu hỏi đầu tiên kèm ảnh trả lời ở trên.',
    moveUp: 'Lên trên',
    moveDown: 'Xuống dưới',
    previewBtn: 'Xem ảnh',
    editBtn: 'Sửa',
    deleteBtn: 'Xóa',
    confirmDeletePrompt: 'Xóa câu hỏi này?',
    confirmDeleteYes: 'Xóa',
    confirmDeleteCancel: 'Hủy',
    errQuestionShort: 'Câu hỏi tối thiểu 2 ký tự.',
    errImageRequired: 'Vui lòng tải lên ảnh câu trả lời.',
    errSaveFailed: 'Không thể lưu câu hỏi.',
    errDeleteFailed: 'Không thể xóa câu hỏi.',
    errReorderFailed: 'Không thể đổi thứ tự.',
    okAdded: 'Đã thêm câu hỏi và đồng bộ.',
    okUpdated: 'Đã cập nhật câu hỏi.',
    okDeleted: 'Đã xóa câu hỏi.',
    okReordered: 'Đã cập nhật thứ tự.',
    previewModalClose: 'Đóng',
  },
  tl: {
    title: 'Impormasyon ng App (Sentro ng Impormasyon)',
    subtitle: 'Gumawa ng mga tanong at mag-upload ng larawan ng sagot sa orihinal na sukat.',
    countBadge: (n) => `${n} Tanong`,
    formAddTitle: 'Magdagdag ng Tanong',
    formEditTitle: 'I-edit ang Tanong',
    questionLabel: 'Teksto ng Tanong',
    questionPlaceholder: 'Halimbawa: Paano mamili nang walang pila sa Duluin?',
    imageLabel: 'Larawan ng Sagot',
    imageHint: 'Pinapanatili ang orihinal na ratio ng larawan (hal. 9:16, 16:9).',
    uploadBtn: 'Mag-upload ng Larawan',
    changeImageBtn: 'Palitan ang Larawan',
    processingImage: 'Pinoproseso...',
    ratioPreserved: 'Orihinal na sukat',
    saveNewBtn: 'Idagdag',
    saveEditBtn: 'I-save ang Pagbabago',
    savingBtn: 'Sine-save...',
    cancelEditBtn: 'Kanselahin',
    listTitle: 'Listahan ng mga Tanong',
    emptyTitle: 'Wala pang tanong',
    emptyDesc: 'Magdagdag ng unang tanong at larawan ng sagot sa itaas.',
    moveUp: 'Itaas',
    moveDown: 'Ibaba',
    previewBtn: 'Tingnan',
    editBtn: 'I-edit',
    deleteBtn: 'Tanggalin',
    confirmDeletePrompt: 'Tanggalin ang tanong na ito?',
    confirmDeleteYes: 'Oo, Tanggalin',
    confirmDeleteCancel: 'Kanselahin',
    errQuestionShort: 'Hindi bababa sa 2 karakter ang tanong.',
    errImageRequired: 'Mag-upload muna ng larawan ng sagot.',
    errSaveFailed: 'Hindi ma-save ang tanong.',
    errDeleteFailed: 'Hindi matanggal ang tanong.',
    errReorderFailed: 'Hindi maayos ang pagkakasunod.',
    okAdded: 'Naidagdag at na-sync na ang tanong.',
    okUpdated: 'Na-update na ang tanong.',
    okDeleted: 'Natanggal na ang tanong.',
    okReordered: 'Na-update ang pagkakasunod-sunod.',
    previewModalClose: 'Isara',
  },
  ko: {
    title: '앱 정보 (정보 센터)',
    subtitle: '질문을 등록하고 원본 비율의 답변 이미지를 업로드하세요. 홈 화면 정보 센터에 실시간 반영됩니다.',
    countBadge: (n) => `질문 ${n}개`,
    formAddTitle: '새 질문 추가',
    formEditTitle: '질문 수정',
    questionLabel: '질문 내용',
    questionPlaceholder: '예: Duluin에서 줄 서지 않고 주문하는 방법은?',
    imageLabel: '답변 이미지',
    imageHint: '업로드한 원본 비율(예: 9:16, 16:9)이 잘림 없이 그대로 유지됩니다.',
    uploadBtn: '답변 이미지 업로드',
    changeImageBtn: '이미지 변경',
    processingImage: '이미지 처리 중...',
    ratioPreserved: '원본 비율 유지됨',
    saveNewBtn: '정보 센터에 추가',
    saveEditBtn: '변경 사항 저장',
    savingBtn: '저장 중...',
    cancelEditBtn: '취소',
    listTitle: '등록된 질문 목록',
    emptyTitle: '등록된 질문이 없습니다',
    emptyDesc: '위에서 첫 번째 질문과 답변 이미지를 추가하세요.',
    moveUp: '위로 이동',
    moveDown: '아래로 이동',
    previewBtn: '이미지 보기',
    editBtn: '수정',
    deleteBtn: '삭제',
    confirmDeletePrompt: '이 질문을 삭제할까요?',
    confirmDeleteYes: '삭제',
    confirmDeleteCancel: '취소',
    errQuestionShort: '질문은 최소 2자 이상 입력하세요.',
    errImageRequired: '답변 이미지를 먼저 업로드하세요.',
    errSaveFailed: '저장에 실패했습니다.',
    errDeleteFailed: '삭제에 실패했습니다.',
    errReorderFailed: '순서 변경에 실패했습니다.',
    okAdded: '질문이 추가되어 정보 센터에 반영되었습니다.',
    okUpdated: '질문이 수정되었습니다.',
    okDeleted: '질문이 삭제되었습니다.',
    okReordered: '질문 순서가 변경되었습니다.',
    previewModalClose: '닫기',
  },
  ja: {
    title: 'アプリ情報（インフォメーション）',
    subtitle: '質問と回答画像を元の比率のまま登録できます。ホーム画面にリアルタイム反映されます。',
    countBadge: (n) => `${n}件の質問`,
    formAddTitle: '新しい質問を追加',
    formEditTitle: '質問を編集',
    questionLabel: '質問テキスト',
    questionPlaceholder: '例：Duluinで並ばずに購入する方法は？',
    imageLabel: '回答画像',
    imageHint: '元の縦横比（9:16、16:9など）を切り抜きなしで保持します。',
    uploadBtn: '回答画像をアップロード',
    changeImageBtn: '画像を変更',
    processingImage: '画像を処理中...',
    ratioPreserved: '元の比率を保持',
    saveNewBtn: '追加する',
    saveEditBtn: '変更を保存',
    savingBtn: '保存中...',
    cancelEditBtn: 'キャンセル',
    listTitle: '登録済みの質問一覧',
    emptyTitle: 'まだ質問が登録されていません',
    emptyDesc: '上から最初の質問と回答画像を追加してください。',
    moveUp: '上へ移動',
    moveDown: '下へ移動',
    previewBtn: '画像を見る',
    editBtn: '編集',
    deleteBtn: '削除',
    confirmDeletePrompt: 'この質問を削除しますか？',
    confirmDeleteYes: '削除',
    confirmDeleteCancel: 'キャンセル',
    errQuestionShort: '質問は2文字以上で入力してください。',
    errImageRequired: '回答画像をアップロードしてください。',
    errSaveFailed: '保存に失敗しました。',
    errDeleteFailed: '削除に失敗しました。',
    errReorderFailed: '並び替えに失敗しました。',
    okAdded: '質問を追加しました。',
    okUpdated: '質問を更新しました。',
    okDeleted: '質問を削除しました。',
    okReordered: '順番を更新しました。',
    previewModalClose: '閉じる',
  },
  ar: {
    title: 'معلومات التطبيق (مركز المعلومات)',
    subtitle: 'أنشئ الأسئلة وارفع صور الإجابات بأبعادها الأصلية لتظهر فورًا في مركز المعلومات.',
    countBadge: (n) => `${n} سؤال`,
    formAddTitle: 'إضافة سؤال جديد',
    formEditTitle: 'تعديل السؤال',
    questionLabel: 'نص السؤال',
    questionPlaceholder: 'مثال: كيف أتسوق بدون انتظار في Duluin؟',
    imageLabel: 'صورة الإجابة',
    imageHint: 'يتم الحفاظ على النسبة الأصلية للصورة بالكامل بدون قص (مثل 9:16).',
    uploadBtn: 'رفع صورة الإجابة',
    changeImageBtn: 'تغيير الصورة',
    processingImage: 'جاري معالجة الصورة...',
    ratioPreserved: 'النسبة الأصلية محفوظة',
    saveNewBtn: 'إضافة إلى مركز المعلومات',
    saveEditBtn: 'حفظ التغييرات',
    savingBtn: 'جاري الحفظ...',
    cancelEditBtn: 'إلغاء',
    listTitle: 'قائمة الأسئلة',
    emptyTitle: 'لا توجد أسئلة بعد',
    emptyDesc: 'أضف أول سؤال وصورة الإجابة من الأعلى.',
    moveUp: 'تحريك لأعلى',
    moveDown: 'تحريك لأسفل',
    previewBtn: 'عرض الصورة',
    editBtn: 'تعديل',
    deleteBtn: 'حذف',
    confirmDeletePrompt: 'حذف هذا السؤال؟',
    confirmDeleteYes: 'نعم، حذف',
    confirmDeleteCancel: 'إلغاء',
    errQuestionShort: 'يجب أن يكون السؤال حرفين على الأقل.',
    errImageRequired: 'يرجى رفع صورة الإجابة أولاً.',
    errSaveFailed: 'فشل حفظ السؤال.',
    errDeleteFailed: 'فشل حذف السؤال.',
    errReorderFailed: 'فشل تحديث الترتيب.',
    okAdded: 'تمت إضافة السؤال ومزامنته.',
    okUpdated: 'تم تحديث السؤال.',
    okDeleted: 'تم حذف السؤال.',
    okReordered: 'تم تحديث الترتيب.',
    previewModalClose: 'إغلاق',
  },
  zh: {
    title: '应用信息（信息中心）',
    subtitle: '创建常见问题并上传原始比例的图文解答，修改将实时同步到首页信息中心。',
    countBadge: (n) => `${n} 个问题`,
    formAddTitle: '添加新问题',
    formEditTitle: '编辑问题',
    questionLabel: '问题内容',
    questionPlaceholder: '例如：如何在 Duluin 免排队下单？',
    imageLabel: '解答图片',
    imageHint: '完整保留上传图片的原始比例（如 9:16、16:9），不裁切不变形。',
    uploadBtn: '上传解答图片',
    changeImageBtn: '更换图片',
    processingImage: '正在处理图片...',
    ratioPreserved: '已保留原图比例',
    saveNewBtn: '添加到信息中心',
    saveEditBtn: '保存修改',
    savingBtn: '保存中...',
    cancelEditBtn: '取消',
    listTitle: '已发布问题列表',
    emptyTitle: '暂无应用信息问题',
    emptyDesc: '请在上方添加第一个问题及解答图片。',
    moveUp: '上移',
    moveDown: '下移',
    previewBtn: '查看图片',
    editBtn: '编辑',
    deleteBtn: '删除',
    confirmDeletePrompt: '确认删除此问题？',
    confirmDeleteYes: '确认删除',
    confirmDeleteCancel: '取消',
    errQuestionShort: '问题至少需要 2 个字符。',
    errImageRequired: '请先上传解答图片。',
    errSaveFailed: '保存失败。',
    errDeleteFailed: '删除失败。',
    errReorderFailed: '排序更新失败。',
    okAdded: '问题已添加并同步至信息中心。',
    okUpdated: '问题已更新。',
    okDeleted: '问题已删除。',
    okReordered: '排序已更新。',
    previewModalClose: '关闭',
  },
  pt: {
    title: 'Info da App (Centro de Informações)',
    subtitle: 'Crie perguntas e envie imagens de resposta na proporção original. Sincroniza ao vivo no ecrã inicial.',
    countBadge: (n) => `${n} Perguntas`,
    formAddTitle: 'Adicionar Nova Pergunta',
    formEditTitle: 'Editar Pergunta',
    questionLabel: 'Texto da Pergunta',
    questionPlaceholder: 'Exemplo: Como comprar sem filas na Duluin?',
    imageLabel: 'Imagem de Resposta',
    imageHint: 'Proporção original preservada sem cortes (ex.: 9:16, 16:9).',
    uploadBtn: 'Carregar Imagem',
    changeImageBtn: 'Substituir Imagem',
    processingImage: 'A processar imagem...',
    ratioPreserved: 'Proporção original preservada',
    saveNewBtn: 'Adicionar',
    saveEditBtn: 'Guardar Alterações',
    savingBtn: 'A guardar...',
    cancelEditBtn: 'Cancelar',
    listTitle: 'Perguntas Publicadas',
    emptyTitle: 'Ainda sem perguntas',
    emptyDesc: 'Adicione a primeira pergunta e imagem de resposta acima.',
    moveUp: 'Subir',
    moveDown: 'Descer',
    previewBtn: 'Ver Imagem',
    editBtn: 'Editar',
    deleteBtn: 'Eliminar',
    confirmDeletePrompt: 'Eliminar esta pergunta?',
    confirmDeleteYes: 'Sim, Eliminar',
    confirmDeleteCancel: 'Cancelar',
    errQuestionShort: 'A pergunta deve ter pelo menos 2 caracteres.',
    errImageRequired: 'Carregue uma imagem de resposta primeiro.',
    errSaveFailed: 'Falha ao guardar.',
    errDeleteFailed: 'Falha ao eliminar.',
    errReorderFailed: 'Falha ao reordenar.',
    okAdded: 'Pergunta adicionada e sincronizada.',
    okUpdated: 'Pergunta atualizada.',
    okDeleted: 'Pergunta eliminada.',
    okReordered: 'Ordem atualizada.',
    previewModalClose: 'Fechar',
  },
  ms: {
    title: 'Info Aplikasi (Pusat Informasi)',
    subtitle: 'Cipta soalan dan muat naik gambar jawapan mengikut nisbah asal. Disegerakkan terus ke skrin utama.',
    countBadge: (n) => `${n} Soalan`,
    formAddTitle: 'Tambah Soalan Baharu',
    formEditTitle: 'Edit Soalan',
    questionLabel: 'Teks Soalan',
    questionPlaceholder: 'Contoh: Bagaimana cara beli tanpa beratur di Duluin?',
    imageLabel: 'Gambar Jawapan',
    imageHint: 'Nisbah asal gambar dikekalkan sepenuhnya tanpa dipotong (contoh 9:16, 16:9).',
    uploadBtn: 'Muat Naik Gambar Jawapan',
    changeImageBtn: 'Tukar Gambar',
    processingImage: 'Memproses gambar...',
    ratioPreserved: 'Nisbah asal dikekalkan',
    saveNewBtn: 'Tambah ke Pusat Informasi',
    saveEditBtn: 'Simpan Perubahan',
    savingBtn: 'Menyimpan...',
    cancelEditBtn: 'Batal Edit',
    listTitle: 'Senarai Soalan Aktif',
    emptyTitle: 'Belum ada soalan Info Aplikasi',
    emptyDesc: 'Tambah soalan pertama dan gambar jawapannya di atas.',
    moveUp: 'Naikkan',
    moveDown: 'Turunkan',
    previewBtn: 'Lihat Gambar',
    editBtn: 'Edit',
    deleteBtn: 'Padam',
    confirmDeletePrompt: 'Padam soalan ini?',
    confirmDeleteYes: 'Ya, Padam',
    confirmDeleteCancel: 'Batal',
    errQuestionShort: 'Soalan minimum 2 aksara.',
    errImageRequired: 'Sila muat naik gambar jawapan dahulu.',
    errSaveFailed: 'Gagal menyimpan soalan.',
    errDeleteFailed: 'Gagal memadam soalan.',
    errReorderFailed: 'Gagal mengemas kini susunan.',
    okAdded: 'Soalan berjaya ditambah dan disegerakkan.',
    okUpdated: 'Soalan berjaya dikemas kini.',
    okDeleted: 'Soalan berjaya dipadam.',
    okReordered: 'Susunan soalan berjaya dikemas kini.',
    previewModalClose: 'Tutup',
  },
};

export const DeveloperAppInfoManager: React.FC<DeveloperAppInfoManagerProps> = ({
  onChanged,
}) => {
  const { language } = useI18n();
  const copy = COPY[language] || COPY.id;

  const [items, setItems] = useState<AppInfoItemRecord[]>(() => loadCachedAppInfoItems());
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [listPage, setListPage] = useState(1);
  const [editingItem, setEditingItem] = useState<AppInfoItemRecord | null>(null);
  const [questionInput, setQuestionInput] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageWidth, setImageWidth] = useState<number | undefined>(undefined);
  const [imageHeight, setImageHeight] = useState<number | undefined>(undefined);
  const [processingImage, setProcessingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<AppInfoItemRecord | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = subscribeAppInfoItems((nextItems) => {
      setItems(nextItems);
    });
    return unsub;
  }, []);

  const resetForm = () => {
    setEditingItem(null);
    setQuestionInput('');
    setImageUrl('');
    setImageWidth(undefined);
    setImageHeight(undefined);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    setProcessingImage(true);
    try {
      const processed = await processAnswerImageFile(file);
      setImageUrl(processed.dataUrl);
      setImageWidth(processed.width);
      setImageHeight(processed.height);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : copy.errSaveFailed,
      });
    } finally {
      setProcessingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const trimmed = questionInput.trim();
    if (trimmed.length < 2) {
      setFeedback({ type: 'err', text: copy.errQuestionShort });
      return;
    }
    if (!imageUrl) {
      setFeedback({ type: 'err', text: copy.errImageRequired });
      return;
    }

    setSaving(true);
    try {
      const nextSortOrder = editingItem
        ? editingItem.sortOrder
        : items.length > 0
          ? Math.max(...items.map((it) => it.sortOrder)) + 1
          : 0;
      await saveAppInfoItem({
        id: editingItem?.id,
        question: trimmed,
        answerImageUrl: imageUrl,
        imageWidth,
        imageHeight,
        sortOrder: nextSortOrder,
        isActive: true,
        createdAt: editingItem?.createdAt,
      });
      const msg = editingItem ? copy.okUpdated : copy.okAdded;
      setFeedback({ type: 'ok', text: msg });
      onChanged?.(
        editingItem
          ? `Memperbarui Info Aplikasi: ${trimmed}`
          : `Menambahkan Info Aplikasi: ${trimmed}`
      );
      resetForm();
      setViewMode('list');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : copy.errSaveFailed,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStartAdd = () => {
    setFeedback(null);
    setConfirmDeleteId(null);
    resetForm();
    setViewMode('form');
  };

  const handleStartEdit = (item: AppInfoItemRecord) => {
    setFeedback(null);
    setConfirmDeleteId(null);
    setEditingItem(item);
    setQuestionInput(item.question);
    setImageUrl(item.answerImageUrl);
    setImageWidth(item.imageWidth);
    setImageHeight(item.imageHeight);
    setViewMode('form');
  };

  const handleDelete = async (item: AppInfoItemRecord) => {
    setFeedback(null);
    setDeletingId(item.id);
    try {
      await deleteAppInfoItem(item.id);
      if (editingItem?.id === item.id) {
        resetForm();
      }
      setConfirmDeleteId(null);
      setFeedback({ type: 'ok', text: copy.okDeleted });
      onChanged?.(`Menghapus Info Aplikasi: ${item.question}`);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : copy.errDeleteFailed,
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= items.length || reordering) return;
    setFeedback(null);
    setReordering(true);
    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    setItems(reordered.map((it, idx) => ({ ...it, sortOrder: idx })));
    try {
      await reorderAppInfoItems(reordered);
      setFeedback({ type: 'ok', text: copy.okReordered });
      onChanged?.('Mengatur urutan pertanyaan Info Aplikasi');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : copy.errReorderFailed,
      });
    } finally {
      setReordering(false);
    }
  };

  const ratioLabel = formatAspectRatioLabel(imageWidth, imageHeight);
  const PAGE_SIZE = 3;
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.min(listPage, totalPages);
  const paginatedItems = items.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section className="space-y-2.5">
      {feedback && (
        <div
          role="status"
          className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {feedback.type === 'ok' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
            <span className="truncate">{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded-full hover:bg-white/60 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {viewMode === 'form' ? (
        <div className="rounded-2xl bg-white border border-sky-200 p-3.5 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-sky-100">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setViewMode('list');
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Daftar</span>
              </button>
              <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0F172A] truncate">
                {editingItem ? copy.formEditTitle : copy.formAddTitle}
              </h3>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="dev-app-info-question"
                className="block text-xs font-bold text-[#1E293B] mb-1"
              >
                {copy.questionLabel}
              </label>
              <input
                id="dev-app-info-question"
                type="text"
                value={questionInput}
                maxLength={APP_INFO_MAX_QUESTION_LEN}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder={copy.questionPlaceholder}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#F8FAFC] border border-sky-200 focus:border-[#0284C7] text-xs sm:text-sm text-[#0F172A] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1E293B]">{copy.imageLabel}</p>
                  <p className="text-[11px] text-[#64748B]">{copy.imageHint}</p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={processingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E0F2FE] hover:bg-sky-200/80 border border-sky-300 text-[#0369A1] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {processingImage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {processingImage
                      ? copy.processingImage
                      : imageUrl
                        ? copy.changeImageBtn
                        : copy.uploadBtn}
                  </span>
                </button>
              </div>

              {imageUrl && (
                <div className="rounded-xl bg-[#F8FAFC] border border-sky-200 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      {copy.ratioPreserved}
                      {ratioLabel ? `: ${ratioLabel}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setImageUrl('');
                        setImageWidth(undefined);
                        setImageHeight(undefined);
                      }}
                      className="text-[11px] font-bold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{copy.deleteBtn}</span>
                    </button>
                  </div>
                  <div className="flex justify-center rounded-lg bg-white border border-slate-200/70 p-1.5">
                    <img
                      src={imageUrl}
                      alt={questionInput || copy.imageLabel}
                      className="block w-auto max-w-full max-h-[220px] sm:max-h-[260px] h-auto object-contain rounded-lg"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setViewMode('list');
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                {copy.cancelEditBtn}
              </button>
              <button
                type="submit"
                disabled={saving || processingImage}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : editingItem ? (
                  <Save className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>
                  {saving
                    ? copy.savingBtn
                    : editingItem
                      ? copy.saveEditBtn
                      : copy.saveNewBtn}
                </span>
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-sky-200 p-3 sm:p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#E0F2FE] border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B] truncate">
                  {copy.title}
                </h2>
                <p className="text-[11px] text-[#64748B] truncate">
                  {copy.countBadge(items.length)}
                  {reordering ? ` · ${copy.savingBtn}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleStartAdd}
              className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah</span>
            </button>
          </div>

          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-sky-200 bg-sky-50/40 p-6 text-center space-y-1.5">
              <BookOpen className="w-7 h-7 text-sky-400 mx-auto" />
              <p className="font-display text-sm font-extrabold text-[#1E293B]">
                {copy.emptyTitle}
              </p>
              <p className="text-xs text-[#64748B] max-w-md mx-auto">
                {copy.emptyDesc}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {paginatedItems.map((item, localIdx) => {
                const globalIdx = (safePage - 1) * PAGE_SIZE + localIdx;
                const itemRatio = formatAspectRatioLabel(item.imageWidth, item.imageHeight);
                const isConfirmingDelete = confirmDeleteId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-2.5 sm:p-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="flex flex-col items-center gap-1 shrink-0">
                        <span className="w-6 h-6 rounded-full bg-[#0284C7] text-white text-[11px] font-extrabold flex items-center justify-center">
                          {globalIdx + 1}
                        </span>
                        <div className="flex gap-0.5">
                          <button
                            type="button"
                            disabled={globalIdx === 0 || reordering}
                            onClick={() => void handleMove(globalIdx, -1)}
                            aria-label={copy.moveUp}
                            title={copy.moveUp}
                            className="w-6 h-6 rounded-md bg-white hover:bg-sky-50 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-35"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={globalIdx === items.length - 1 || reordering}
                            onClick={() => void handleMove(globalIdx, 1)}
                            aria-label={copy.moveDown}
                            title={copy.moveDown}
                            className="w-6 h-6 rounded-md bg-white hover:bg-sky-50 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-35"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="shrink-0 rounded-lg bg-white border border-slate-200 p-1 hover:border-sky-400 transition-colors cursor-pointer"
                        title={copy.previewBtn}
                      >
                        <img
                          src={item.answerImageUrl}
                          alt={item.question}
                          className="block max-w-[52px] max-h-[64px] w-auto h-auto object-contain rounded-md"
                        />
                      </button>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div>
                          <p className="font-display text-xs sm:text-sm font-extrabold text-[#0F172A] line-clamp-2 break-words">
                            {item.question}
                          </p>
                          {itemRatio && (
                            <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-[#475569]">
                              {itemRatio}
                            </span>
                          )}
                        </div>

                        {isConfirmingDelete ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-rose-700">
                              {copy.confirmDeletePrompt}
                            </span>
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => void handleDelete(item)}
                              className="min-h-[28px] px-2.5 py-0.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              {deletingId === item.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Trash2 className="w-3 h-3" />
                              )}
                              <span>{copy.confirmDeleteYes}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[28px] px-2.5 py-0.5 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              {copy.confirmDeleteCancel}
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(item)}
                              className="min-h-[28px] px-2.5 py-0.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>{copy.previewBtn}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEdit(item)}
                              className="min-h-[28px] px-2.5 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{copy.editBtn}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="min-h-[28px] px-2.5 py-0.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>{copy.deleteBtn}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {totalPages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setListPage((p) => Math.max(1, p - 1))}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Sebelumnya</span>
                  </button>
                  <span className="text-xs font-bold text-[#475569] tabular-nums">
                    Hal {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setListPage((p) => Math.min(totalPages, p + 1))}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Full Proportional Image Preview Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h4 className="font-display text-sm sm:text-base font-extrabold text-[#0F172A] break-words">
                  {previewItem.question}
                </h4>
                {formatAspectRatioLabel(previewItem.imageWidth, previewItem.imageHeight) && (
                  <p className="text-[11px] font-semibold text-[#64748B] mt-0.5">
                    {formatAspectRatioLabel(previewItem.imageWidth, previewItem.imageHeight)}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label={copy.previewModalClose}
                className="min-w-[34px] min-h-[34px] rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-slate-50 flex justify-center items-center overflow-auto">
              <img
                src={previewItem.answerImageUrl}
                alt={previewItem.question}
                className="block w-auto max-w-full max-h-[calc(92dvh-110px)] h-auto rounded-2xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
