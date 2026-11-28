export type HolidayThemeCategory =
  | 'kemerdekaan'
  | 'natal'
  | 'buruh'
  | 'islami'
  | 'imlek'
  | 'nyepi_waisak'
  | 'kristiani_paskah'
  | 'nasional';

export interface IndonesianHolidayDefinition {
  id: string;
  name: string;
  themeCategory: HolidayThemeCategory;
  greeting: string;
  startDateStr: string; // YYYY-MM-DD local date
  endDateStr: string;   // YYYY-MM-DD local date (inclusive, 3 days total)
  priority: number;
}

export interface ActiveHolidayTheme extends IndonesianHolidayDefinition {
  dayNumber: 1 | 2 | 3;
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatIndonesianDateLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return `${d} ${MONTH_NAMES_ID[m - 1] || ''} ${y}`.trim();
}

function addDaysToDateKey(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return formatLocalDateKey(dt);
}

function diffDaysBetweenKeys(startKey: string, targetKey: string): number {
  const [sy, sm, sd] = startKey.split('-').map(Number);
  const [ty, tm, td] = targetKey.split('-').map(Number);
  const utcStart = Date.UTC(sy, sm - 1, sd);
  const utcTarget = Date.UTC(ty, tm - 1, td);
  return Math.round((utcTarget - utcStart) / 86400000);
}

/**
 * Gregorian Easter Sunday algorithm (Meeus/Jones/Butcher)
 * Used dynamically for Wafat Yesus Kristus (-2 days) & Kenaikan Yesus Kristus (+39 days).
 */
function getGregorianEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

interface MovableYearHolidays {
  imlek: string;
  israMiraj: string[];
  nyepi: string;
  idulFitri: string;
  waisak: string;
  idulAdha: string;
  tahunBaruIslam: string;
  maulidNabi: string;
}

// Verified Indonesian SKB Tiga Menteri / astronomical calendar dates (2025 - 2031)
const MOVABLE_HOLIDAYS_BY_YEAR: Record<number, MovableYearHolidays> = {
  2025: {
    israMiraj: ['2025-01-27'],
    imlek: '2025-01-29',
    nyepi: '2025-03-29',
    idulFitri: '2025-03-31',
    waisak: '2025-05-12',
    idulAdha: '2025-06-06',
    tahunBaruIslam: '2025-06-27',
    maulidNabi: '2025-09-05',
  },
  2026: {
    israMiraj: ['2026-01-16'],
    imlek: '2026-02-17',
    nyepi: '2026-03-19',
    idulFitri: '2026-03-21',
    waisak: '2026-05-31',
    idulAdha: '2026-05-27',
    tahunBaruIslam: '2026-06-16',
    maulidNabi: '2026-08-25',
  },
  2027: {
    israMiraj: ['2027-01-05', '2027-12-26'],
    imlek: '2027-02-06',
    nyepi: '2027-03-08',
    idulFitri: '2027-03-10',
    idulAdha: '2027-05-17',
    waisak: '2027-05-20',
    tahunBaruIslam: '2027-06-06',
    maulidNabi: '2027-08-15',
  },
  2028: {
    imlek: '2028-01-26',
    idulFitri: '2028-02-27',
    nyepi: '2028-03-26',
    idulAdha: '2028-05-05',
    waisak: '2028-05-09',
    tahunBaruIslam: '2028-05-25',
    maulidNabi: '2028-08-03',
    israMiraj: ['2028-12-14'],
  },
  2029: {
    imlek: '2029-02-13',
    idulFitri: '2029-02-15',
    nyepi: '2029-03-15',
    idulAdha: '2029-04-24',
    waisak: '2029-05-27',
    tahunBaruIslam: '2029-05-14',
    maulidNabi: '2029-07-23',
    israMiraj: ['2029-12-03'],
  },
  2030: {
    imlek: '2030-02-03',
    idulFitri: '2030-02-05',
    nyepi: '2030-03-05',
    idulAdha: '2030-04-13',
    tahunBaruIslam: '2030-05-04',
    waisak: '2030-05-17',
    maulidNabi: '2030-07-13',
    israMiraj: ['2030-11-23'],
  },
  2031: {
    imlek: '2031-01-23',
    idulFitri: '2031-01-25',
    nyepi: '2031-03-23',
    idulAdha: '2031-04-03',
    tahunBaruIslam: '2031-04-23',
    waisak: '2031-05-06',
    maulidNabi: '2031-07-02',
    israMiraj: ['2031-11-12'],
  },
};

function makeHoliday(
  id: string,
  name: string,
  themeCategory: HolidayThemeCategory,
  startDateStr: string,
  greeting: string,
  priority = 5
): IndonesianHolidayDefinition {
  return {
    id,
    name,
    themeCategory,
    greeting,
    startDateStr,
    endDateStr: addDaysToDateKey(startDateStr, 2), // Strictly 3 consecutive days (day 0, 1, 2)
    priority,
  };
}

/**
 * Fallback detection via Intl calendars for years outside the explicit lookup table (e.g. 2032+).
 */
function buildIntlFallbackHolidaysForYear(year: number): IndonesianHolidayDefinition[] {
  const list: IndonesianHolidayDefinition[] = [];
  try {
    const islamicFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      month: 'numeric',
      day: 'numeric',
    });
    const chineseFmt = new Intl.DateTimeFormat('en-u-ca-chinese', {
      month: 'numeric',
      day: 'numeric',
    });

    for (let m = 0; m < 12; m++) {
      const daysInMonth = new Date(year, m + 1, 0).getDate();
      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(year, m, d);
        const key = formatLocalDateKey(dt);

        const islParts = islamicFmt.formatToParts(dt);
        const iMonth = Number(islParts.find((p) => p.type === 'month')?.value || 0);
        const iDay = Number(islParts.find((p) => p.type === 'day')?.value || 0);

        if (iMonth === 10 && iDay === 1) {
          list.push(
            makeHoliday(
              `idul-fitri-${year}`,
              'Hari Raya Idul Fitri',
              'islami',
              key,
              'Selamat Hari Raya Idul Fitri, Mohon Maaf Lahir & Batin',
              10
            )
          );
        } else if (iMonth === 12 && iDay === 10) {
          list.push(
            makeHoliday(
              `idul-adha-${year}`,
              'Hari Raya Idul Adha',
              'islami',
              key,
              'Selamat Hari Raya Idul Adha',
              9
            )
          );
        } else if (iMonth === 1 && iDay === 1) {
          list.push(
            makeHoliday(
              `muharam-${year}`,
              'Tahun Baru Islam 1 Muharam',
              'islami',
              key,
              'Selamat Tahun Baru Islam 1 Muharam',
              7
            )
          );
        } else if (iMonth === 3 && iDay === 12) {
          list.push(
            makeHoliday(
              `maulid-${year}`,
              'Maulid Nabi Muhammad SAW',
              'islami',
              key,
              'Memperingati Maulid Nabi Muhammad SAW',
              7
            )
          );
        } else if (iMonth === 7 && iDay === 27) {
          list.push(
            makeHoliday(
              `isra-miraj-${year}`,
              'Isra Mi’raj Nabi Muhammad SAW',
              'islami',
              key,
              'Memperingati Isra Mi’raj Nabi Muhammad SAW',
              7
            )
          );
        }

        const chParts = chineseFmt.formatToParts(dt);
        const cMonth = Number(chParts.find((p) => p.type === 'month')?.value || 0);
        const cDay = Number(chParts.find((p) => p.type === 'day')?.value || 0);
        if (cMonth === 1 && cDay === 1) {
          list.push(
            makeHoliday(
              `imlek-${year}`,
              'Tahun Baru Imlek',
              'imlek',
              key,
              'Selamat Tahun Baru Imlek — Gong Xi Fa Cai',
              9
            )
          );
        }
      }
    }
  } catch {
    // Intl calendar fallback gracefully skipped if unsupported by engine
  }
  return list;
}

export function getAllIndonesianHolidaysForYear(year: number): IndonesianHolidayDefinition[] {
  const fixedHolidays: IndonesianHolidayDefinition[] = [
    makeHoliday(
      `tahun-baru-${year}`,
      'Tahun Baru Masehi',
      'nasional',
      `${year}-01-01`,
      'Selamat Tahun Baru Masehi',
      8
    ),
    makeHoliday(
      `kartini-${year}`,
      'Hari Kartini',
      'nasional',
      `${year}-04-21`,
      'Selamat Hari Kartini — Semangat Ibu & Keluarga Indonesia',
      6
    ),
    makeHoliday(
      `buruh-${year}`,
      'Hari Buruh Nasional',
      'buruh',
      `${year}-05-01`,
      'Selamat Hari Buruh Nasional',
      10
    ),
    makeHoliday(
      `hardiknas-${year}`,
      'Hari Pendidikan Nasional',
      'nasional',
      `${year}-05-02`,
      'Selamat Hari Pendidikan Nasional',
      5
    ),
    makeHoliday(
      `pancasila-${year}`,
      'Hari Lahir Pancasila',
      'nasional',
      `${year}-06-01`,
      'Selamat Hari Lahir Pancasila',
      8
    ),
    makeHoliday(
      `hari-anak-${year}`,
      'Hari Anak Nasional',
      'nasional',
      `${year}-07-23`,
      'Selamat Hari Anak Nasional — Tumbuh Sehat & Bahagia',
      7
    ),
    makeHoliday(
      `kemerdekaan-${year}`,
      'Hari Kemerdekaan Republik Indonesia',
      'kemerdekaan',
      `${year}-08-17`,
      'Dirgahayu Kemerdekaan Republik Indonesia',
      10
    ),
    makeHoliday(
      `batik-${year}`,
      'Hari Batik Nasional',
      'nasional',
      `${year}-10-02`,
      'Selamat Hari Batik Nasional — Bangga Karya Nusantara',
      7
    ),
    makeHoliday(
      `sumpah-pemuda-${year}`,
      'Hari Sumpah Pemuda',
      'kemerdekaan',
      `${year}-10-28`,
      'Selamat Hari Sumpah Pemuda',
      7
    ),
    makeHoliday(
      `pahlawan-${year}`,
      'Hari Pahlawan Nasional',
      'kemerdekaan',
      `${year}-11-10`,
      'Selamat Hari Pahlawan Nasional',
      7
    ),
    makeHoliday(
      `hari-ibu-${year}`,
      'Hari Ibu Nasional',
      'nasional',
      `${year}-12-22`,
      'Selamat Hari Ibu — Kasih Ibu Sepanjang Masa',
      8
    ),
    makeHoliday(
      `natal-${year}`,
      'Hari Raya Natal',
      'natal',
      `${year}-12-25`,
      'Selamat Hari Raya Natal & Damai Sejahtera',
      10
    ),
  ];

  const easter = getGregorianEasterSunday(year);
  const wafatYesus = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() - 2);
  const kenaikanYesus = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + 39);

  const christianHolidays: IndonesianHolidayDefinition[] = [
    makeHoliday(
      `wafat-kristus-${year}`,
      'Wafat Yesus Kristus',
      'kristiani_paskah',
      formatLocalDateKey(wafatYesus),
      'Memperingati Wafat Yesus Kristus',
      8
    ),
    makeHoliday(
      `kenaikan-kristus-${year}`,
      'Kenaikan Yesus Kristus',
      'kristiani_paskah',
      formatLocalDateKey(kenaikanYesus),
      'Selamat Memperingati Kenaikan Yesus Kristus',
      8
    ),
  ];

  const movable = MOVABLE_HOLIDAYS_BY_YEAR[year];
  const movableHolidays: IndonesianHolidayDefinition[] = movable
    ? [
        makeHoliday(
          `imlek-${year}`,
          'Tahun Baru Imlek',
          'imlek',
          movable.imlek,
          'Selamat Tahun Baru Imlek — Gong Xi Fa Cai',
          9
        ),
        ...movable.israMiraj.map((dt, idx) =>
          makeHoliday(
            `isra-miraj-${year}-${idx}`,
            'Isra Mi’raj Nabi Muhammad SAW',
            'islami',
            dt,
            'Memperingati Isra Mi’raj Nabi Muhammad SAW',
            8
          )
        ),
        makeHoliday(
          `nyepi-${year}`,
          'Hari Suci Nyepi (Tahun Baru Saka)',
          'nyepi_waisak',
          movable.nyepi,
          'Selamat Hari Suci Nyepi — Kedamaian & Ketenangan',
          9
        ),
        makeHoliday(
          `idul-fitri-${year}`,
          'Hari Raya Idul Fitri',
          'islami',
          movable.idulFitri,
          'Selamat Hari Raya Idul Fitri, Mohon Maaf Lahir & Batin',
          10
        ),
        makeHoliday(
          `waisak-${year}`,
          'Hari Raya Waisak',
          'nyepi_waisak',
          movable.waisak,
          'Selamat Hari Raya Waisak — Sabbe Satta Bhavantu Sukhitatta',
          9
        ),
        makeHoliday(
          `idul-adha-${year}`,
          'Hari Raya Idul Adha',
          'islami',
          movable.idulAdha,
          'Selamat Hari Raya Idul Adha',
          9
        ),
        makeHoliday(
          `muharam-${year}`,
          'Tahun Baru Islam 1 Muharam',
          'islami',
          movable.tahunBaruIslam,
          'Selamat Tahun Baru Islam 1 Muharam',
          8
        ),
        makeHoliday(
          `maulid-${year}`,
          'Maulid Nabi Muhammad SAW',
          'islami',
          movable.maulidNabi,
          'Memperingati Maulid Nabi Muhammad SAW',
          8
        ),
      ]
    : buildIntlFallbackHolidaysForYear(year);

  return [...fixedHolidays, ...christianHolidays, ...movableHolidays].sort((a, b) =>
    a.startDateStr.localeCompare(b.startDateStr)
  );
}

/**
 * Checks whether `targetDate` (defaults to current calendar date) falls inside any
 * 3-day Indonesian holiday window (`startDateStr` through `startDateStr + 2 days`).
 * Returns `null` on ordinary days so the default animated baby-products background is used.
 */
export function getActiveIndonesianHolidayTheme(targetDate: Date = new Date()): ActiveHolidayTheme | null {
  const todayKey = formatLocalDateKey(targetDate);
  const year = targetDate.getFullYear();

  // Check current year + previous year (handles Dec 30/31 -> Jan 1/2 3-day spillover cleanly)
  const candidates = [
    ...getAllIndonesianHolidaysForYear(year - 1),
    ...getAllIndonesianHolidaysForYear(year),
  ];

  const activeMatches: ActiveHolidayTheme[] = [];
  for (const holiday of candidates) {
    const offset = diffDaysBetweenKeys(holiday.startDateStr, todayKey);
    if (offset >= 0 && offset <= 2) {
      activeMatches.push({
        ...holiday,
        dayNumber: (offset + 1) as 1 | 2 | 3,
      });
    }
  }

  if (activeMatches.length === 0) return null;

  // Resolve overlaps cleanly (e.g. Hari Buruh 1 Mei takes precedence over Hardiknas 2 Mei on 2-3 Mei)
  activeMatches.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.dayNumber - b.dayNumber;
  });

  return activeMatches[0];
}
