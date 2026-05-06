// このファイルは営業日判定と営業日加減算のコアロジックを提供する。
const MAX_ITERATION_BUFFER = 500;

class BusinessDayCalculator {
  /**
   * 営業日計算クラスを初期化する。
   * @param {HolidayDatabase} holidayDB
   */
  constructor(holidayDB) {
    this.holidayDB = holidayDB;
    this.workdays = [1, 2, 3, 4, 5];
    this.weekdayLabels = ["日", "月", "火", "水", "木", "金", "土"];
  }

  /**
   * 指定日が営業日かを判定する。
   * @param {Date|string|number} date
   * @returns {boolean}
   */
  isBusinessDay(date) {
    const normalized = this.normalizeDate(date);
    const dayOfWeek = normalized.getDay();
    const dateStr = this.toDateString(normalized);

    return this.workdays.includes(dayOfWeek) && !this.holidayDB.isHoliday(dateStr);
  }

  /**
   * 指定営業日数を加減算する。
   * @param {Date|string|number} startDate
   * @param {number} businessDays
   * @param {boolean} includeStart
   * @returns {{date: Date, skipped: Array<{date:string, reason:string|null, display:string}>, actualDays:number}}
   */
  addBusinessDays(startDate, businessDays, includeStart = false) {
    const start = this.normalizeDate(startDate);
    const direction = businessDays >= 0 ? 1 : -1;
    const targetCount = Math.abs(businessDays);
    const maxIterations = targetCount + MAX_ITERATION_BUFFER;
    const skipped = [];
    let counted = 0;
    let actualDays = 0;
    let iterations = 0;
    let cursor = new Date(start);

    if (targetCount === 0) {
      if (!includeStart) {
        return { date: cursor, skipped, actualDays: 0 };
      }
      if (this.isBusinessDay(cursor)) {
        return { date: cursor, skipped, actualDays: 0 };
      }
    }

    if (includeStart) {
      if (this.isBusinessDay(cursor)) {
        counted += 1;
        if (counted === targetCount && targetCount > 0) {
          return { date: cursor, skipped, actualDays: 0 };
        }
      } else {
        skipped.push(this.createSkipEntry(cursor));
      }
    }

    while (counted < targetCount || (targetCount === 0 && !this.isBusinessDay(cursor))) {
      if (iterations >= maxIterations) {
        throw new Error("営業日計算が上限回数に達しました。入力値を確認してください。");
      }

      cursor = this.addDays(cursor, direction);
      actualDays += 1;
      iterations += 1;

      if (this.isBusinessDay(cursor)) {
        counted += 1;
        if (targetCount === 0) {
          break;
        }
      } else {
        skipped.push(this.createSkipEntry(cursor));
      }
    }

    return {
      date: cursor,
      skipped,
      actualDays
    };
  }

  /**
   * 2日付間の営業日数を返す。
   * @param {Date|string|number} startDate
   * @param {Date|string|number} endDate
   * @returns {number}
   */
  countBusinessDays(startDate, endDate) {
    const start = this.normalizeDate(startDate);
    const end = this.normalizeDate(endDate);
    const sameDay = this.toDateString(start) === this.toDateString(end);

    if (sameDay) {
      return this.isBusinessDay(start) ? 1 : 0;
    }

    const direction = start < end ? 1 : -1;
    const cursor = new Date(start);
    let count = 0;

    while (true) {
      if (this.isBusinessDay(cursor)) {
        count += 1;
      }

      if (this.toDateString(cursor) === this.toDateString(end)) {
        break;
      }

      cursor.setDate(cursor.getDate() + direction);
    }

    return direction > 0 ? count : -count;
  }

  /**
   * DateをYYYY-MM-DDへ変換する。
   * @param {Date|string|number} date
   * @returns {string}
   */
  toDateString(date) {
    const normalized = this.normalizeDate(date);
    return [
      String(normalized.getFullYear()).padStart(4, "0"),
      String(normalized.getMonth() + 1).padStart(2, "0"),
      String(normalized.getDate()).padStart(2, "0")
    ].join("-");
  }

  /**
   * Dateを日本語表示へ変換する。
   * @param {Date|string|number} date
   * @returns {string}
   */
  formatDateJP(date) {
    const normalized = this.normalizeDate(date);
    const weekday = this.weekdayLabels[normalized.getDay()];
    return `${normalized.getFullYear()}年${normalized.getMonth() + 1}月${normalized.getDate()}日（${weekday}）`;
  }

  /**
   * 営業日でない理由を返す。
   * @param {Date|string|number} date
   * @returns {string|null}
   */
  getSkipReason(date) {
    const normalized = this.normalizeDate(date);
    const dayOfWeek = normalized.getDay();

    if (dayOfWeek === 0) {
      return "日曜日";
    }
    if (dayOfWeek === 6) {
      return "土曜日";
    }

    const holidayName = this.holidayDB.getHolidayName(this.toDateString(normalized));
    return holidayName || null;
  }

  /**
   * 日付入力を0時固定のDateへ正規化する。
   * @param {Date|string|number} date
   * @returns {Date}
   */
  normalizeDate(date) {
    const normalized = new Date(date);
    if (Number.isNaN(normalized.getTime())) {
      throw new Error("有効な日付を指定してください。");
    }
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  }

  /**
   * 指定日数だけ日付を加減算する。
   * @param {Date} date
   * @param {number} days
   * @returns {Date}
   */
  addDays(date, days) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    next.setHours(0, 0, 0, 0);
    return next;
  }

  /**
   * スキップ表示用のオブジェクトを生成する。
   * @param {Date} date
   * @returns {{date:string, reason:string|null, display:string}}
   */
  createSkipEntry(date) {
    return {
      date: this.toDateString(date),
      reason: this.getSkipReason(date),
      display: this.formatDateJP(date)
    };
  }
}

// 2025年4月25日(金) + 5営業日 = 2025年5月7日(水) ※GW期間スキップ
// 2025年5月7日(水) - 3営業日 = 2025年4月30日(水)

const businessCalc = new BusinessDayCalculator(holidayDB);
