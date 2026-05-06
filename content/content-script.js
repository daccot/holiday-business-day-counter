// このファイルはページ上のテキスト選択を監視し、日付が見つかった場合にインラインUIを表示する。
// Gmail、Notion、Google Docs系のような動的DOM更新サイトでも、選択完了後の標準Selection APIで動作する想定。
(() => {
  const DEBOUNCE_MS = 300;
  const MIN_SELECTION_LENGTH = 4;
  const MAX_SELECTION_LENGTH = 500;
  let selectionTimerId = null;

  /**
   * 選択テキストをデバウンス付きで評価し、日付が見つかった場合にポップアップを表示する。
   * @returns {void}
   */
  function handleTextSelection() {
    if (selectionTimerId) {
      clearTimeout(selectionTimerId);
    }

    selectionTimerId = window.setTimeout(() => {
      selectionTimerId = null;

      const selection = window.getSelection();
      const text = selection ? selection.toString().trim() : "";
      if (!text || text.length < MIN_SELECTION_LENGTH || text.length > MAX_SELECTION_LENGTH) {
        return;
      }

      const dates = dateParser.extractDates(text);
      if (dates.length === 0) {
        return;
      }

      let rect = null;
      if (selection && selection.rangeCount > 0) {
        rect = selection.getRangeAt(0).getBoundingClientRect();
      }

      if (!rect || (rect.width === 0 && rect.height === 0)) {
        return;
      }

      const position = {
        x: rect.left + rect.width / 2,
        y: rect.bottom
      };

      inlinePopupUI.show(dates, position);
    }, DEBOUNCE_MS);
  }

  /**
   * Shiftキーによる選択拡張後の再計算に対応する。
   * @param {KeyboardEvent} event
   * @returns {void}
   */
  function handleKeyup(event) {
    if (event.key === "Shift" || event.shiftKey) {
      handleTextSelection();
    }
  }

  document.addEventListener("mouseup", handleTextSelection);
  document.addEventListener("keyup", handleKeyup);

  chrome.runtime.onMessage.addListener((message) => {
    if (!message || message.type !== "CONTEXT_MENU_CALC") {
      return;
    }

    handleTextSelection();
  });
})();
