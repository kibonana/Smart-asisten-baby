import { formatRupiah } from '../constants/categories';
import type { CartItem } from '../types';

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

export interface ReceiptPrintPayload {
  receiptNumber: string;
  storeName: string;
  customerName?: string;
  whatsappNumber?: string;
  createdAt: Date;
  items: CartItem[];
  subtotalAmount?: number;
  priorityFee?: number;
  totalAmount: number;
}

export interface BluetoothPrintResult {
  mode: 'bluetooth' | 'unsupported' | 'cancelled' | 'error';
  deviceName?: string;
  message: string;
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

function toAsciiThermal(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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

export function buildEscPosReceipt(payload: ReceiptPrintPayload): Uint8Array {
  const chunks: number[] = [];
  const pushBytes = (...bytes: number[]) => chunks.push(...bytes);
  const pushText = (lines: string[]) => {
    const encoded = encodeLines(lines);
    for (let i = 0; i < encoded.length; i++) {
      chunks.push(encoded[i]);
    }
  };

  const formattedDate = payload.createdAt.toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // ESC @ (Reset printer)
  pushBytes(0x1b, 0x40);

  // Center align + bold header
  pushBytes(0x1b, 0x61, 0x01);
  pushBytes(0x1b, 0x45, 0x01);
  pushText([toAsciiThermal(payload.storeName).toUpperCase()]);
  pushBytes(0x1b, 0x45, 0x00);
  pushText([
    'Smart Baby Assistant',
    `No. Struk: ${toAsciiThermal(payload.receiptNumber)}`,
    `Tanggal  : ${toAsciiThermal(formattedDate)}`,
    ...(payload.customerName
      ? [`Pemesan  : ${toAsciiThermal(payload.customerName)}`]
      : []),
    ...(payload.whatsappNumber
      ? [`WhatsApp : ${toAsciiThermal(payload.whatsappNumber)}`]
      : []),
    '--------------------------------',
  ]);

  // Left align items
  pushBytes(0x1b, 0x61, 0x00);
  for (const item of payload.items) {
    const itemName = toAsciiThermal(
      `${item.product.brand} ${item.product.name}${item.product.variant ? ` (${item.product.variant})` : ''}`
    );
    const line1 = itemName.length > 32 ? `${itemName.slice(0, 29)}...` : itemName;
    const qtyPrice = `${item.quantity} x ${formatRupiah(item.product.storePrice)}`;
    const subtotal = formatRupiah(item.product.storePrice * item.quantity);
    pushText([line1, padTwoColumns(qtyPrice, subtotal, 32)]);
  }

  pushText(['--------------------------------']);
  if ((payload.priorityFee || 0) > 0) {
    const subtotalAmount =
      typeof payload.subtotalAmount === 'number'
        ? payload.subtotalAmount
        : Math.max(0, payload.totalAmount - (payload.priorityFee || 0));
    pushText([
      padTwoColumns('Subtotal Produk', formatRupiah(subtotalAmount), 32),
      padTwoColumns('Orderan Prioritas', formatRupiah(payload.priorityFee || 0), 32),
      '--------------------------------',
    ]);
  }
  pushBytes(0x1b, 0x45, 0x01);
  pushText([padTwoColumns('TOTAL BELANJA', formatRupiah(payload.totalAmount), 32)]);
  pushBytes(0x1b, 0x45, 0x00);
  pushText(['--------------------------------']);

  // Center handoff note
  pushBytes(0x1b, 0x61, 0x01);
  pushText([
    'Silahkan serahkan struk belanja',
    'ke pegawai toko terdekat.',
    'Nanti barang akan di info pegawai',
    'toko setelah selesai di siapkan.',
    '',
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

async function writeBytesToCharacteristic(
  ch: BluetoothRemoteGATTCharacteristicLike,
  data: Uint8Array
): Promise<void> {
  const chunkSize = 20;
  for (let offset = 0; offset < data.length; offset += chunkSize) {
    const slice = data.slice(offset, offset + chunkSize);
    if (ch.properties?.writeWithoutResponse && typeof ch.writeValueWithoutResponse === 'function') {
      await ch.writeValueWithoutResponse(slice);
    } else if (typeof ch.writeValueWithResponse === 'function') {
      await ch.writeValueWithResponse(slice);
    } else if (typeof ch.writeValue === 'function') {
      await ch.writeValue(slice);
    } else {
      throw new Error('Karakteristik printer Bluetooth tidak mendukung penulisan data.');
    }
    await new Promise((resolve) => setTimeout(resolve, 15));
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

export async function connectAndPrintBluetoothReceipt(
  payload: ReceiptPrintPayload
): Promise<BluetoothPrintResult> {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { bluetooth?: NavigatorBluetoothLike }) : null;
  const bluetooth = nav?.bluetooth;

  if (!bluetooth || typeof bluetooth.requestDevice !== 'function') {
    return {
      mode: 'unsupported',
      message: 'Web Bluetooth tidak tersedia di browser ini. Struk disiapkan dalam mode digital.',
    };
  }

  const escPosBytes = buildEscPosReceipt(payload);

  // 1. Reuse cached printer connection if still alive or reconnectable
  if (cachedPrinterDevice) {
    try {
      const char =
        cachedPrinterDevice.gatt?.connected && cachedWriteChar
          ? cachedWriteChar
          : await withTimeout(findWritableCharacteristic(cachedPrinterDevice), 3000);
      if (char) {
        cachedWriteChar = char;
        await writeBytesToCharacteristic(char, escPosBytes);
        return {
          mode: 'bluetooth',
          deviceName: cachedPrinterDevice.name || 'Printer Bluetooth',
          message: `Struk berhasil dicetak otomatis ke ${cachedPrinterDevice.name || 'Printer Bluetooth'}.`,
        };
      }
    } catch {
      cachedPrinterDevice = null;
      cachedWriteChar = null;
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
            cachedPrinterDevice = dev;
            cachedWriteChar = char;
            await writeBytesToCharacteristic(char, escPosBytes);
            return {
              mode: 'bluetooth',
              deviceName: dev.name || 'Printer Bluetooth',
              message: `Tersambung otomatis ke ${dev.name || 'Printer Bluetooth'} dan struk sedang dicetak.`,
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

    selectedDevice.addEventListener?.('gattserverdisconnected', () => {
      if (cachedPrinterDevice?.id === selectedDevice.id) {
        cachedWriteChar = null;
      }
    });

    const char = await withTimeout(findWritableCharacteristic(selectedDevice), 6000);
    if (!char) {
      return {
        mode: 'error',
        deviceName: selectedDevice.name || 'Perangkat Bluetooth',
        message: 'Perangkat tersambung tetapi layanan printer thermal ESC/POS tidak ditemukan.',
      };
    }

    cachedPrinterDevice = selectedDevice;
    cachedWriteChar = char;
    await writeBytesToCharacteristic(char, escPosBytes);

    return {
      mode: 'bluetooth',
      deviceName: selectedDevice.name || 'Printer Bluetooth',
      message: `Tersambung dengan ${selectedDevice.name || 'Printer Bluetooth'} dan struk berhasil dicetak.`,
    };
  } catch (err: any) {
    const errName = String(err?.name || '');
    const errMsg = String(err?.message || '');
    if (errName === 'NotFoundError' || errName === 'AbortError' || errMsg.toLowerCase().includes('cancel')) {
      return {
        mode: 'cancelled',
        message: 'Pemilihan printer Bluetooth dibatalkan. Silakan pilih printer yang menyala atau lanjutkan dengan struk digital.',
      };
    }
    return {
      mode: 'error',
      message: errMsg || 'Tidak dapat menyambungkan printer Bluetooth saat ini.',
    };
  }
}
