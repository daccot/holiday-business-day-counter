// このファイルはコンテキストメニュー、アラーム、通知を制御するService Workerを提供する。
const CONTEXT_MENU_ID = "business-day-calc";
const ALARM_STORAGE_KEY = "scheduledBusinessDayAlarms";
const DEFAULT_NOTIFICATION_TITLE = "営業日カウンター";
const DEFAULT_NOTIFICATION_MESSAGE = "指定した営業日通知です。";
const NOTIFICATION_ICON_URL = "assets/icon128.svg";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: CONTEXT_MENU_ID,
    title: "営業日を計算",
    contexts: ["selection"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_ID || !tab?.id) {
    return;
  }

  chrome.tabs.sendMessage(tab.id, { type: "CONTEXT_MENU_CALC" });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== "SET_ALARM") {
    return false;
  }

  const alarmId = String(message.alarmId || `alarm-${Date.now()}`);
  const when = Number(message.when);
  const notification = message.notification || {};

  if (!Number.isFinite(when) || when <= Date.now()) {
    sendResponse({ ok: false, error: "通知日時が不正です。" });
    return true;
  }

  try {
    chrome.alarms.create(alarmId, { when });

    chrome.storage.local.get(ALARM_STORAGE_KEY).then((result) => {
      const current = result?.[ALARM_STORAGE_KEY] && typeof result[ALARM_STORAGE_KEY] === "object"
        ? result[ALARM_STORAGE_KEY]
        : {};

      current[alarmId] = {
        title: typeof notification.title === "string" && notification.title.trim()
          ? notification.title.trim()
          : DEFAULT_NOTIFICATION_TITLE,
        message: typeof notification.message === "string" && notification.message.trim()
          ? notification.message.trim()
          : DEFAULT_NOTIFICATION_MESSAGE,
        when
      };

      return chrome.storage.local.set({ [ALARM_STORAGE_KEY]: current });
    }).then(() => {
      sendResponse({ ok: true, alarmId });
    }).catch((error) => {
      sendResponse({ ok: false, error: error.message });
    });
  } catch (error) {
    sendResponse({ ok: false, error: error.message });
  }

  return true;
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (!alarm?.name) {
    return;
  }

  chrome.storage.local.get(ALARM_STORAGE_KEY).then((result) => {
    const stored = result?.[ALARM_STORAGE_KEY] && typeof result[ALARM_STORAGE_KEY] === "object"
      ? result[ALARM_STORAGE_KEY]
      : {};
    const alarmInfo = stored[alarm.name];

    if (!alarmInfo) {
      return null;
    }

    return chrome.notifications.create(`biz-day-${alarm.name}`, {
      type: "basic",
      iconUrl: NOTIFICATION_ICON_URL,
      title: alarmInfo.title,
      message: alarmInfo.message
    }).then(() => {
      delete stored[alarm.name];
      return chrome.storage.local.set({ [ALARM_STORAGE_KEY]: stored });
    });
  }).catch(() => {
    return undefined;
  });
});
