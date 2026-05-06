// このファイルはWebページ上に表示する営業日カウンターのインラインUIを提供する。
const POPUP_WIDTH = 320;
const POPUP_MARGIN = 8;
const POPUP_OFFSET_Y = 10;
const MAX_SKIP_DISPLAY = 4;
const MAX_HISTORY = 20;
const MAX_INLINE_BUSINESS_DAYS = 3650;

class InlinePopupUI {
  /**
   * インラインポップアップUIを初期化する。
   */
  constructor() {
    this.container = null;
    this.currentDates = [];
    this.selectedDate = null;
    this.businessDays = 5;
    this.direction = 1;
    this.includeStart = false;
    this.boundDocumentHandler = null;
    this.boundKeyHandler = null;
  }

  /**
   * ポップアップを表示する。
   * @param {Array<{original:string,date:Date,formatted:string,dateStr:string}>} dates
   * @param {{x:number, y:number}} position
   * @returns {void}
   */
  show(dates, position) {
    this.remove();

    this.currentDates = Array.isArray(dates) ? dates : [];
    this.selectedDate = this.currentDates[0]?.date ? new Date(this.currentDates[0].date) : null;
    this.businessDays = 5;
    this.direction = 1;
    this.includeStart = false;

    this.container = document.createElement("div");
    this.container.id = "biz-day-popup";
    this.container.innerHTML = this._buildHTML(this.currentDates);
    document.body.appendChild(this.container);

    this._positionPopup(position);
    this._bindEvents();
    this._calculate();
  }

  /**
   * ポップアップとイベントを破棄する。
   * @returns {void}
   */
  remove() {
    if (this.boundDocumentHandler) {
      document.removeEventListener("mousedown", this.boundDocumentHandler, true);
      this.boundDocumentHandler = null;
    }
    if (this.boundKeyHandler) {
      document.removeEventListener("keydown", this.boundKeyHandler, true);
      this.boundKeyHandler = null;
    }
    if (this.container) {
      this.container.remove();
      this.container = null;
    }
  }

  /**
   * ポップアップHTMLを組み立てる。
   * @param {Array<{original:string,date:Date,formatted:string,dateStr:string}>} dates
   * @returns {string}
   */
  _buildHTML(dates) {
    const options = dates
      .map((item, index) => {
        const selected = index === 0 ? " selected" : "";
        return `<option value="${this._escapeHTML(item.dateStr)}"${selected}>${this._escapeHTML(item.formatted)} (${this._escapeHTML(item.original)})</option>`;
      })
      .join("");

    const baseDateMarkup = dates.length > 1
      ? `
        <select class="biz-day-select" data-role="date-select">
          ${options}
        </select>
      `
      : `<div class="biz-day-static">${this._escapeHTML(dates[0]?.formatted || "日付なし")}</div>`;

    return `
      <div class="biz-day-card" role="dialog" aria-label="営業日カウンター">
        <div class="biz-day-header">
          <div class="biz-day-title">営業日カウンター</div>
          <button type="button" class="biz-day-close" data-action="close" aria-label="閉じる">×</button>
        </div>
        <div class="biz-day-body">
          <div class="biz-day-section">
            <label class="biz-day-label">起点日</label>
            ${baseDateMarkup}
          </div>
          <div class="biz-day-section">
            <label class="biz-day-label">計算設定</label>
            <div class="biz-day-controls">
              <button type="button" class="biz-day-direction is-active" data-direction="1">後▶</button>
              <button type="button" class="biz-day-direction" data-direction="-1">◀前</button>
              <input type="number" class="biz-day-number" data-role="business-days" min="0" max="${MAX_INLINE_BUSINESS_DAYS}" value="${this.businessDays}">
              <span class="biz-day-unit">営業日</span>
            </div>
          </div>
          <div class="biz-day-section biz-day-option-row">
            <label class="biz-day-checkbox">
              <input type="checkbox" data-role="include-start">
              <span>起点日を含める</span>
            </label>
          </div>
          <div class="biz-day-result" data-role="result">
            <div class="biz-day-result-date">計算中...</div>
            <div class="biz-day-result-meta"></div>
            <div class="biz-day-skip-list"></div>
          </div>
          <div class="biz-day-actions">
            <button type="button" class="biz-day-action" data-action="copy">コピー</button>
            <button type="button" class="biz-day-action" data-action="notify">通知</button>
            <button type="button" class="biz-day-action" data-action="history">履歴</button>
          </div>
          <div class="biz-day-feedback" data-role="feedback" aria-live="polite"></div>
        </div>
      </div>
    `;
  }

  /**
   * ポップアップを選択位置付近へ配置する。
   * @param {{x:number, y:number}} position
   * @returns {void}
   */
  _positionPopup(position) {
    if (!this.container) {
      return;
    }

    const viewportX = Math.max(8, Number(position?.x) || 0);
    const viewportY = Math.max(8, Number(position?.y) || 0);
    const popupRect = this.container.getBoundingClientRect();
    const popupWidth = popupRect.width || POPUP_WIDTH;
    const popupHeight = popupRect.height || 240;
    let left = viewportX;
    let top = viewportY + POPUP_OFFSET_Y;

    if (left + popupWidth + POPUP_MARGIN > window.innerWidth) {
      left = Math.max(POPUP_MARGIN, window.innerWidth - popupWidth - POPUP_MARGIN);
    }
    if (top + popupHeight + POPUP_MARGIN > window.innerHeight) {
      top = Math.max(POPUP_MARGIN, viewportY - popupHeight - POPUP_OFFSET_Y);
    }

    this.container.style.left = `${left + window.scrollX}px`;
    this.container.style.top = `${top + window.scrollY}px`;
  }

  /**
   * ポップアップ内イベントを登録する。
   * @returns {void}
   */
  _bindEvents() {
    if (!this.container) {
      return;
    }

    this.container.addEventListener("click", (event) => {
      const target = event.target.closest("[data-action], [data-direction]");
      if (!target) {
        return;
      }

      if (target.dataset.action === "close") {
        this.remove();
        return;
      }
      if (target.dataset.action === "copy") {
        this._copyResult();
        return;
      }
      if (target.dataset.action === "notify") {
        this._showFeedback("通知機能はPhase 3で実装予定です。");
        return;
      }
      if (target.dataset.action === "history") {
        this._showHistoryPreview();
        return;
      }
      if (target.dataset.direction) {
        this.direction = Number(target.dataset.direction) === -1 ? -1 : 1;
        this.container.querySelectorAll("[data-direction]").forEach((button) => {
          button.classList.toggle("is-active", Number(button.dataset.direction) === this.direction);
        });
        this._calculate();
      }
    });

    const dateSelect = this.container.querySelector('[data-role="date-select"]');
    if (dateSelect) {
      dateSelect.addEventListener("change", (event) => {
        const selected = this.currentDates.find((item) => item.dateStr === event.target.value);
        this.selectedDate = selected ? new Date(selected.date) : this.selectedDate;
        this._calculate();
      });
    }

    const businessDaysInput = this.container.querySelector('[data-role="business-days"]');
    businessDaysInput.addEventListener("input", (event) => {
      const nextValue = Math.max(0, Number(event.target.value) || 0);
      this.businessDays = nextValue;
      event.target.value = String(nextValue);
      this._calculate();
    });

    const includeStartInput = this.container.querySelector('[data-role="include-start"]');
    includeStartInput.addEventListener("change", (event) => {
      this.includeStart = Boolean(event.target.checked);
      this._calculate();
    });

    this.boundDocumentHandler = (event) => {
      if (this.container && !this.container.contains(event.target)) {
        this.remove();
      }
    };
    document.addEventListener("mousedown", this.boundDocumentHandler, true);

    this.boundKeyHandler = (event) => {
      if (event.key === "Escape") {
        this.remove();
      }
    };
    document.addEventListener("keydown", this.boundKeyHandler, true);
  }

  /**
   * 現在の設定で営業日計算を実行し、結果を表示する。
   * @returns {void}
   */
  _calculate() {
    if (!this.container || !this.selectedDate) {
      return;
    }

    const resultDate = this.container.querySelector(".biz-day-result-date");
    const resultMeta = this.container.querySelector(".biz-day-result-meta");
    const skipList = this.container.querySelector(".biz-day-skip-list");

    try {
      const signedDays = this.businessDays * this.direction;
      const result = businessCalc.addBusinessDays(this.selectedDate, signedDays, this.includeStart);
      const targetDate = result.date;
      const skipItems = result.skipped.slice(0, MAX_SKIP_DISPLAY);
      const remainingSkipCount = Math.max(0, result.skipped.length - skipItems.length);

      resultDate.textContent = businessCalc.formatDateJP(targetDate);
      resultMeta.textContent = `${this.businessDays}営業日${this.direction > 0 ? "後" : "前"} / 暦日換算 ${result.actualDays}日`;

      const skipMarkup = skipItems
        .map((item) => `<div class="biz-day-skip-item">${this._escapeHTML(item.display)}: ${this._escapeHTML(item.reason || "対象外")}</div>`)
        .join("");
      const moreMarkup = remainingSkipCount > 0
        ? `<div class="biz-day-skip-item biz-day-skip-more">他${remainingSkipCount}件</div>`
        : "";

      skipList.innerHTML = result.skipped.length > 0
        ? `<div class="biz-day-skip-title">スキップ日</div>${skipMarkup}${moreMarkup}`
        : `<div class="biz-day-skip-empty">スキップされた日はありません。</div>`;

      this._saveHistory({
        baseDate: businessCalc.toDateString(this.selectedDate),
        targetDate: businessCalc.toDateString(targetDate),
        businessDays: this.businessDays,
        direction: this.direction,
        includeStart: this.includeStart,
        calculatedAt: new Date().toISOString()
      });
    } catch (error) {
      resultDate.textContent = "計算できませんでした。";
      resultMeta.textContent = error.message;
      skipList.innerHTML = "";
    }
  }

  /**
   * 現在の結果をクリップボードへコピーする。
   * @returns {Promise<void>}
   */
  async _copyResult() {
    if (!this.container) {
      return;
    }

    const dateText = this.container.querySelector(".biz-day-result-date")?.textContent || "";
    const metaText = this.container.querySelector(".biz-day-result-meta")?.textContent || "";
    const text = [dateText, metaText].filter(Boolean).join("\n");

    if (!text) {
      this._showFeedback("コピー対象がありません。");
      return;
    }

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        this._fallbackCopy(text);
      }
      this._showFeedback("結果をコピーしました。");
    } catch (error) {
      this._showFeedback(`コピーに失敗しました。${error.message}`);
    }
  }

  /**
   * execCommandを用いたコピーのフォールバック。
   * @param {string} text
   * @returns {void}
   */
  _fallbackCopy(text) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }

  /**
   * 計算履歴を保存する。
   * @param {object} entry
   * @returns {Promise<void>}
   */
  _saveHistory(entry) {
    if (
      typeof chrome === "undefined" ||
      !chrome.storage ||
      !chrome.storage.local ||
      typeof chrome.storage.local.get !== "function" ||
      typeof chrome.storage.local.set !== "function"
    ) {
      return;
    }

    chrome.storage.local.get("bizDayHistory").then((result) => {
      const current = Array.isArray(result?.bizDayHistory) ? result.bizDayHistory : [];
      const next = [entry, ...current].slice(0, MAX_HISTORY);
      return chrome.storage.local.set({ bizDayHistory: next });
    }).catch(() => undefined);
  }

  /**
   * 直近履歴の概要を表示する。
   * @returns {void}
   */
  _showHistoryPreview() {
    if (
      typeof chrome === "undefined" ||
      !chrome.storage ||
      !chrome.storage.local ||
      typeof chrome.storage.local.get !== "function"
    ) {
      this._showFeedback("履歴はまだありません。");
      return;
    }

    chrome.storage.local.get("bizDayHistory").then((result) => {
      const history = Array.isArray(result?.bizDayHistory) ? result.bizDayHistory : [];
      if (history.length === 0) {
        this._showFeedback("履歴はまだありません。");
        return;
      }

      const latest = history[0];
      this._showFeedback(`直近履歴: ${latest.baseDate} → ${latest.targetDate}`);
    }).catch(() => {
      this._showFeedback("履歴を取得できませんでした。");
    });
  }

  /**
   * 補助メッセージを表示する。
   * @param {string} message
   * @returns {void}
   */
  _showFeedback(message) {
    const feedback = this.container?.querySelector('[data-role="feedback"]');
    if (feedback) {
      feedback.textContent = message;
    }
  }

  /**
   * HTMLエスケープを行う。
   * @param {string} value
   * @returns {string}
   */
  _escapeHTML(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
}

const inlinePopupUI = new InlinePopupUI();
