// PWA controller for Cosmic Ecosystem Lab:
// - Scoped Service Worker registration & offline asset warming
// - Safe auto-update detection & non-interrupting update prompt
// - In-app "Install as App" button (Chromium prompt + iOS/other browser guidance)
// - Offline connectivity & cache status indicator
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.EcosystemPWA = api;
    api.mount(root, document);
  }
})(globalThis, function () {
  'use strict';

  const UPDATE_CHECK_INTERVAL_MS = 3 * 60 * 1000;

  function isStandaloneMode(win) {
    if (!win) return false;
    const standalone = win.matchMedia?.('(display-mode: standalone)')?.matches;
    const fullscreen = win.matchMedia?.('(display-mode: fullscreen)')?.matches;
    const iosStandalone = Boolean(win.navigator && win.navigator.standalone === true);
    return Boolean(standalone || fullscreen || iosStandalone);
  }

  function detectPlatform(win) {
    const nav = win && win.navigator;
    const ua = String((nav && nav.userAgent) || '');
    const isIos = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && Number(nav?.maxTouchPoints || 0) > 1);
    const isAndroid = /Android/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome|Android/i.test(ua);
    const isFirefox = /Firefox|FxiOS/i.test(ua);
    return { isIos, isAndroid, isSafari, isFirefox };
  }

  function getInstallGuideContent(platform) {
    if (platform.isIos) {
      return {
        title: 'ホーム画面に追加（iPhone / iPad）',
        steps: [
          'Safari の下部（または上部）にある「共有」ボタン（□↑）をタップします。',
          'メニューを下へスクロールし、「ホーム画面に追加」を選びます。',
          '右上の「追加」をタップすると、ホーム画面からアプリのように起動できます。',
        ],
        note: '※ Safari 以外のブラウザでは、一度 Safari でこのページを開いてから追加してください。このまま通常のブラウザでもプレイできます。',
      };
    }
    if (platform.isAndroid) {
      return {
        title: 'アプリとしてインストール（Android）',
        steps: [
          'ブラウザ右上のメニュー（︙）をタップします。',
          '「アプリをインストール」または「ホーム画面に追加」を選びます。',
          '確認ダイアログで「インストール」をタップするとホーム画面に追加されます。',
        ],
        note: '※ インストールしなくても、このまま通常のブラウザでプレイできます。',
      };
    }
    return {
      title: 'アプリとしてインストール（PC / その他）',
      steps: [
        'Chrome / Edge では、アドレスバー右端のインストールアイコン、またはブラウザメニューの「アプリをインストール」から追加できます。',
        'Safari（Mac）では「ファイル」→「Dockに追加」、Firefox など非対応ブラウザではブックマーク登録をご利用ください。',
      ],
      note: '※ インストールは任意です。このまま通常のブラウザでプレイできます。',
    };
  }

  function mount(win, doc) {
    const installBtn = doc.getElementById('pwaInstallBtn');
    const installModal = doc.getElementById('pwaInstallModal');
    const installTitle = doc.getElementById('pwaInstallTitle');
    const installSteps = doc.getElementById('pwaInstallSteps');
    const installNote = doc.getElementById('pwaInstallNote');
    const installClose = doc.getElementById('pwaInstallClose');

    const updateBanner = doc.getElementById('pwaUpdateBanner');
    const updateApplyBtn = doc.getElementById('pwaUpdateApply');
    const updateLaterBtn = doc.getElementById('pwaUpdateLater');

    const statusToast = doc.getElementById('pwaStatusToast');
    const frame = doc.getElementById('gameScreen');

    const platform = detectPlatform(win);
    let deferredPrompt = null;
    let isInstalled = isStandaloneMode(win);
    let currentView = doc.documentElement.dataset.gameView || 'title';
    let waitingWorker = null;
    let registration = null;
    let dismissedForVersion = false;
    let reloading = false;
    let lastUpdateCheck = 0;
    let toastTimer = null;
    let offlineCacheNotified = false;

    doc.documentElement.dataset.pwaMode = isInstalled ? 'standalone' : 'browser';

    function showToast(text, { persist = false, kind = 'info', duration = 3800 } = {}) {
      if (!statusToast) return;
      if (toastTimer) {
        win.clearTimeout(toastTimer);
        toastTimer = null;
      }
      statusToast.textContent = text;
      statusToast.dataset.kind = kind;
      statusToast.hidden = false;
      if (!persist) {
        toastTimer = win.setTimeout(() => {
          statusToast.hidden = true;
          toastTimer = null;
        }, duration);
      }
    }

    function hideToast() {
      if (!statusToast) return;
      if (toastTimer) {
        win.clearTimeout(toastTimer);
        toastTimer = null;
      }
      statusToast.hidden = true;
    }

    function syncInstallUi() {
      isInstalled = isStandaloneMode(win) || isInstalled;
      doc.documentElement.dataset.pwaMode = isInstalled ? 'standalone' : 'browser';
      if (!installBtn) return;
      // Hide install button when already launched as an installed PWA.
      installBtn.hidden = isInstalled;
      if (deferredPrompt) {
        installBtn.dataset.installMode = 'native';
        installBtn.title = 'ワンタップでアプリとしてインストール';
      } else {
        installBtn.dataset.installMode = 'guide';
        installBtn.title = 'ホーム画面への追加・インストール方法を見る';
      }
      win.EcosystemViewport?.controller?.update?.();
    }

    function openInstallGuide() {
      if (!installModal) return;
      const content = getInstallGuideContent(platform);
      if (installTitle) installTitle.textContent = content.title;
      if (installSteps) {
        installSteps.innerHTML = '';
        for (const step of content.steps) {
          const li = doc.createElement('li');
          li.textContent = step;
          installSteps.appendChild(li);
        }
      }
      if (installNote) installNote.textContent = content.note;
      installModal.hidden = false;
      installClose?.focus?.({ preventScroll: true });
    }

    function closeInstallGuide() {
      if (!installModal) return;
      installModal.hidden = true;
    }

    async function handleInstallClick() {
      if (isInstalled) return;
      if (deferredPrompt) {
        const promptEvent = deferredPrompt;
        deferredPrompt = null;
        try {
          await promptEvent.prompt();
          const choice = await promptEvent.userChoice;
          if (choice && choice.outcome === 'accepted') {
            isInstalled = true;
            showToast('アプリをインストールしています…', { duration: 4000 });
          }
        } catch (_) {
          openInstallGuide();
        } finally {
          syncInstallUi();
        }
        return;
      }
      openInstallGuide();
    }

    function isSafeToShowUpdate() {
      // Never interrupt active puzzle turns or dialogue; show on Title Screen
      // (or right after stage clear / safe checkpoint signalled by game.html).
      return currentView === 'title';
    }

    function syncUpdateBanner(forceSafe = false) {
      if (!updateBanner) return;
      const shouldShow = Boolean(waitingWorker) && !dismissedForVersion && (forceSafe || isSafeToShowUpdate());
      updateBanner.hidden = !shouldShow;
    }

    function flushChildSaveBeforeReload() {
      try {
        const childWin = frame && frame.contentWindow;
        if (childWin && typeof childWin.Ecosystem?.saveCurrentSession === 'function') {
          childWin.Ecosystem.saveCurrentSession({ defer: false });
        }
      } catch (_) {}
    }

    function applyWaitingUpdate() {
      if (!waitingWorker) return;
      flushChildSaveBeforeReload();
      if (updateApplyBtn) {
        updateApplyBtn.disabled = true;
        updateApplyBtn.textContent = '更新中…';
      }
      try {
        waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      } catch (_) {
        win.location.reload();
      }
    }

    function trackInstallingWorker(worker) {
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed') {
          if (win.navigator.serviceWorker.controller) {
            // New version is completely downloaded & verified in waiting state.
            waitingWorker = worker;
            dismissedForVersion = false;
            syncUpdateBanner(false);
          } else {
            // First-ever installation complete; trigger background offline asset warming.
            requestWarmOfflineAssets();
          }
        }
      });
    }

    function requestWarmOfflineAssets() {
      const target = (registration && registration.active) || win.navigator.serviceWorker?.controller;
      if (!target) return;
      try {
        target.postMessage({ type: 'WARM_OFFLINE_ASSETS' });
      } catch (_) {}
    }

    async function checkForUpdate(force = false) {
      if (!registration) return;
      if (win.navigator.onLine === false) return;
      const now = Date.now();
      if (!force && now - lastUpdateCheck < UPDATE_CHECK_INTERVAL_MS) return;
      lastUpdateCheck = now;
      try {
        await registration.update();
        if (registration.waiting) {
          waitingWorker = registration.waiting;
          syncUpdateBanner(false);
        }
      } catch (_) {
        // Offline or transient network error — continue running existing version smoothly.
      }
    }

    function syncOnlineStatus() {
      const online = win.navigator.onLine !== false;
      doc.documentElement.dataset.network = online ? 'online' : 'offline';
      if (!online) {
        showToast('オフラインでプレイ中（キャッシュ済みデータを使用）', { persist: true, kind: 'offline' });
      } else {
        if (statusToast && !statusToast.hidden && statusToast.dataset.kind === 'offline') {
          showToast('オンラインに復帰しました。最新版を確認しています…', { duration: 2800, kind: 'info' });
        }
        checkForUpdate(true);
        requestWarmOfflineAssets();
      }
    }

    async function registerServiceWorker() {
      if (!('serviceWorker' in win.navigator)) return null;
      // Avoid registering on non-HTTP(S) schemes like file://
      if (win.location.protocol !== 'https:' && win.location.hostname !== 'localhost' && win.location.hostname !== '127.0.0.1') {
        return null;
      }
      try {
        registration = await win.navigator.serviceWorker.register('./sw.js', {
          scope: './',
          updateViaCache: 'none',
        });

        if (registration.waiting) {
          waitingWorker = registration.waiting;
          syncUpdateBanner(false);
        }
        if (registration.installing) {
          trackInstallingWorker(registration.installing);
        }
        registration.addEventListener('updatefound', () => {
          trackInstallingWorker(registration.installing);
        });

        win.navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (reloading) return;
          reloading = true;
          flushChildSaveBeforeReload();
          win.location.reload();
        });

        win.navigator.serviceWorker.addEventListener('message', (ev) => {
          const msg = ev.data;
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'PWA_CACHE_PROGRESS') {
            if (msg.complete && msg.total > 0 && !offlineCacheNotified && win.navigator.onLine !== false) {
              offlineCacheNotified = true;
              try {
                const key = `ecosystem.pwa.cached.${msg.version}`;
                if (!win.sessionStorage.getItem(key)) {
                  win.sessionStorage.setItem(key, '1');
                  showToast('オフラインプレイ用データの準備が完了しました', { duration: 3200, kind: 'ready' });
                }
              } catch (_) {}
            }
          }
        });

        // Warm full game artwork progressively once the initial shell is ready.
        win.setTimeout(() => {
          if (win.navigator.onLine !== false) requestWarmOfflineAssets();
        }, 1800);

        // Initial check after load
        lastUpdateCheck = Date.now();
        return registration;
      } catch (_) {
        // Non-blocking fallback: normal browser gameplay always continues.
        return null;
      }
    }

    // Wire install UI events
    if (installBtn) installBtn.addEventListener('click', handleInstallClick);
    if (installClose) installClose.addEventListener('click', closeInstallGuide);
    if (installModal) {
      installModal.addEventListener('click', (ev) => {
        if (ev.target === installModal) closeInstallGuide();
      });
    }
    doc.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && installModal && !installModal.hidden) {
        closeInstallGuide();
      }
    });

    // Wire update banner events
    if (updateApplyBtn) updateApplyBtn.addEventListener('click', applyWaitingUpdate);
    if (updateLaterBtn) {
      updateLaterBtn.addEventListener('click', () => {
        dismissedForVersion = true;
        if (updateBanner) updateBanner.hidden = true;
      });
    }

    // Wire browser install & display-mode events
    win.addEventListener('beforeinstallprompt', (ev) => {
      ev.preventDefault();
      deferredPrompt = ev;
      syncInstallUi();
    });
    win.addEventListener('appinstalled', () => {
      isInstalled = true;
      deferredPrompt = null;
      closeInstallGuide();
      syncInstallUi();
      showToast('ホーム画面にインストールされました！', { duration: 3600, kind: 'ready' });
    });

    const dmStandalone = win.matchMedia?.('(display-mode: standalone)');
    const dmFullscreen = win.matchMedia?.('(display-mode: fullscreen)');
    dmStandalone?.addEventListener?.('change', syncInstallUi);
    dmFullscreen?.addEventListener?.('change', syncInstallUi);

    // Sync view changes & safe-update checkpoints from game.html
    win.addEventListener('message', (ev) => {
      if (frame && ev.source !== frame.contentWindow) return;
      const data = ev.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'ecosystem:view' && (data.view === 'title' || data.view === 'game')) {
        currentView = data.view;
        if (currentView === 'title') {
          dismissedForVersion = false;
          syncUpdateBanner(false);
          checkForUpdate(false);
        } else if (updateBanner) {
          updateBanner.hidden = true;
        }
      } else if (data.type === 'ecosystem:safe-update-point') {
        if (waitingWorker) {
          dismissedForVersion = false;
          syncUpdateBanner(true);
        }
      }
    });

    // Network & foreground resume listeners
    win.addEventListener('online', syncOnlineStatus);
    win.addEventListener('offline', syncOnlineStatus);
    doc.addEventListener('visibilitychange', () => {
      if (doc.visibilityState === 'visible') {
        checkForUpdate(false);
      }
    });

    syncInstallUi();
    syncOnlineStatus();
    registerServiceWorker();

    return {
      isStandaloneMode: () => isStandaloneMode(win),
      checkForUpdate,
      applyWaitingUpdate,
      openInstallGuide,
      closeInstallGuide,
      getState: () => ({
        isInstalled,
        hasDeferredPrompt: Boolean(deferredPrompt),
        hasWaitingUpdate: Boolean(waitingWorker),
        online: win.navigator.onLine !== false,
        view: currentView,
      }),
    };
  }

  return { isStandaloneMode, detectPlatform, getInstallGuideContent, mount };
});
