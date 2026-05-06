// このファイルはツールバーポップアップの初期化と各機能のイベント制御を担当する。
document.addEventListener("DOMContentLoaded", async () => {
  const HISTORY_KEY = "bizDayHistory";
  const CUSTOM_KEY = "customHolidays";
  const MAX_HISTORY = 20;
  const HOLIDAY_YEAR_START = 2020;
  const HOLIDAY_YEAR_END = 2030;
  const DEFAULT_NOTIFY_DELAY_MS = 60 * 60 * 1000;

  await holidayDB.ready;
  const statusBar = document.getElementById("status-bar");

  const state = {
    direction: 1,
    lastCalcResult: null
  };

  const elements = {
    tabs: [...document.querySelectorAll(".popup-tab")],
    panels: [...document.querySelectorAll(".tab-panel")],
    calcStartDate: document.getElementById("calc-start-date"),
    calcBusinessDays: document.getElementById("calc-business-days"),
    calcIncludeStart: document.getElementById("calc-include-start"),
    calcRunButton: document.getElementById("calc-run-button"),
    calcCopyButton: document.getElementById("calc-copy-button"),
    calcResultBox: document.getElementById("calc-result-box"),
    notifyDatetime: document.getElementById("notify-datetime"),
    notifyButton: document.getElementById("notify-button"),
    countStartDate: document.getElementById("count-start-date"),
    countEndDate: document.getElementById("count-end-date"),
    countRunButton: document.getElementById("count-run-button"),
    countResultBox: document.getElementById("count-result-box"),
    holidayYearSelect: document.getElementById("holiday-year-select"),
    holidayList: document.getElementById("holiday-list"),
    customHolidayDate: document.getElementById("custom-holiday-date"),
    customHolidayName: document.getElementById("custom-holiday-name"),
    customHolidayAddButton: document.getElementById("custom-holiday-add-button"),
    customHolidayList: document.getElementById("custom-holiday-list"),
    historyList: document.getElementById("history-list"),
    historyClearButton: document.getElementById("history-clear-button"),
    directionButtons: [...document.querySelectorAll("[data-direction]")]
  };

  initializeDefaults();
  bindEvents();
  renderHolidayYears();
  renderHolidayList();
  await renderCustomHolidayList();
  await renderHistoryList();

  function initializeDefaults() {
    const today = new Date();
    const todayStr = businessCalc.toDateString(today);
    elements.calcStartDate.value = todayStr;
    elements.countStartDate.value = todayStr;
    elements.countEndDate.value = todayStr;
    elements.holidayYearSelect.value = String(today.getFullYear());
    elements.notifyDatetime.value = toDateTimeLocalValue(new Date(Date.now() + DEFAULT_NOTIFY_DELAY_MS));
  }

  function bindEvents() {
    elements.tabs.forEach((tab) => {
      tab.addEventListener("click", () => switchTab(tab.dataset.tab));
    });

    elements.directionButtons.forEach((button) => {
      button.addEventListener("click", () => {
        state.direction = Number(button.dataset.direction) === -1 ? -1 : 1;
        elements.directionButtons.forEach((item) => {
          item.classList.toggle("is-active", Number(item.dataset.direction) === state.direction);
        });
      });
    });

    elements.calcRunButton.addEventListener("click", handleRunCalculation);
    elements.calcCopyButton.addEventListener("click", copyCalculationResult);
    elements.notifyButton.addEventListener("click", handleSetNotification);
    elements.countRunButton.addEventListener("click", handleCountBusinessDays);
    elements.holidayYearSelect.addEventListener("change", renderHolidayList);
    elements.customHolidayAddButton.addEventListener("click", handleAddCustomHoliday);
    elements.historyClearButton.addEventListener("click", handleClearHistory);
  }

  function switchTab(tabName) {
    elements.tabs.forEach((tab) => {
      tab.classList.toggle("is-active", tab.dataset.tab === tabName);
    });
    elements.panels.forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.panel === tabName);
    });
  }

  function handleRunCalculation() {
    try {
      const startDate = parseDateInput(elements.calcStartDate.value);
      const businessDays = clampBusinessDays(elements.calcBusinessDays.value);
      const includeStart = elements.calcIncludeStart.checked;
      const signedDays = businessDays * state.direction;
      const result = businessCalc.addBusinessDays(startDate, signedDays, includeStart);
      const targetDate = result.date;
      const skipText = result.skipped.length > 0
        ? result.skipped.slice(0, 4).map((item) => `${item.display}: ${item.reason}`).join(" / ")
        : "スキップされた日はありません。";

      state.lastCalcResult = {
        baseDate: businessCalc.toDateString(startDate),
        targetDate: businessCalc.toDateString(targetDate),
        businessDays,
        direction: state.direction,
        includeStart,
        actualDays: result.actualDays,
        skipped: result.skipped
      };

      elements.calcResultBox.querySelector(".result-main").textContent = businessCalc.formatDateJP(targetDate);
      elements.calcResultBox.querySelector(".result-sub").textContent =
        `${businessDays}営業日${state.direction > 0 ? "後" : "前"} / 暦日換算 ${result.actualDays}日`;
      elements.calcResultBox.querySelector(".result-skips").textContent = skipText;

      saveHistory({
        kind: "calc",
        baseDate: state.lastCalcResult.baseDate,
        targetDate: state.lastCalcResult.targetDate,
        businessDays,
        direction: state.direction,
        includeStart,
        calculatedAt: new Date().toISOString()
      }).then(renderHistoryList);

      setStatus("計算が完了しました。");
    } catch (error) {
      setStatus(error.message);
    }
  }

  async function copyCalculationResult() {
    if (!state.lastCalcResult) {
      setStatus("先に計算を実行してください。");
      return;
    }

    const text = [
      `起点日: ${state.lastCalcResult.baseDate}`,
      `結果日: ${state.lastCalcResult.targetDate}`,
      `${state.lastCalcResult.businessDays}営業日${state.lastCalcResult.direction > 0 ? "後" : "前"}`
    ].join("\n");

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        fallbackCopy(text);
      }
      setStatus("計算結果をコピーしました。");
    } catch (error) {
      setStatus(`コピーに失敗しました。${error.message}`);
    }
  }

  function handleCountBusinessDays() {
    try {
      const startDate = parseDateInput(elements.countStartDate.value);
      const endDate = parseDateInput(elements.countEndDate.value);
      const count = businessCalc.countBusinessDays(startDate, endDate);

      elements.countResultBox.querySelector(".result-main").textContent = `${count}営業日`;
      elements.countResultBox.querySelector(".result-sub").textContent =
        `${businessCalc.formatDateJP(startDate)} から ${businessCalc.formatDateJP(endDate)} まで`;

      saveHistory({
        kind: "count",
        baseDate: businessCalc.toDateString(startDate),
        targetDate: businessCalc.toDateString(endDate),
        count,
        calculatedAt: new Date().toISOString()
      }).then(renderHistoryList);

      setStatus("営業日数を算出しました。");
    } catch (error) {
      setStatus(error.message);
    }
  }

  function renderHolidayYears() {
    const years = [];
    for (let year = HOLIDAY_YEAR_START; year <= HOLIDAY_YEAR_END; year += 1) {
      years.push(`<option value="${year}">${year}年</option>`);
    }
    elements.holidayYearSelect.innerHTML = years.join("");
    const todayYear = String(new Date().getFullYear());
    elements.holidayYearSelect.value = Number(todayYear) >= HOLIDAY_YEAR_START && Number(todayYear) <= HOLIDAY_YEAR_END ? todayYear : "2025";
  }

  function renderHolidayList() {
    const year = elements.holidayYearSelect.value;
    const holidays = holidayDB.getHolidaysByYear(year);

    if (holidays.length === 0) {
      elements.holidayList.innerHTML = `<div class="holiday-item"><div class="holiday-item-title">${year}年の祝日データはありません。</div></div>`;
      return;
    }

    elements.holidayList.innerHTML = holidays.map((holiday) => `
      <div class="holiday-item">
        <div class="holiday-item-title">${holiday.name}</div>
        <div class="holiday-item-meta">${holiday.date} / ${typeLabel(holiday.type)}</div>
      </div>
    `).join("");
  }

  async function handleAddCustomHoliday() {
    const date = elements.customHolidayDate.value;
    const name = elements.customHolidayName.value.trim();

    if (!date) {
      setStatus("カスタム休業日の日付を入力してください。");
      return;
    }
    if (!name) {
      setStatus("カスタム休業日の名称を入力してください。");
      return;
    }

    try {
      holidayDB.addCustomHoliday(date, name);
      const current = await getStorageArray(CUSTOM_KEY);
      const next = [...current.filter((item) => item.date !== date), { date, name, type: "national" }]
        .sort((left, right) => left.date.localeCompare(right.date));
      try {
        await chrome.storage.local.set({ [CUSTOM_KEY]: next });
      } catch (error) {
        throw new Error(`カスタム休業日を保存できませんでした。${error.message}`);
      }
      elements.customHolidayName.value = "";
      await renderCustomHolidayList();
      renderHolidayList();
      setStatus("カスタム休業日を追加しました。");
    } catch (error) {
      setStatus(error.message);
    }
  }

  async function renderCustomHolidayList() {
    const customHolidays = await getStorageArray(CUSTOM_KEY);
    if (customHolidays.length === 0) {
      elements.customHolidayList.innerHTML = `<div class="custom-item"><div class="custom-item-title">登録済みのカスタム休業日はありません。</div></div>`;
      return;
    }

    elements.customHolidayList.innerHTML = customHolidays.map((item) => `
      <div class="custom-item">
        <div class="custom-item-title">${escapeHTML(item.name || "")}</div>
        <div class="custom-item-meta">${escapeHTML(item.date || "")}</div>
      </div>
    `).join("");
  }

  async function renderHistoryList() {
    const history = await getStorageArray(HISTORY_KEY);
    const latestTen = history.slice(0, 10);

    if (latestTen.length === 0) {
      elements.historyList.innerHTML = `<div class="history-item"><div class="history-item-title">履歴はまだありません。</div></div>`;
      return;
    }

    elements.historyList.innerHTML = latestTen.map((item) => `
      <div class="history-item">
        <div class="history-item-title">${item.kind === "count" ? "営業日数の逆算" : "営業日計算"}</div>
        <div class="history-item-meta">${buildHistoryLabel(item)}</div>
      </div>
    `).join("");
  }

  async function handleClearHistory() {
    try {
      await chrome.storage.local.set({ [HISTORY_KEY]: [] });
    } catch (error) {
      setStatus(`履歴をクリアできませんでした。${error.message}`);
      return;
    }
    await renderHistoryList();
    setStatus("履歴をクリアしました。");
  }

  async function handleSetNotification() {
    if (!state.lastCalcResult) {
      setStatus("通知を設定する前に計算を実行してください。");
      return;
    }

    const datetimeValue = elements.notifyDatetime.value;
    if (!datetimeValue) {
      setStatus("通知日時を入力してください。");
      return;
    }

    const when = new Date(datetimeValue).getTime();
    try {
      const response = await chrome.runtime.sendMessage({
        type: "SET_ALARM",
        alarmId: `bizday-${Date.now()}`,
        when,
        notification: {
          title: "営業日カウンター",
          message: `${state.lastCalcResult.baseDate} から ${state.lastCalcResult.businessDays}営業日${state.lastCalcResult.direction > 0 ? "後" : "前"}は ${state.lastCalcResult.targetDate} です。`
        }
      });

      if (!response?.ok) {
        throw new Error(response?.error || "通知を設定できませんでした。");
      }
      setStatus("通知を設定しました。");
    } catch (error) {
      setStatus(error.message);
    }
  }

  async function saveHistory(entry) {
    const current = await getStorageArray(HISTORY_KEY);
    const next = [entry, ...current].slice(0, MAX_HISTORY);
    try {
      await chrome.storage.local.set({ [HISTORY_KEY]: next });
    } catch (error) {
      setStatus(`履歴を保存できませんでした。${error.message}`);
    }
  }

  async function getStorageArray(key) {
    try {
      const result = await chrome.storage.local.get(key);
      return Array.isArray(result?.[key]) ? result[key] : [];
    } catch (error) {
      setStatus(`保存データを取得できませんでした。${error.message}`);
      return [];
    }
  }

  function parseDateInput(value) {
    if (!value) {
      throw new Error("日付を入力してください。");
    }
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
      throw new Error("有効な日付を指定してください。");
    }
    return date;
  }

  function clampBusinessDays(value) {
    const number = Number(value);
    if (!Number.isFinite(number) || number < 1 || number > 365) {
      throw new Error("営業日数は1から365の範囲で入力してください。");
    }
    return Math.floor(number);
  }

  function buildHistoryLabel(item) {
    if (item.kind === "count") {
      return `${escapeHTML(item.baseDate)} 〜 ${escapeHTML(item.targetDate)} / ${item.count}営業日`;
    }
    return `${escapeHTML(item.baseDate)} → ${escapeHTML(item.targetDate)} / ${item.businessDays}営業日${item.direction > 0 ? "後" : "前"}`;
  }

  function typeLabel(type) {
    if (type === "substitute") {
      return "振替休日";
    }
    if (type === "sandwiched") {
      return "国民の休日";
    }
    return "国民の祝日";
  }

  function fallbackCopy(text) {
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

  function toDateTimeLocalValue(date) {
    const yyyy = String(date.getFullYear()).padStart(4, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    const hh = String(date.getHours()).padStart(2, "0");
    const mi = String(date.getMinutes()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
  }

  function setStatus(message) {
    statusBar.textContent = message;
  }

  function escapeHTML(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
});
