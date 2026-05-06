// このファイルは選択テキストから日本語・西暦表記の日付を抽出する。
const DATE_YEAR_MIN = 2000;
const DATE_YEAR_MAX = 2035;

class DateParser {
  /**
   * 日付抽出パーサーを初期化する。
   */
  constructor() {
    this.currentYear = new Date().getFullYear();
    this.yearMin = DATE_YEAR_MIN;
    this.yearMax = DATE_YEAR_MAX;
    this.patterns = [
      {
        name: "japanese-kanji",
        regex: /(?<!\d)(\d{4})年(\d{1,2})月(\d{1,2})日/g,
        parser: (match) => ({
          original: match[0],
          year: Number(match[1]),
          month: Number(match[2]),
          day: Number(match[3])
        })
      },
      {
        name: "era-kanji",
        regex: /(?<![A-Za-z0-9])(令和|平成|昭和)(元|\d{1,2})年(\d{1,2})月(\d{1,2})日/g,
        parser: (match) => ({
          original: match[0],
          year: this.convertEraYear(match[1], match[2]),
          month: Number(match[3]),
          day: Number(match[4])
        })
      },
      {
        name: "era-short",
        regex: /(?<![A-Za-z0-9])([RrHhSs])\s*(\d{1,2}|元)\.(\d{1,2})\.(\d{1,2})(?!\d)/g,
        parser: (match) => ({
          original: match[0],
          year: this.convertEraYear(match[1], match[2]),
          month: Number(match[3]),
          day: Number(match[4])
        })
      },
      {
        name: "slash",
        regex: /(?<!\d)(\d{4})\/(\d{1,2})\/(\d{1,2})(?!\d)/g,
        parser: (match) => ({
          original: match[0],
          year: Number(match[1]),
          month: Number(match[2]),
          day: Number(match[3])
        })
      },
      {
        name: "iso",
        regex: /(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g,
        parser: (match) => ({
          original: match[0],
          year: Number(match[1]),
          month: Number(match[2]),
          day: Number(match[3])
        })
      },
      {
        name: "month-day",
        regex: /(?<!\d)(\d{1,2})月(\d{1,2})日/g,
        parser: (match) => ({
          original: match[0],
          year: this.currentYear,
          month: Number(match[1]),
          day: Number(match[2])
        })
      }
    ];
  }

  /**
   * テキストから日付候補を抽出する。
   * @param {string} text
   * @returns {Array<{original:string, date:Date, formatted:string, dateStr:string}>}
   */
  extractDates(text) {
    if (typeof text !== "string" || text.trim() === "") {
      return [];
    }

    const found = new Map();

    for (const pattern of this.patterns) {
      pattern.regex.lastIndex = 0;
      let match;

      while ((match = pattern.regex.exec(text)) !== null) {
        const parsed = pattern.parser(match);
        if (!parsed || !this.isInRange(parsed.year)) {
          continue;
        }

        const date = this.createValidDate(parsed.year, parsed.month, parsed.day);
        if (!date) {
          continue;
        }

        const dateStr = this.toDateString(date);
        if (!found.has(dateStr)) {
          found.set(dateStr, {
            original: parsed.original,
            date,
            formatted: this.formatDateJP(date),
            dateStr
          });
        }
      }
    }

    return Array.from(found.values()).sort((left, right) => left.dateStr.localeCompare(right.dateStr));
  }

  /**
   * テキスト中の最初の日付を返す。
   * @param {string} text
   * @returns {Date|null}
   */
  parseFirst(text) {
    const results = this.extractDates(text);
    return results.length > 0 ? results[0].date : null;
  }

  /**
   * 元号表記を西暦へ変換する。
   * @param {string} era
   * @param {string|number} eraYear
   * @returns {number}
   */
  convertEraYear(era, eraYear) {
    const normalizedEra = String(era).toUpperCase();
    const yearValue = eraYear === "元" ? 1 : Number(eraYear);

    if (normalizedEra === "令和" || normalizedEra === "R") {
      return yearValue + 2018;
    }
    if (normalizedEra === "平成" || normalizedEra === "H") {
      return yearValue + 1988;
    }
    if (normalizedEra === "昭和" || normalizedEra === "S") {
      return yearValue + 1925;
    }

    return NaN;
  }

  /**
   * 妥当なDateを生成する。
   * @param {number} year
   * @param {number} month
   * @param {number} day
   * @returns {Date|null}
   */
  createValidDate(year, month, day) {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
      return null;
    }
    if (month < 1 || month > 12 || day < 1 || day > 31) {
      return null;
    }

    const date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    date.setHours(0, 0, 0, 0);
    return date;
  }

  /**
   * 対応年範囲内かを判定する。
   * @param {number} year
   * @returns {boolean}
   */
  isInRange(year) {
    return Number.isInteger(year) && year >= this.yearMin && year <= this.yearMax;
  }

  /**
   * DateをYYYY-MM-DDへ変換する。
   * @param {Date} date
   * @returns {string}
   */
  toDateString(date) {
    return [
      String(date.getFullYear()).padStart(4, "0"),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
  }

  /**
   * Dateを日本語表示へ変換する。
   * @param {Date} date
   * @returns {string}
   */
  formatDateJP(date) {
    const weekdayLabels = ["日", "月", "火", "水", "木", "金", "土"];
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日（${weekdayLabels[date.getDay()]}）`;
  }
}

const dateParser = new DateParser();
