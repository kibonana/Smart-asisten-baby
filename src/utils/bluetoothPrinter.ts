import { formatRupiah } from '../constants/categories';
import { toFriendlyErrorMessage } from '../services/apiClient';
import type { CartItem, SalesOrderItemRecord, SalesOrderRecord } from '../types';
import { getOrderDisplayNumber } from './orderNumber';

interface BluetoothRemoteGATTCharacteristicLike {
  properties: {
    write?: boolean;
    writeWithoutResponse?: boolean;
  };
  writeValueWithResponse?: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValue?: (value: BufferSource) => Promise<void>;
}

interface BluetoothRemoteGATTServiceLike {
  getCharacteristics: () => Promise<BluetoothRemoteGATTCharacteristicLike[]>;
}

interface BluetoothRemoteGATTServerLike {
  connected: boolean;
  connect: () => Promise<BluetoothRemoteGATTServerLike>;
  disconnect?: () => void;
  getPrimaryServices: () => Promise<BluetoothRemoteGATTServiceLike[]>;
}

interface BluetoothDeviceLike {
  id?: string;
  name?: string;
  gatt?: BluetoothRemoteGATTServerLike;
  addEventListener?: (event: string, listener: () => void) => void;
}

interface NavigatorBluetoothLike {
  getDevices?: () => Promise<BluetoothDeviceLike[]>;
  requestDevice: (options: {
    acceptAllDevices?: boolean;
    optionalServices?: string[];
  }) => Promise<BluetoothDeviceLike>;
}

export interface PrintableReceiptItem {
  productName: string;
  brand: string;
  variant?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  prepStatus?: 'pending' | 'ready' | 'empty';
  originalLineTotal?: number;
}

export interface ReceiptPrintPayload {
  receiptNumber: string;
  displayOrderNumber?: string;
  storeName: string;
  customerName?: string;
  whatsappNumber?: string;
  note?: string;
  createdAt: Date;
  items: Array<CartItem | SalesOrderItemRecord>;
  subtotalAmount?: number;
  serviceFee?: number;
  priorityFee?: number;
  totalAmount: number;
  paymentMethod?: string;
  paymentStatus?: string;
}

export interface BluetoothPrinterStatus {
  supported: boolean;
  connected: boolean;
  deviceName: string;
}

export interface BluetoothConnectionResult {
  ok: boolean;
  status: BluetoothPrinterStatus;
  mode: 'connected' | 'unsupported' | 'cancelled' | 'error';
  message: string;
}

export interface BluetoothPrintResult {
  ok: boolean;
  mode: 'bluetooth' | 'unsupported' | 'cancelled' | 'error';
  deviceName?: string;
  message: string;
  receiptLines: string[];
}

// Common BLE GATT Service UUIDs used by 58mm/80mm Bluetooth thermal POS printers
const THERMAL_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
  '0000fee7-0000-1000-8000-00805f9b34fb',
  '00001101-0000-1000-8000-00805f9b34fb',
];

let cachedPrinterDevice: BluetoothDeviceLike | null = null;
let cachedWriteChar: BluetoothRemoteGATTCharacteristicLike | null = null;
const printerListeners = new Set<(status: BluetoothPrinterStatus) => void>();

function getNavigatorBluetooth(): NavigatorBluetoothLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & { bluetooth?: NavigatorBluetoothLike };
  if (!nav.bluetooth || typeof nav.bluetooth.requestDevice !== 'function') return null;
  return nav.bluetooth;
}

export function isWebBluetoothSupported(): boolean {
  return Boolean(getNavigatorBluetooth());
}

export function getCachedPrinterStatus(): BluetoothPrinterStatus {
  const supported = isWebBluetoothSupported();
  const connected = Boolean(cachedPrinterDevice?.gatt?.connected && cachedWriteChar);
  return {
    supported,
    connected,
    deviceName: connected ? cachedPrinterDevice?.name || 'Printer Bluetooth Thermal' : '',
  };
}

function notifyPrinterListeners(): void {
  const snapshot = getCachedPrinterStatus();
  for (const cb of printerListeners) {
    try {
      cb(snapshot);
    } catch {
      // ignore listener errors
    }
  }
}

export function subscribePrinterStatus(cb: (status: BluetoothPrinterStatus) => void): () => void {
  printerListeners.add(cb);
  cb(getCachedPrinterStatus());
  return () => {
    printerListeners.delete(cb);
  };
}

export function format24HourTime(value: Date | string | number): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '--:--';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function format24HourDateTime(value: Date | string | number, locale?: string): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  const activeLocale =
    locale || (typeof document !== 'undefined' && document.documentElement.lang) || 'id-ID';
  const datePart = d.toLocaleDateString(activeLocale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return `${datePart}, ${format24HourTime(d)}`;
}

function toAsciiThermal(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapThermalLine(text: string, width = 32): string[] {
  const clean = toAsciiThermal(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!word) continue;
    if (word.length > width) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += width) {
        lines.push(word.slice(i, i + width));
      }
      continue;
    }
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= width) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

function padTwoColumns(left: string, right: string, width = 32): string {
  const cleanLeft = toAsciiThermal(left);
  const cleanRight = toAsciiThermal(right);
  const maxLeft = Math.max(4, width - cleanRight.length - 1);
  const trimmedLeft = cleanLeft.length > maxLeft ? cleanLeft.slice(0, maxLeft) : cleanLeft;
  const spaces = Math.max(1, width - trimmedLeft.length - cleanRight.length);
  return `${trimmedLeft}${' '.repeat(spaces)}${cleanRight}`;
}

function encodeLines(lines: string[]): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(lines.join('\n') + '\n');
}

function normalizeItems(items: Array<CartItem | SalesOrderItemRecord> = []): PrintableReceiptItem[] {
  return (items || []).map((raw) => {
    if ('product' in raw) {
      return {
        productName: raw.product.name,
        brand: raw.product.brand,
        variant: raw.product.variant,
        quantity: raw.quantity,
        unitPrice: raw.product.storePrice,
        lineTotal: raw.product.storePrice * raw.quantity,
      };
    }
    return {
      productName: raw.productName,
      brand: raw.brand,
      variant: raw.variant,
      quantity: raw.quantity,
      unitPrice: raw.unitPrice,
      lineTotal: raw.lineTotal,
      prepStatus: raw.prepStatus,
      originalLineTotal: raw.originalLineTotal,
    };
  });
}

export function salesOrderToReceiptPayload(
  order: SalesOrderRecord,
  storeName: string
): ReceiptPrintPayload {
  const methodLabel =
    order.paymentMethod === 'bank_transfer'
      ? 'Transfer Bank'
      : order.paymentMethod === 'ewallet_qris'
        ? 'E-Wallet / QRIS'
        : 'Cash (Tunai)';
  const statusLabel =
    order.paymentStatus === 'paid'
      ? 'LUNAS'
      : order.paymentStatus === 'pending_online'
        ? 'Menunggu Pembayaran'
        : order.paymentMethod === 'cash'
          ? 'Bayar di Kasir'
          : order.paymentStatus || '-';

  const resolvedFee = Math.max(0, Math.round(Number(order.serviceFee ?? order.priorityFee) || 0));
  return {
    receiptNumber: order.receiptNumber,
    displayOrderNumber: getOrderDisplayNumber(order, storeName),
    storeName,
    customerName: order.customerName,
    whatsappNumber: order.whatsappNumber,
    note: order.note,
    createdAt: new Date(order.createdAt),
    items: order.items,
    subtotalAmount: order.subtotalAmount,
    serviceFee: resolvedFee,
    priorityFee: resolvedFee,
    totalAmount: order.totalAmount,
    paymentMethod: order.paymentChannel ? `${methodLabel} (${order.paymentChannel})` : methodLabel,
    paymentStatus: statusLabel,
  };
}

export function buildReceiptTextLines(payload: ReceiptPrintPayload): string[] {
  const normalizedItems = normalizeItems(payload.items);
  const formattedDateTime = format24HourDateTime(payload.createdAt);
  const orderDisplay = payload.displayOrderNumber || payload.receiptNumber;

  const lines: string[] = [
    toAsciiThermal(payload.storeName).toUpperCase(),
    'Duluin - Jalur Prioritas Belanja',
    `No. Order: ${toAsciiThermal(orderDisplay)}`,
    `Waktu    : ${toAsciiThermal(formattedDateTime)}`,
  ];

  if (payload.customerName) {
    lines.push(`Konsumen : ${toAsciiThermal(payload.customerName)}`);
  }
  if (payload.whatsappNumber) {
    lines.push(`WhatsApp : ${toAsciiThermal(payload.whatsappNumber)}`);
  }
  if (payload.paymentMethod) {
    lines.push(`Bayar    : ${toAsciiThermal(payload.paymentMethod)}`);
  }
  if (payload.paymentStatus) {
    lines.push(`Status   : ${toAsciiThermal(payload.paymentStatus)}`);
  }
  if (payload.note) {
    lines.push(...wrapThermalLine(`Catatan  : ${payload.note}`, 32));
  }
  lines.push('--------------------------------');

  for (const item of normalizedItems) {
    const isEmpty = item.prepStatus === 'empty';
    const rawName = `${item.brand} ${item.productName}${item.variant ? ` (${item.variant})` : ''}`;
    const wrappedNameLines = wrapThermalLine(isEmpty ? `[KOSONG] ${rawName}` : rawName, 32);
    const qtyPrice = isEmpty
      ? `${item.quantity}x KOSONG`
      : `${item.quantity} x ${formatRupiah(item.unitPrice)}`;
    const subtotal = formatRupiah(isEmpty ? 0 : item.lineTotal);
    lines.push(...(wrappedNameLines.length > 0 ? wrappedNameLines : ['Produk']));
    lines.push(padTwoColumns(qtyPrice, subtotal, 32));
  }

  lines.push('--------------------------------');
  const resolvedFee = Math.max(0, Math.round(Number(payload.serviceFee ?? payload.priorityFee) || 0));
  if (resolvedFee > 0) {
    const subtotalAmount =
      typeof payload.subtotalAmount === 'number'
        ? payload.subtotalAmount
        : Math.max(0, payload.totalAmount - resolvedFee);
    lines.push(padTwoColumns('Subtotal Produk', formatRupiah(subtotalAmount), 32));
    lines.push(padTwoColumns('Biaya Layanan', formatRupiah(resolvedFee), 32));
    lines.push('--------------------------------');
  }

  lines.push(padTwoColumns('TOTAL BELANJA', formatRupiah(payload.totalAmount), 32));
  lines.push('--------------------------------');
  lines.push('Terima kasih telah berbelanja!');

  return lines;
}

export function buildEscPosReceipt(payload: ReceiptPrintPayload): Uint8Array {
  const chunks: number[] = [];
  const pushBytes = (...bytes: number[]) => chunks.push(...bytes);
  const pushText = (lines: string[]) => {
    const encoded = encodeLines(lines);
    for (let i = 0; i < encoded.length; i++) {
      chunks.push(encoded[i]);
    }
  };

  const normalizedItems = normalizeItems(payload.items);
  const formattedDateTime = format24HourDateTime(payload.createdAt);

  // ESC @ (Reset printer)
  pushBytes(0x1b, 0x40);

  // Center align + bold header
  pushBytes(0x1b, 0x61, 0x01);
  pushBytes(0x1b, 0x45, 0x01);
  pushText([toAsciiThermal(payload.storeName).toUpperCase()]);
  pushBytes(0x1b, 0x45, 0x00);
  pushText([
    'Duluin - Jalur Prioritas Belanja',
    `No. Order: ${toAsciiThermal(payload.displayOrderNumber || payload.receiptNumber)}`,
    `Waktu    : ${toAsciiThermal(formattedDateTime)}`,
    ...(payload.customerName
      ? [`Konsumen : ${toAsciiThermal(payload.customerName)}`]
      : []),
    ...(payload.whatsappNumber
      ? [`WhatsApp : ${toAsciiThermal(payload.whatsappNumber)}`]
      : []),
    ...(payload.paymentMethod ? [`Bayar    : ${toAsciiThermal(payload.paymentMethod)}`] : []),
    ...(payload.paymentStatus ? [`Status   : ${toAsciiThermal(payload.paymentStatus)}`] : []),
    ...(payload.note ? wrapThermalLine(`Catatan  : ${payload.note}`, 32) : []),
    '--------------------------------',
  ]);

  // Left align items
  pushBytes(0x1b, 0x61, 0x00);
  for (const item of normalizedItems) {
    const isEmpty = item.prepStatus === 'empty';
    const rawName = `${item.brand} ${item.productName}${item.variant ? ` (${item.variant})` : ''}`;
    const wrappedNameLines = wrapThermalLine(isEmpty ? `[KOSONG] ${rawName}` : rawName, 32);
    const qtyPrice = isEmpty
      ? `${item.quantity}x KOSONG`
      : `${item.quantity} x ${formatRupiah(item.unitPrice)}`;
    const subtotal = formatRupiah(isEmpty ? 0 : item.lineTotal);
    pushText([
      ...(wrappedNameLines.length > 0 ? wrappedNameLines : ['Produk']),
      padTwoColumns(qtyPrice, subtotal, 32),
    ]);
  }

  pushText(['--------------------------------']);
  const resolvedFee = Math.max(0, Math.round(Number(payload.serviceFee ?? payload.priorityFee) || 0));
  if (resolvedFee > 0) {
    const subtotalAmount =
      typeof payload.subtotalAmount === 'number'
        ? payload.subtotalAmount
        : Math.max(0, payload.totalAmount - resolvedFee);
    pushText([
      padTwoColumns('Subtotal Produk', formatRupiah(subtotalAmount), 32),
      padTwoColumns('Biaya Layanan', formatRupiah(resolvedFee), 32),
      '--------------------------------',
    ]);
  }
  pushBytes(0x1b, 0x45, 0x01);
  pushText([padTwoColumns('TOTAL BELANJA', formatRupiah(payload.totalAmount), 32)]);
  pushBytes(0x1b, 0x45, 0x00);
  pushText(['--------------------------------']);

  // Center footer note
  pushBytes(0x1b, 0x61, 0x01);
  pushText([
    'Pesanan diproses oleh kasir toko.',
    'Terima kasih telah berbelanja!',
  ]);

  // Feed 4 lines + partial cut
  pushBytes(0x1b, 0x64, 0x04);
  pushBytes(0x1d, 0x56, 0x42, 0x00);

  return new Uint8Array(chunks);
}

async function findWritableCharacteristic(
  device: BluetoothDeviceLike
): Promise<BluetoothRemoteGATTCharacteristicLike | null> {
  if (!device.gatt) return null;
  const server = device.gatt.connected ? device.gatt : await device.gatt.connect();
  const services = await server.getPrimaryServices();
  for (const service of services) {
    const chars = await service.getCharacteristics();
    for (const ch of chars) {
      if (ch.properties?.writeWithoutResponse || ch.properties?.write) {
        return ch;
      }
    }
  }
  return null;
}

type BleWriteMode = 'withoutResponse' | 'withResponse' | 'legacy';

async function writeChunkWithMode(
  ch: BluetoothRemoteGATTCharacteristicLike,
  mode: BleWriteMode,
  slice: Uint8Array
): Promise<void> {
  const payload = new Uint8Array(slice);
  if (mode === 'withoutResponse' && typeof ch.writeValueWithoutResponse === 'function') {
    await withTimeout(ch.writeValueWithoutResponse(payload), 4000);
    return;
  }
  if (mode === 'withResponse' && typeof ch.writeValueWithResponse === 'function') {
    await withTimeout(ch.writeValueWithResponse(payload), 4000);
    return;
  }
  if (mode === 'legacy' && typeof ch.writeValue === 'function') {
    await withTimeout(ch.writeValue(payload), 4000);
    return;
  }
  throw new Error('Karakteristik printer Bluetooth tidak mendukung mode penulisan ini.');
}

async function writeBytesToCharacteristic(
  ch: BluetoothRemoteGATTCharacteristicLike,
  data: Uint8Array
): Promise<void> {
  const candidates: BleWriteMode[] = [];
  if (ch.properties?.writeWithoutResponse && typeof ch.writeValueWithoutResponse === 'function') {
    candidates.push('withoutResponse');
  }
  if (typeof ch.writeValueWithResponse === 'function') {
    candidates.push('withResponse');
  }
  if (!candidates.includes('withoutResponse') && typeof ch.writeValueWithoutResponse === 'function') {
    candidates.push('withoutResponse');
  }
  if (typeof ch.writeValue === 'function') {
    candidates.push('legacy');
  }

  if (candidates.length === 0) {
    throw new Error('Karakteristik printer Bluetooth tidak mendukung penulisan data.');
  }

  let modeIndex = 0;
  const chunkSize = 20;
  for (let offset = 0; offset < data.length; offset += chunkSize) {
    const slice = data.slice(offset, offset + chunkSize);
    let sent = false;
    let lastErr: unknown = null;

    while (modeIndex < candidates.length && !sent) {
      try {
        await writeChunkWithMode(ch, candidates[modeIndex], slice);
        sent = true;
      } catch (err) {
        lastErr = err;
        modeIndex += 1;
      }
    }

    if (!sent) {
      throw lastErr instanceof Error
        ? lastErr
        : new Error('Gagal mengirim data struk ke printer Bluetooth.');
    }

    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error('TIMEOUT')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function attachDisconnectListener(device: BluetoothDeviceLike): void {
  device.addEventListener?.('gattserverdisconnected', () => {
    if (cachedPrinterDevice?.id === device.id) {
      cachedWriteChar = null;
      cachedPrinterDevice = null;
      notifyPrinterListeners();
    }
  });
}

export async function connectBluetoothPrinter(): Promise<BluetoothConnectionResult> {
  const bluetooth = getNavigatorBluetooth();
  if (!bluetooth) {
    const status = getCachedPrinterStatus();
    return {
      ok: false,
      status,
      mode: 'unsupported',
      message:
        'Browser/perangkat ini belum mendukung Web Bluetooth API. Gunakan mode Cetak Browser / Simulasi Struk saat mencetak order.',
    };
  }

  try {
    const selectedDevice = await bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: THERMAL_PRINTER_SERVICES,
    });

    attachDisconnectListener(selectedDevice);

    const char = await withTimeout(findWritableCharacteristic(selectedDevice), 6500);
    if (!char) {
      return {
        ok: false,
        status: getCachedPrinterStatus(),
        mode: 'error',
        message: `Perangkat "${selectedDevice.name || 'Bluetooth'}" terdeteksi, tetapi layanan cetak thermal ESC/POS tidak ditemukan.`,
      };
    }

    cachedPrinterDevice = selectedDevice;
    cachedWriteChar = char;
    notifyPrinterListeners();

    const status = getCachedPrinterStatus();
    return {
      ok: true,
      status,
      mode: 'connected',
      message: `Printer "${status.deviceName}" berhasil terhubung.`,
    };
  } catch (err: any) {
    const errName = String(err?.name || '');
    const errMsg = String(err?.message || '');
    if (
      errName === 'NotFoundError' ||
      errName === 'AbortError' ||
      errMsg.toLowerCase().includes('cancel')
    ) {
      return {
        ok: false,
        status: getCachedPrinterStatus(),
        mode: 'cancelled',
        message: 'Pemilihan perangkat printer Bluetooth dibatalkan.',
      };
    }
    return {
      ok: false,
      status: getCachedPrinterStatus(),
      mode: 'error',
      message: toFriendlyErrorMessage(err, 'Gagal menyambungkan ke printer Bluetooth.'),
    };
  }
}

export function disconnectBluetoothPrinter(): BluetoothPrinterStatus {
  try {
    if (cachedPrinterDevice?.gatt?.connected) {
      cachedPrinterDevice.gatt.disconnect?.();
    }
  } catch {
    // ignore disconnect errors
  }
  cachedPrinterDevice = null;
  cachedWriteChar = null;
  notifyPrinterListeners();
  return getCachedPrinterStatus();
}

export async function connectAndPrintBluetoothReceipt(
  payload: ReceiptPrintPayload
): Promise<BluetoothPrintResult> {
  const receiptLines = buildReceiptTextLines(payload);
  const bluetooth = getNavigatorBluetooth();

  if (!bluetooth) {
    return {
      ok: false,
      mode: 'unsupported',
      message:
        'Web Bluetooth tidak didukung di browser/perangkat ini. Gunakan Cetak Browser / Simulasi Struk.',
      receiptLines,
    };
  }

  const escPosBytes = buildEscPosReceipt(payload);

  // 1. Reuse cached printer connection if still alive or reconnectable
  if (cachedPrinterDevice) {
    try {
      const char =
        cachedPrinterDevice.gatt?.connected && cachedWriteChar
          ? cachedWriteChar
          : await withTimeout(findWritableCharacteristic(cachedPrinterDevice), 3500);
      if (char) {
        cachedWriteChar = char;
        notifyPrinterListeners();
        try {
          await writeBytesToCharacteristic(char, escPosBytes);
        } catch {
          // Retry once after re-resolving characteristic (handles GATT sleep/reconnect cleanly)
          const freshChar = await withTimeout(findWritableCharacteristic(cachedPrinterDevice), 3500);
          if (!freshChar) {
            throw new Error('Koneksi printer Bluetooth terputus.');
          }
          cachedWriteChar = freshChar;
          notifyPrinterListeners();
          await writeBytesToCharacteristic(freshChar, escPosBytes);
        }
        return {
          ok: true,
          mode: 'bluetooth',
          deviceName: cachedPrinterDevice.name || 'Printer Bluetooth',
          message: `Struk berhasil dicetak ke ${cachedPrinterDevice.name || 'Printer Bluetooth'}.`,
          receiptLines,
        };
      }
    } catch {
      cachedPrinterDevice = null;
      cachedWriteChar = null;
      notifyPrinterListeners();
    }
  }

  // 2. Try previously permitted powered-on Bluetooth devices automatically (no picker prompt)
  if (typeof bluetooth.getDevices === 'function') {
    try {
      const permittedDevices = await bluetooth.getDevices();
      for (const dev of permittedDevices) {
        if (!dev.gatt) continue;
        try {
          const char = await withTimeout(findWritableCharacteristic(dev), 2500);
          if (char) {
            attachDisconnectListener(dev);
            cachedPrinterDevice = dev;
            cachedWriteChar = char;
            notifyPrinterListeners();
            await writeBytesToCharacteristic(char, escPosBytes);
            return {
              ok: true,
              mode: 'bluetooth',
              deviceName: dev.name || 'Printer Bluetooth',
              message: `Tersambung otomatis ke ${dev.name || 'Printer Bluetooth'} dan struk dicetak.`,
              receiptLines,
            };
          }
        } catch {
          // Try next permitted device
        }
      }
    } catch {
      // Fall back to interactive Bluetooth chooser
    }
  }

  // 3. Prompt user to pick a powered-on Bluetooth printer device once, then auto-connect & print
  try {
    const selectedDevice = await bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: THERMAL_PRINTER_SERVICES,
    });

    attachDisconnectListener(selectedDevice);

    const char = await withTimeout(findWritableCharacteristic(selectedDevice), 6000);
    if (!char) {
      return {
        ok: false,
        mode: 'error',
        deviceName: selectedDevice.name || 'Perangkat Bluetooth',
        message: 'Perangkat tersambung tetapi layanan printer thermal ESC/POS tidak ditemukan.',
        receiptLines,
      };
    }

    cachedPrinterDevice = selectedDevice;
    cachedWriteChar = char;
    notifyPrinterListeners();
    await writeBytesToCharacteristic(char, escPosBytes);

    return {
      ok: true,
      mode: 'bluetooth',
      deviceName: selectedDevice.name || 'Printer Bluetooth',
      message: `Tersambung dengan ${selectedDevice.name || 'Printer Bluetooth'} dan struk berhasil dicetak.`,
      receiptLines,
    };
  } catch (err: any) {
    const errName = String(err?.name || '');
    const errMsg = String(err?.message || '');
    if (
      errName === 'NotFoundError' ||
      errName === 'AbortError' ||
      errMsg.toLowerCase().includes('cancel')
    ) {
      return {
        ok: false,
        mode: 'cancelled',
        message:
          'Pemilihan printer Bluetooth dibatalkan. Anda dapat menyambungkan printer atau memakai Cetak Browser / Simulasi Struk.',
        receiptLines,
      };
    }
    return {
      ok: false,
      mode: 'error',
      message: toFriendlyErrorMessage(
        err,
        'Tidak dapat menyambungkan printer Bluetooth saat ini. Gunakan Cetak Browser sebagai alternatif.'
      ),
      receiptLines,
    };
  }
}
