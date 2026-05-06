// このファイルは2024年から2050年までの日本の祝日データを生成して保持する。
const EQUINOX_DATES = {
  2024: { spring: "2024-03-20", autumn: "2024-09-22" },
  2025: { spring: "2025-03-20", autumn: "2025-09-23" },
  2026: { spring: "2026-03-20", autumn: "2026-09-23" },
  2027: { spring: "2027-03-21", autumn: "2027-09-23" },
  2028: { spring: "2028-03-20", autumn: "2028-09-22" },
  2029: { spring: "2029-03-20", autumn: "2029-09-23" },
  2030: { spring: "2030-03-20", autumn: "2030-09-23" },
  2031: { spring: "2031-03-21", autumn: "2031-09-23" },
  2032: { spring: "2032-03-20", autumn: "2032-09-22" },
  2033: { spring: "2033-03-20", autumn: "2033-09-23" },
  2034: { spring: "2034-03-20", autumn: "2034-09-23" },
  2035: { spring: "2035-03-21", autumn: "2035-09-23" },
  2036: { spring: "2036-03-20", autumn: "2036-09-22" },
  2037: { spring: "2037-03-20", autumn: "2037-09-23" },
  2038: { spring: "2038-03-20", autumn: "2038-09-23" },
  2039: { spring: "2039-03-21", autumn: "2039-09-23" },
  2040: { spring: "2040-03-20", autumn: "2040-09-22" },
  2041: { spring: "2041-03-20", autumn: "2041-09-23" },
  2042: { spring: "2042-03-20", autumn: "2042-09-23" },
  2043: { spring: "2043-03-21", autumn: "2043-09-23" },
  2044: { spring: "2044-03-20", autumn: "2044-09-22" },
  2045: { spring: "2045-03-20", autumn: "2045-09-22" },
  2046: { spring: "2046-03-20", autumn: "2046-09-23" },
  2047: { spring: "2047-03-21", autumn: "2047-09-23" },
  2048: { spring: "2048-03-20", autumn: "2048-09-22" },
  2049: { spring: "2049-03-20", autumn: "2049-09-22" },
  2050: { spring: "2050-03-20", autumn: "2050-09-23" }
};

const HOLIDAYS_DATA = {
  version: "2025.2",
  source: "内閣府",
  holidays: buildHolidayYears(2024, 2050)
};

function buildHolidayYears(startYear, endYear) {
  const holidaysByYear = {};

  for (let year = startYear; year <= endYear; year += 1) {
    holidaysByYear[String(year)] = buildHolidaysForYear(year);
  }

  return holidaysByYear;
}

function buildHolidaysForYear(year) {
  const nationalHolidays = [
    createHoliday(formatDate(year, 1, 1), "元日", "national"),
    createHoliday(nthWeekdayOfMonth(year, 1, 1, 2), "成人の日", "national"),
    createHoliday(formatDate(year, 2, 11), "建国記念の日", "national"),
    createHoliday(formatDate(year, 2, 23), "天皇誕生日", "national"),
    createHoliday(getEquinoxDate(year, "spring"), "春分の日", "national"),
    createHoliday(formatDate(year, 4, 29), "昭和の日", "national"),
    createHoliday(formatDate(year, 5, 3), "憲法記念日", "national"),
    createHoliday(formatDate(year, 5, 4), "みどりの日", "national"),
    createHoliday(formatDate(year, 5, 5), "こどもの日", "national"),
    createHoliday(nthWeekdayOfMonth(year, 7, 1, 3), "海の日", "national"),
    createHoliday(formatDate(year, 8, 11), "山の日", "national"),
    createHoliday(nthWeekdayOfMonth(year, 9, 1, 3), "敬老の日", "national"),
    createHoliday(getEquinoxDate(year, "autumn"), "秋分の日", "national"),
    createHoliday(nthWeekdayOfMonth(year, 10, 1, 2), "スポーツの日", "national"),
    createHoliday(formatDate(year, 11, 3), "文化の日", "national"),
    createHoliday(formatDate(year, 11, 23), "勤労感謝の日", "national")
  ];

  const holidayMap = new Map();
  for (const holiday of nationalHolidays) {
    holidayMap.set(holiday.date, holiday);
  }

  addSandwichedHolidays(year, holidayMap);
  addSubstituteHolidays(year, nationalHolidays, holidayMap);

  return Array.from(holidayMap.values()).sort((left, right) => left.date.localeCompare(right.date));
}

function addSandwichedHolidays(year, holidayMap) {
  const start = new Date(`${year}-01-02T00:00:00`);
  const end = new Date(`${year}-12-30T00:00:00`);

  for (let cursor = new Date(start); cursor <= end; cursor = addDays(cursor, 1)) {
    const current = toDateString(cursor);
    const prev = toDateString(addDays(cursor, -1));
    const next = toDateString(addDays(cursor, 1));

    if (holidayMap.has(current)) {
      continue;
    }
    if (holidayMap.get(prev)?.type === "national" && holidayMap.get(next)?.type === "national") {
      holidayMap.set(current, createHoliday(current, "国民の休日", "sandwiched"));
    }
  }
}

function addSubstituteHolidays(year, nationalHolidays, holidayMap) {
  for (const holiday of nationalHolidays) {
    const holidayDate = fromDateString(holiday.date);
    if (holidayDate.getDay() !== 0) {
      continue;
    }

    let candidate = addDays(holidayDate, 1);
    while (holidayMap.has(toDateString(candidate))) {
      candidate = addDays(candidate, 1);
    }

    const candidateDateStr = toDateString(candidate);
    if (candidateDateStr.startsWith(`${year}-`)) {
      holidayMap.set(candidateDateStr, createHoliday(candidateDateStr, "振替休日", "substitute"));
    }
  }
}

function nthWeekdayOfMonth(year, month, weekday, nth) {
  const firstDate = new Date(`${formatDate(year, month, 1)}T00:00:00`);
  const firstWeekday = firstDate.getDay();
  const offset = (weekday - firstWeekday + 7) % 7;
  const day = 1 + offset + (nth - 1) * 7;
  return formatDate(year, month, day);
}

function getEquinoxDate(year, season) {
  const record = EQUINOX_DATES[year];
  if (!record) {
    throw new Error(`春分日・秋分日のデータがありません: ${year}`);
  }
  return record[season];
}

function createHoliday(date, name, type) {
  return { date, name, type };
}

function formatDate(year, month, day) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function fromDateString(dateStr) {
  return new Date(`${dateStr}T00:00:00`);
}

function toDateString(date) {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
