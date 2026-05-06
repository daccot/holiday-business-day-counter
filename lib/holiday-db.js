// このファイルは祝日データの検索とカスタム祝日の管理を担当する。
class HolidayDatabase {
  /**
   * 祝日DBを初期化する。
   */
  constructor() {
    this.storageKey = "customHolidays";
    this.holidayMap = new Map();
    this.customHolidayMap = new Map();
    this.ready = this.initialize();
  }

  /**
   * ベース祝日とカスタム祝日を読み込む。
   * @returns {Promise<void>}
   */
  async initialize() {
    this.cacheBaseHolidays();
    await this.loadCustomHolidays();
  }

  /**
   * 内蔵祝日データをMapへキャッシュする。
   * @returns {void}
   */
  cacheBaseHolidays() {
    const years = Object.keys(HOLIDAYS_DATA.holidays);
    for (const year of years) {
      const holidays = HOLIDAYS_DATA.holidays[year];
      for (const holiday of holidays) {
        this.holidayMap.set(holiday.date, { ...holiday, custom: false });
      }
    }
  }

  /**
   * storage.localからカスタム祝日を読み込む。
   * @returns {Promise<void>}
   */
  async loadCustomHolidays() {
    if (
      typeof chrome === "undefined" ||
      !chrome.storage ||
      !chrome.storage.local ||
      typeof chrome.storage.local.get !== "function"
    ) {
      return;
    }

    try {
      const result = await chrome.storage.local.get(this.storageKey);
      const stored = Array.isArray(result?.[this.storageKey]) ? result[this.storageKey] : [];
      for (const item of stored) {
        if (!this.isValidDateString(item?.date) || typeof item?.name !== "string" || item.name.trim() === "") {
          continue;
        }
        const normalized = {
          date: item.date,
          name: item.name.trim(),
          type: item.type === "substitute" || item.type === "sandwiched" ? item.type : "national",
          custom: true
        };
        this.customHolidayMap.set(normalized.date, normalized);
        this.holidayMap.set(normalized.date, normalized);
      }
    } catch (error) {
      console.warn("カスタム祝日の読み込みに失敗しました。", error);
    }
  }

  /**
   * 指定日が祝日かを判定する。
   * @param {string} dateStr
   * @returns {boolean}
   */
  isHoliday(dateStr) {
    if (!this.isValidDateString(dateStr)) {
      return false;
    }
    return this.holidayMap.has(dateStr);
  }

  /**
   * 指定日の祝日名を返す。
   * @param {string} dateStr
   * @returns {string|null}
   */
  getHolidayName(dateStr) {
    if (!this.isValidDateString(dateStr)) {
      return null;
    }
    return this.holidayMap.get(dateStr)?.name || null;
  }

  /**
   * 指定年の祝日一覧を返す。
   * @param {string|number} year
   * @returns {Array<{date:string,name:string,type:string}>}
   */
  getHolidaysByYear(year) {
    const yearStr = String(year);
    const holidays = [];

    for (const holiday of this.holidayMap.values()) {
      if (holiday.date.startsWith(`${yearStr}-`)) {
        holidays.push({
          date: holiday.date,
          name: holiday.name,
          type: holiday.type
        });
      }
    }

    holidays.sort((left, right) => left.date.localeCompare(right.date));
    return holidays;
  }

  /**
   * カスタム祝日をメモリへ追加する。
   * @param {string} dateStr
   * @param {string} name
   * @returns {void}
   */
  addCustomHoliday(dateStr, name) {
    if (!this.isValidDateString(dateStr)) {
      throw new Error("dateStrはYYYY-MM-DD形式で指定してください。");
    }
    if (typeof name !== "string" || name.trim() === "") {
      throw new Error("nameを指定してください。");
    }

    const holiday = {
      date: dateStr,
      name: name.trim(),
      type: "national",
      custom: true
    };

    this.customHolidayMap.set(dateStr, holiday);
    this.holidayMap.set(dateStr, holiday);
  }

  /**
   * YYYY-MM-DD形式の妥当性を検証する。
   * @param {string} dateStr
   * @returns {boolean}
   */
  isValidDateString(dateStr) {
    if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return false;
    }

    const date = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
      return false;
    }

    return date.toISOString().slice(0, 10) === dateStr;
  }
}

const holidayDB = new HolidayDatabase();
