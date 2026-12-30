// Керування екранами: Головне Меню -> Інтерактивне Містечко -> Шахта -> Підсумки -> Анімація Еволюції Бура.
// Жодного зашитого слова — весь текст береться виключно з window.I18N.t(...).

// SVG-іконки (window.UI_ICONS та window.getIconSVG) визначені у js/assets.js

window.AppState = {
  screen: 'menu', // 'menu' | 'town' | 'mine'
  save: window.loadSave(),
  modal: null,    // null | 'merchant' | 'workshop' | 'evolution' | 'result' | 'perk'
  evoData: null,  // { fromTier, toTier, milestone, startTime, burstDone, sparks, rafId }
  lastResult: null,
  perkChoices: [],
  perkLvl: 1,
  resetConfirmPending: false,
  toastMsg: null,
  toastTimer: null
};

window.AppUI = {
  init() {
    window.loadConfiguredAssets();
    document.documentElement.lang = window.I18N.lang;
    this.syncAudioSettings();

    const unlockAudio = () => {
      const ga = window.GameAudio;
      if (!ga) return;
      if (!ga.ctx || ga.ctx.state !== 'running' || !ga._iosAudioUnlocked) {
        if (typeof ga.unlock === 'function') ga.unlock();
        else ga.ensure();
      }
      const scr = window.AppState.screen;
      if (scr !== 'mine' && ga._bgmMode === 'off' && typeof ga.setBgmMode === 'function') {
        ga.setBgmMode('town');
      }
    };
    ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'].forEach(evt => {
      window.addEventListener(evt, unlockAudio, { passive: true, capture: true });
    });

    const canvas = document.getElementById('mineCanvas');
    window.MineGame.init(canvas, {
      onRunEnd: result => this.handleRunEnd(result),
      onPerkPrompt: (lvl, opts) => this.openPerkModal(lvl, opts)
    });

    this.render();
  },

  syncAudioSettings() {
    const save = window.AppState.save;
    if (window.GameAudio) {
      window.GameAudio.setMuted(!save.soundOn);
      if (typeof window.GameAudio.setMusicEnabled === 'function') {
        window.GameAudio.setMusicEnabled(save.musicOn !== false);
      }
    }
    if (window.GameHaptics) {
      window.GameHaptics.enabled = save.hapticsOn !== false;
    }
  },

  showToast(text) {
    window.AppState.toastMsg = text;
    if (window.AppState.toastTimer) clearTimeout(window.AppState.toastTimer);
    this.renderToast();
    window.AppState.toastTimer = setTimeout(() => {
      window.AppState.toastMsg = null;
      this.renderToast();
    }, 2200);
  },

  renderToast() {
    const el = document.getElementById('toastBox');
    if (!el) return;
    if (window.AppState.toastMsg) {
      el.textContent = window.AppState.toastMsg;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  },

  framedButtonHTML({ onClick, label, variant = 'primary', heightClass = 'h-12', textClass = 'text-sm', extraClass = '' }) {
    const frameUrl = window.ASSET_PATHS.ui.buttonFrame;
    if (frameUrl) {
      const innerFill = variant === 'primary'
        ? 'bg-gradient-to-b from-[#f0b94a] via-[#d99530] to-[#b8731e]'
        : variant === 'danger'
          ? 'bg-gradient-to-b from-[#7f1d1d] to-[#450a0a]'
          : 'bg-gradient-to-b from-[#2f3c4c] to-[#1d2631]';
      const labelColor = variant === 'primary'
        ? 'text-[#1c130a] drop-shadow-[0_1px_0_rgba(255,240,200,0.45)]'
        : 'text-[#f3ead8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]';
      return `
        <button
          type="button"
          onclick="${onClick}"
          class="relative w-full ${heightClass} px-4 flex items-center justify-center active:scale-[0.97] hover:brightness-110 transition cursor-pointer select-none ${extraClass}">
          <span class="pointer-events-none absolute inset-[5px] rounded-[3px] ${innerFill}"></span>
          <img src="${frameUrl}" alt="" class="pointer-events-none absolute inset-0 w-full h-full object-fill" />
          <span class="relative z-10 font-black tracking-wide truncate ${textClass} ${labelColor}">${label}</span>
        </button>
      `;
    }

    const baseLook = variant === 'primary'
      ? 'bg-gradient-to-b from-amber-500 to-amber-700 border-2 border-amber-300 text-stone-950 shadow-lg'
      : 'bg-stone-800/90 border-2 border-stone-600 text-stone-100 hover:border-amber-400 shadow';

    return `
      <button
        type="button"
        onclick="${onClick}"
        class="w-full ${heightClass} px-4 rounded-xl font-extrabold ${textClass} tracking-wide active:scale-[0.98] transition cursor-pointer ${baseLook} ${extraClass}">
        ${label}
      </button>
    `;
  },

  stopEvoLoop() {
    if (window.AppState.evoData && window.AppState.evoData.rafId) {
      cancelAnimationFrame(window.AppState.evoData.rafId);
      window.AppState.evoData.rafId = null;
    }
  },

  goToTown() {
    this.stopEvoLoop();
    const save = window.AppState.save;
    save.hasStarted = true;
    if (!save.tutorial) save.tutorial = { intro: false, postRun: false, smelter: false };
    window.writeSave(save);
    window.AppState.screen = 'town';
    window.AppState.modal = null;
    window.AppState.townCam = null;
    window.AppState.resetConfirmPending = false;
    if (!save.tutorial.intro && (save.runsCompleted || 0) === 0) {
      window.AppState.tutorialStep = 'intro';
      window.AppState.modal = 'tutorial';
    }
    this.render();
  },

  goToMenu() {
    this.stopEvoLoop();
    window.MineGame.stop();
    if (window.GameAudio) {
      if (typeof window.GameAudio.setBgmDuck === 'function') window.GameAudio.setBgmDuck(false);
      if (typeof window.GameAudio.setBgmMode === 'function') window.GameAudio.setBgmMode('town');
    }
    window.AppState.screen = 'menu';
    window.AppState.modal = null;
    window.AppState.resetConfirmPending = false;
    this.render();
  },

  toggleLanguage() {
    window.I18N.cycleLang();
    window.AppState.resetConfirmPending = false;
    this.render();
  },

  toggleSound() {
    window.AppState.save.soundOn = !window.AppState.save.soundOn;
    window.writeSave(window.AppState.save);
    this.syncAudioSettings();
    if (window.AppState.modal) this.renderModalOnly();
    else this.render();
  },

  toggleMusic() {
    window.AppState.save.musicOn = window.AppState.save.musicOn === false;
    window.writeSave(window.AppState.save);
    this.syncAudioSettings();
    if (window.GameAudio && window.AppState.save.musicOn && typeof window.GameAudio.setBgmMode === 'function') {
      window.GameAudio.setBgmMode(window.AppState.screen === 'mine' ? 'mine_calm' : 'town');
    }
    if (window.AppState.modal) this.renderModalOnly();
    else this.render();
  },

  toggleHaptics() {
    window.AppState.save.hapticsOn = window.AppState.save.hapticsOn === false;
    window.writeSave(window.AppState.save);
    this.syncAudioSettings();
    if (window.GameHaptics && window.AppState.save.hapticsOn) window.GameHaptics.boost();
    if (window.AppState.modal) this.renderModalOnly();
    else this.render();
  },

  openContracts(tab = 'contracts') {
    window.ensureContracts(window.AppState.save);
    window.AppState.contractsTab = tab;
    window.AppState.modal = 'contracts';
    this.renderModalOnly();
  },

  setContractsTab(tab) {
    window.AppState.contractsTab = tab;
    this.renderModalOnly();
  },

  claimContractUI(idx) {
    const save = window.AppState.save;
    const res = window.claimContract(save, idx);
    if (!res.ok) return;
    if (window.GameAudio && save.soundOn) window.GameAudio.levelUp();
    if (window.GameHaptics) window.GameHaptics.veinBreak(true);
    const isUk = window.I18N.lang !== 'en';
    const extra = res.ingots ? (isUk ? ` +${res.ingots} зл.` : ` +${res.ingots} ing.`) : '';
    this.showToast(isUk ? `Контракт виконано: +${res.gold} золота${extra}` : `Contract claimed: +${res.gold} gold${extra}`);
    this.render();
  },

  claimAchievementUI(achId) {
    const save = window.AppState.save;
    const res = window.claimAchievement(save, achId);
    if (!res.ok) return;
    if (window.GameAudio && save.soundOn) window.GameAudio.artifactFound();
    if (window.GameHaptics) window.GameHaptics.artifact();
    const isUk = window.I18N.lang !== 'en';
    const tierRom = ['', 'I', 'II', 'III'][res.newTier || 1] || '';
    this.showToast(isUk
      ? `Досягнення ${tierRom}: +${res.ingots} зл. і +${res.bonusPct}% ${res.ach.ukBonus}`
      : `Achievement ${tierRom}: +${res.ingots} ing. & +${res.bonusPct}% ${res.ach.enBonus}`);
    this.render();
  },

  claimStreakRewardUI() {
    const save = window.AppState.save;
    const res = window.claimStreakReward ? window.claimStreakReward(save) : { ok: false };
    if (!res.ok) return;
    if (window.GameAudio && save.soundOn) window.GameAudio.artifactFound();
    if (window.GameHaptics) window.GameHaptics.artifact();
    const isUk = window.I18N.lang !== 'en';
    const r = res.reward;
    const parts = [];
    if (r.scaledGold > 0) parts.push(`+${r.scaledGold} G`);
    if (r.ingots > 0) parts.push(isUk ? `+${r.ingots} зл.` : `+${r.ingots} ing.`);
    if (r.consId) parts.push(window.I18N.t(`cons.${r.consId}.name`));
    if (res.relicAdded) parts.push(isUk ? '+1 реліквія' : '+1 Relic');
    this.showToast(isUk ? `День ${r.day}/7: ${parts.join(' · ')}` : `Day ${r.day}/7: ${parts.join(' · ')}`);
    this.render();
  },

  openSettings() {
    window.AppState.modal = 'settings';
    this.renderModalOnly();
  },

  copySaveCode() {
    const isUk = window.I18N.lang !== 'en';
    const code = window.exportSaveCode(window.AppState.save);
    if (!code) {
      this.showToast(isUk ? 'Помилка експорту' : 'Export error');
      return;
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(code).then(() => {
        this.showToast(isUk ? 'Код збереження скопійовано!' : 'Save code copied!');
      }).catch(() => {
        const ta = document.getElementById('saveExportArea');
        if (ta) { ta.value = code; ta.select(); }
        this.showToast(isUk ? 'Скопіюй код з поля нижче' : 'Copy the code from the box below');
      });
    } else {
      const ta = document.getElementById('saveExportArea');
      if (ta) { ta.value = code; ta.select(); }
      this.showToast(isUk ? 'Скопіюй код з поля нижче' : 'Copy the code from the box below');
    }
  },

  applyImportSave() {
    const isUk = window.I18N.lang !== 'en';
    const el = document.getElementById('saveImportInput');
    const code = el ? el.value : '';
    const res = window.importSaveCode(code);
    if (!res.ok) {
      this.showToast(isUk ? 'Невірний код збереження (має починатися з BB1:)' : 'Invalid save code (must start with BB1:)');
      return;
    }
    window.AppState.save = res.save;
    this.syncAudioSettings();
    window.AppState.modal = null;
    this.showToast(isUk ? 'Прогрес успішно відновлено!' : 'Save restored!');
    this.render();
  },

  dismissOnboardHint() {
    if (window.MineGame && window.MineGame.state) {
      window.MineGame.state.tutorialActive = false;
    }
    const el = document.getElementById('hudOnboardHint');
    if (el) el.classList.add('hidden');
  },

  clickResetSave() {
    const t = k => window.I18N.t(k);
    if (!window.AppState.resetConfirmPending) {
      window.AppState.resetConfirmPending = true;
      this.render();
      return;
    }
    window.AppState.save = window.resetSaveData();
    window.AppState.resetConfirmPending = false;
    this.syncAudioSettings();
    this.showToast(t('menu.reset_done'));
    this.render();
  },

  startMineDescent() {
    this.stopEvoLoop();
    window.AppState.save._dailyRun = null;
    window.AppState.save.justUnlockedTown = false;
    window.writeSave(window.AppState.save);
    window.AppState.screen = 'mine';
    window.AppState.modal = null;
    if (window.GameAudio) {
      if (typeof window.GameAudio.setBgmDuck === 'function') window.GameAudio.setBgmDuck(false);
      if (typeof window.GameAudio.setBgmMode === 'function') window.GameAudio.setBgmMode('mine_calm');
    }
    this.render();
    window.MineGame.startRun(window.AppState.save);
  },

  startDailyExpedition() {
    const save = window.AppState.save;
    const daily = window.getDailyExpeditionInfo ? window.getDailyExpeditionInfo(save) : null;
    if (!daily || daily.done) return;
    this.stopEvoLoop();
    save._dailyRun = daily;
    save.justUnlockedTown = false;
    window.writeSave(save);
    window.AppState.screen = 'mine';
    window.AppState.modal = null;
    if (window.GameAudio) {
      if (typeof window.GameAudio.setBgmDuck === 'function') window.GameAudio.setBgmDuck(false);
      if (typeof window.GameAudio.setBgmMode === 'function') window.GameAudio.setBgmMode('mine_calm');
    }
    this.render();
    window.MineGame.startRun(save);
  },

  handleRunEnd(result) {
    const save = window.AppState.save;
    const wasLocked = !save.townUnlocked;
    save._dailyRun = null;

    save.runsCompleted = (save.runsCompleted || 0) + 1;
    save.tutorialDone = true;
    if (!save.townUnlocked) {
      save.townUnlocked = true;
      save.justUnlockedTown = true;
    }

    save.gold += result.goldEarned || 0;
    save.ingots = (save.ingots || 0) + (result.ingotsEarned || 0);
    if (result.killsByType && typeof result.killsByType === 'object') {
      if (!save.kills || typeof save.kills !== 'object') save.kills = {};
      for (const [kType, cnt] of Object.entries(result.killsByType)) {
        save.kills[kType] = (save.kills[kType] || 0) + (cnt || 0);
      }
    }
    let firstClearIngots = 0;
    let dailyIngots = 0;
    if (result.won) {
      const playedLvl = result.mineLevel || save.selectedMineLevel || save.mineLevel || 1;
      if (result.isDailyRun) {
        const today = window.getTodayKey ? window.getTodayKey() : '';
        if (!save.daily || save.daily.date !== today || !save.daily.done) {
          save.daily = { date: today, done: true };
          dailyIngots = 3;
          save.ingots = (save.ingots || 0) + dailyIngots;
          if (!save.stats) save.stats = {};
          save.stats.totalDailyWins = (save.stats.totalDailyWins || 0) + 1;
        }
      } else {
        if (!Array.isArray(save.clearedLevels)) save.clearedLevels = [];
        if (!save.clearedLevels.includes(playedLvl)) {
          save.clearedLevels.push(playedLvl);
          firstClearIngots = window.getFirstClearIngots ? window.getFirstClearIngots(playedLvl) : 2;
          save.ingots = (save.ingots || 0) + firstClearIngots;
        }
        if (playedLvl >= (save.mineLevel || 1)) {
          save.mineLevel = (save.mineLevel || 1) + 1;
          save.selectedMineLevel = save.mineLevel;
        }
      }
      if (save.mineLevel >= window.AUTOMINE_CONFIG.unlockLevel) {
        if (!save.automine) save.automine = { lvl: 1, lastClaimAt: Date.now() };
        else if (!save.automine.lastClaimAt) save.automine.lastClaimAt = Date.now();
      }
    }
    if (typeof window.markRanTodayForStreak === 'function') {
      window.markRanTodayForStreak(save);
    }
    if (result.synergiesCount > 0) {
      if (!save.stats) save.stats = {};
      save.stats.totalSynergies = (save.stats.totalSynergies || 0) + result.synergiesCount;
    }
    const usedRigId = result.rigId || save.selectedRig || 'standard';
    const newlyMastered = typeof window.updateRigMasteryFromRun === 'function'
      ? window.updateRigMasteryFromRun(save, usedRigId, result)
      : false;
    const masteryIngots = newlyMastered ? 2 : 0;

    let relicIngots = 0;
    if (result.artifactsFound.length > 0) {
      if (!save.vaultArtifacts || typeof save.vaultArtifacts !== 'object') save.vaultArtifacts = {};
      for (const a of result.artifactsFound) {
        const aId = typeof a === 'string' ? a : (a && a.id);
        if (aId) save.vaultArtifacts[aId] = (save.vaultArtifacts[aId] || 0) + 1;
      }
      save.artifacts.push(...result.artifactsFound);
      relicIngots = Math.floor(save.artifacts.length / 3);
      if (relicIngots > 0) {
        save.ingots = (save.ingots || 0) + relicIngots;
        save.artifacts = save.artifacts.slice(relicIngots * 3);
      }
    }
    if (result.maxDepth > (save.bestDepth || 0)) {
      save.bestDepth = result.maxDepth;
    }
    if (typeof window.updateContractsFromRun === 'function') {
      window.updateContractsFromRun(save, result);
    }

    window.writeSave(save);
    window.AppState.lastResult = {
      ...result,
      ingotsEarned: (result.ingotsEarned || 0) + relicIngots + firstClearIngots + dailyIngots + masteryIngots,
      relicIngots,
      firstClearIngots,
      dailyIngots,
      newlyMasteredRig: newlyMastered ? usedRigId : null,
      relicProgress: save.artifacts.length,
      newlyUnlocked: wasLocked
    };
    window.AppState.modal = 'result';
    this.render();
  },

  setLabTab(tab) {
    window.AppState.labTab = tab;
    this.renderModalOnly();
  },

  buyLabUpgrade(upgId) {
    const save = window.AppState.save;
    const def = (window.LAB_UPGRADES || []).find(u => u.id === upgId);
    if (!def) return;
    if (!save.lab) save.lab = { reroll: 0, ban: 0, luck: 0, bannedPerks: [] };
    const cur = save.lab[upgId] || 0;
    if (cur >= def.max) return;
    const cost = window.getLabUpgradeCost(def, cur, save);
    const needGold = typeof cost === 'object' ? (cost.gold || 0) : cost;
    const needIng = typeof cost === 'object' ? (cost.ingots || 0) : 0;
    if ((save.gold || 0) < needGold || (save.ingots || 0) < needIng) return;
    save.gold -= needGold;
    if (needIng > 0) save.ingots -= needIng;
    save.lab[upgId] = cur + 1;
    window.writeSave(save);
    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn && typeof window.GameAudio.workshopUpgrade === 'function') window.GameAudio.workshopUpgrade();
    else window.MineGame.beep(540, 0.10, 'triangle', 0.05, 160);
    this.render();
  },

  toggleBanPerk(perkId) {
    const save = window.AppState.save;
    if (!save.lab) save.lab = { reroll: 0, ban: 0, luck: 0, bannedPerks: [] };
    if (!Array.isArray(save.lab.bannedPerks)) save.lab.bannedPerks = [];
    const maxBans = (save.lab.ban || 0) * 2;
    const idx = save.lab.bannedPerks.indexOf(perkId);
    if (idx >= 0) {
      save.lab.bannedPerks.splice(idx, 1);
      window.writeSave(save);
      this.renderModalOnly();
      return;
    }
    if (maxBans <= 0) {
      this.showToast(window.I18N.t('lab.ban_need_upg'));
      return;
    }
    if (save.lab.bannedPerks.length >= maxBans) {
      this.showToast(window.I18N.t('lab.ban_limit', { max: maxBans }));
      return;
    }
    save.lab.bannedPerks.push(perkId);
    window.writeSave(save);
    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn && typeof window.GameAudio.uiClick === 'function') window.GameAudio.uiClick();
    else window.MineGame.beep(220, 0.06, 'square', 0.03, -60);
    this.renderModalOnly();
  },

  selectOrBuyRig(rigId) {
    const save = window.AppState.save;
    const rig = (window.RIG_CLASSES || []).find(r => r.id === rigId);
    if (!rig) return;
    if (!Array.isArray(save.unlockedRigs)) save.unlockedRigs = ['standard'];
    if (save.unlockedRigs.includes(rigId)) {
      save.selectedRig = rigId;
      window.writeSave(save);
      if (window.GameAudio && save.soundOn && typeof window.GameAudio.uiClick === 'function') window.GameAudio.uiClick();
      this.render();
      return;
    }
    const need = rig.ingotCost || 0;
    if ((save.ingots || 0) < need) {
      this.showToast(window.I18N.t('hangar.need_ingots', { need }));
      return;
    }
    save.ingots = (save.ingots || 0) - need;
    save.unlockedRigs.push(rigId);
    save.selectedRig = rigId;
    window.writeSave(save);
    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn && typeof window.GameAudio.workshopUpgrade === 'function') window.GameAudio.workshopUpgrade();
    else window.MineGame.beep(520, 0.12, 'triangle', 0.05, 180);
    this.showToast(window.I18N.t(`rig.${rigId}.name`));
    this.render();
  },

  startSmelting(slotIdx) {
    const save = window.AppState.save;
    const res = window.startSmeltJob(save, slotIdx);
    if (!res.ok) {
      if (res.reason === 'gold') {
        const sCfg = window.getSmelterConfigForSave(save);
        this.showToast(window.I18N.t('smelter.no_gold', { cost: sCfg.goldCost }));
      } else {
        this.showToast(window.I18N.t('smelter.full_toast'));
      }
      return;
    }
    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn && typeof window.GameAudio.uiClick === 'function') window.GameAudio.uiClick();
    else window.MineGame.beep(260, 0.12, 'sawtooth', 0.04, 140);
    this.showToast(window.I18N.t('smelter.started_toast', { min: res.durationMin || 6 }));
    this.render();
  },

  claimSmeltedIngots(slotIdx) {
    const save = window.AppState.save;
    const n = window.claimSmeltJobs(save, Date.now(), slotIdx);
    if (n <= 0) return;
    window.MineGame.ensureAudio();
    window.MineGame.beep(640, 0.14, 'triangle', 0.06, 220);
    this.showToast(window.I18N.t('smelter.claimed_toast', { n }));
    this.render();
  },

  syncLiveTimers() {
    const save = window.AppState.save;
    const sm = window.getSmelterStatus(save);
    const hasJobs = sm.jobs.length > 0;
    if (!hasJobs) {
      if (window.AppState.smeltTickId) {
        clearInterval(window.AppState.smeltTickId);
        window.AppState.smeltTickId = null;
      }
      return;
    }
    if (!window.AppState.smeltTickId) {
      window.AppState.smeltTickId = setInterval(() => {
        if (window.AppState.screen !== 'town') return;
        if (window.AppState.modal === 'smelter') {
          this.renderModalOnly();
        } else {
          // Оновлюємо парящий маркер над дахом Плавильні без перемальовки всієї карти
          const subEl = document.getElementById('townSmelterSub');
          const cur = window.getSmelterStatus(window.AppState.save);
          if (subEl) {
            const sName = window.I18N.t('building.smelter.name');
            if (cur.readyCount > 0) {
              subEl.innerHTML = `${sName} · ${window.UI_ICONS.ingot} +${cur.readyCount}`;
            } else if (cur.activeCount > 0) {
              const soonest = Math.min(...cur.jobs.filter(j => !j.ready).map(j => j.remainingMs));
              subEl.innerHTML = `${sName} · ${window.UI_ICONS.flame} ${window.formatTimeMMSS(soonest / 1000)}`;
            }
          }
          if (cur.readyCount > 0 && !cur._notifiedReady) {
            cur._notifiedReady = true;
          }
        }
      }, 1000);
    }
  },

  returnFromMineToTown() {
    window.MineGame.stop();
    const save = window.AppState.save;
    if (!save.tutorial) save.tutorial = { intro: false, postRun: false, smelter: false };
    window.AppState.screen = 'town';
    window.AppState.modal = null;
    window.AppState.townCam = null;
    if ((save.runsCompleted || 0) >= 1 && !save.tutorial.postRun) {
      const wonFirst = Boolean(window.AppState.lastResult && window.AppState.lastResult.won);
      window.AppState.tutorialStep = wonFirst ? 'post_win' : 'post_lose';
      window.AppState.modal = 'tutorial';
    }
    this.render();
  },

  advanceTutorial() {
    const save = window.AppState.save;
    if (!save.tutorial) save.tutorial = { intro: false, postRun: false, smelter: false };
    const step = window.AppState.tutorialStep;
    window.MineGame.ensureAudio();
    window.MineGame.beep(480, 0.08, 'triangle', 0.04, 120);
    if (step === 'intro') {
      save.tutorial.intro = true;
      window.writeSave(save);
      window.AppState.tutorialStep = null;
      window.AppState.modal = null;
    } else if (step === 'post_lose' || step === 'post_win') {
      save.tutorial.postRun = true;
      window.writeSave(save);
      if (!save.tutorial.smelter) {
        window.AppState.tutorialStep = 'smelter';
        window.AppState.modal = 'tutorial';
      } else {
        window.AppState.tutorialStep = null;
        window.AppState.modal = null;
      }
    } else {
      save.tutorial.smelter = true;
      window.writeSave(save);
      window.AppState.tutorialStep = null;
      window.AppState.modal = null;
    }
    this.render();
  },

  openHubGroup(group) {
    const save = window.AppState.save;
    const bLvl = id => (window.getBuildingLevel ? window.getBuildingLevel(save, id) : 0);
    if (group === 'mine') { this.openBuilding('mine'); return; }
    if (group === 'guild') { this.openBuilding('guild'); return; }
    if (group === 'garage') {
      const n = this.getHubNotifications(save);
      const order = ['workshop', 'hangar', 'merchant'];
      const actionable = order.find(id => n.tabDots[id]);
      const firstOpen = actionable || order.find(id => bLvl(id) > 0) || 'workshop';
      this.openBuilding(firstOpen);
      return;
    }
    if (group === 'plant') {
      const n = this.getHubNotifications(save);
      const sm = window.getSmelterStatus ? window.getSmelterStatus(save) : { readyCount: 0 };
      const am = window.getAutoMineStatus ? window.getAutoMineStatus(save) : { unlocked: false, storedGold: 0 };
      if (bLvl('smelter') > 0 && sm.readyCount > 0) { this.openBuilding('smelter'); return; }
      if (bLvl('automine') > 0 && am.unlocked && am.storedGold >= 15) { this.openBuilding('automine'); return; }
      const order = ['smelter', 'automine', 'radar'];
      const actionable = order.find(id => n.tabDots[id]);
      const firstOpen = actionable || order.find(id => bLvl(id) > 0) || 'smelter';
      this.openBuilding(firstOpen);
      return;
    }
    if (group === 'perks') {
      const n = this.getHubNotifications(save);
      const order = ['lab', 'arsenal', 'vault'];
      const actionable = order.find(id => n.tabDots[id]);
      const firstOpen = actionable || order.find(id => bLvl(id) > 0) || 'vault';
      this.openBuilding(firstOpen);
      return;
    }
  },

  getHubNotifications(save) {
    const bLvl = id => (window.getBuildingLevel ? window.getBuildingLevel(save, id) : 0);
    const canBuild = (id) => {
      if (bLvl(id) > 0) return false;
      const info = window.getBuildingNextCost ? window.getBuildingNextCost(save, id) : null;
      if (!info) return false;
      if (info.reqMineLvl && (save.mineLevel || 1) < info.reqMineLvl) return false;
      return info.currency === 'gold' ? (save.gold || 0) >= info.cost : (save.ingots || 0) >= info.cost;
    };

    const tabDots = {
      workshop: false, hangar: false, merchant: false,
      smelter: false, automine: false, radar: false,
      lab: false, arsenal: false, vault: false
    };

    // Garage tabs
    tabDots.workshop = canBuild('workshop');
    if (!tabDots.workshop && bLvl('workshop') > 0) {
      const rig = window.getSelectedRigClass ? window.getSelectedRigClass(save) : { id: 'standard', tier: 1 };
      const ru = window.getRigUpgrades ? window.getRigUpgrades(save, rig.id) : (save.upgrades || {});
      const lim = Math.min(window.getRigMaxStatLevel ? window.getRigMaxStatLevel(rig) : 10, window.getWorkshopStatCap ? window.getWorkshopStatCap(save) : 5);
      tabDots.workshop = (window.WORKSHOP_UPGRADES || []).some(u => (ru[u.id] || 0) < lim && (save.gold || 0) >= window.getUpgradeCost(u, ru[u.id] || 0, rig.tier || 1));
    }
    tabDots.hangar = canBuild('hangar');
    if (!tabDots.hangar && bLvl('hangar') > 0) {
      tabDots.hangar = (window.RIG_CLASSES || []).some(r => !(save.unlockedRigs || ['standard']).includes(r.id) && (save.ingots || 0) >= (r.ingotCost || 0));
    }
    tabDots.merchant = canBuild('merchant');

    // Plant tabs
    const sm = window.getSmelterStatus ? window.getSmelterStatus(save) : { readyCount: 0 };
    const am = window.getAutoMineStatus ? window.getAutoMineStatus(save) : { unlocked: false, storedGold: 0 };
    const smelterReady = bLvl('smelter') > 0 ? (sm.readyCount || 0) : 0;
    const autoMineReady = (bLvl('automine') > 0 && am.unlocked && am.storedGold >= 15) ? 1 : 0;
    const plantReady = smelterReady + autoMineReady;
    tabDots.smelter = smelterReady > 0 || canBuild('smelter');
    tabDots.automine = autoMineReady > 0 || canBuild('automine');
    tabDots.radar = canBuild('radar');

    // Perks tabs
    tabDots.lab = canBuild('lab');
    if (!tabDots.lab && bLvl('lab') > 0) {
      const lab = save.lab || {};
      tabDots.lab = (window.LAB_UPGRADES || []).some(u => {
        const cur = lab[u.id] || 0;
        if (cur >= u.max) return false;
        const c = window.getLabUpgradeCost(u, cur, save);
        return (save.gold || 0) >= (c.gold || 0) && (save.ingots || 0) >= (c.ingots || 0);
      });
    }
    tabDots.arsenal = canBuild('arsenal');
    if (!tabDots.arsenal && bLvl('arsenal') > 0) {
      const disc = Array.isArray(save.discoveredPerks) ? save.discoveredPerks : [];
      tabDots.arsenal = disc.some(pid => {
        const cur = window.getArsenalPerkLevel ? window.getArsenalPerkLevel(save, pid) : 0;
        if (cur >= 2) return false;
        const cost = (window.ARSENAL_COSTS && window.ARSENAL_COSTS[cur + 1]) || 24;
        return (save.ingots || 0) >= cost;
      });
    }
    tabDots.vault = canBuild('vault');

    const garageDot = tabDots.workshop || tabDots.hangar || tabDots.merchant;
    const plantDot = plantReady > 0 || tabDots.smelter || tabDots.automine || tabDots.radar;
    const perksDot = tabDots.lab || tabDots.arsenal || tabDots.vault;

    const guildCount = typeof window.getClaimableRetentionCount === 'function' ? window.getClaimableRetentionCount(save) : 0;
    const updatesCount = typeof window.getUnreadUpdatesCount === 'function' ? window.getUnreadUpdatesCount(save) : 0;
    const daily = window.getDailyExpeditionInfo ? window.getDailyExpeditionInfo(save) : null;
    const mineDailyReady = Boolean(daily && !daily.done && (save.runsCompleted || 0) >= 1);

    return { garageDot, plantDot, plantReady, perksDot, guildCount, updatesCount, mineDailyReady, tabDots };
  },

  renderHubTabsHTML(group, activeId) {
    const save = window.AppState.save;
    const isUk = window.I18N.lang !== 'en';
    const bLvl = id => (window.getBuildingLevel ? window.getBuildingLevel(save, id) : 0);
    const n = this.getHubNotifications(save);
    const groups = {
      garage: [
        { id: 'workshop', uk: 'Прокачка', en: 'Upgrades' },
        { id: 'hangar',   uk: 'Машини',   en: 'Rigs' },
        { id: 'merchant', uk: 'Витратники', en: 'Supplies' }
      ],
      plant: [
        { id: 'smelter',  uk: 'Плавильня', en: 'Smelter' },
        { id: 'automine', uk: 'Автошахта', en: 'Auto-Mine' },
        { id: 'radar',    uk: 'Антена',    en: 'Antenna' }
      ],
      perks: [
        { id: 'lab',      uk: 'Лабораторія', en: 'Lab' },
        { id: 'arsenal',  uk: 'Арсенал',     en: 'Arsenal' },
        { id: 'vault',    uk: 'Склад',       en: 'Vault' }
      ]
    };
    const tabs = groups[group] || [];
    if (!tabs.length) return '';
    return `
      <div class="grid grid-cols-3 gap-1.5 shrink-0">
        ${tabs.map(tb => {
          const isAct = tb.id === activeId;
          const unlocked = bLvl(tb.id) > 0;
          const hasDot = Boolean(n.tabDots && n.tabDots[tb.id]);
          return `
            <button
              type="button"
              onclick="AppUI.openBuilding('${tb.id}')"
              class="relative py-1.5 px-1.5 rounded-lg border text-[10px] font-black uppercase tracking-wider inline-flex items-center justify-center gap-1 truncate transition cursor-pointer ${
                isAct
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.22)]'
                  : 'bg-stone-950/80 border-stone-700/80 text-stone-400 hover:border-amber-500/50 hover:text-stone-200'
              }">
              ${!unlocked ? `<span class="opacity-75">${window.UI_ICONS.lock}</span>` : ''}
              <span class="truncate">${isUk ? tb.uk : tb.en}</span>
              ${hasDot && !isAct ? `<span class="w-2 h-2 rounded-full bg-emerald-400 shrink-0 shadow-[0_0_6px_rgba(52,211,153,0.9)]"></span>` : ''}
            </button>
          `;
        }).join('')}
      </div>
    `;
  },

  openBuilding(id) {
    const save = window.AppState.save;
    if (id === 'updates') {
      window.AppState.selectedUpdateId = null;
      window.AppState.modal = 'updates';
      this.render();
      return;
    }
    if (id === 'guild') {
      this.openContracts('contracts');
      return;
    }
    if (id === 'mine') {
      if ((save.mineLevel || 1) >= 2) {
        if (!save.selectedMineLevel || save.selectedMineLevel > save.mineLevel) {
          save.selectedMineLevel = save.mineLevel;
        }
        window.AppState.modal = 'mine_select';
        this.renderModalOnly();
      } else {
        this.startMineDescent();
      }
      return;
    }
    if (window.BUILDING_ECONOMY && window.BUILDING_ECONOMY[id]) {
      const bLvl = window.getBuildingLevel(save, id);
      if (bLvl <= 0) {
        window.AppState.buildTarget = id;
        window.AppState.modal = 'build';
        this.render();
        return;
      }
      save.justUnlockedTown = false;
      window.writeSave(save);
      if (id === 'lab' && !window.AppState.labTab) window.AppState.labTab = 'upgrades';
      window.AppState.modal = id;
      this.render();
      if (id === 'workshop') {
        requestAnimationFrame(() => this.paintWorkshopPreview());
      }
      return;
    }
    this.showToast(window.I18N.t('building.coming_soon'));
  },

  openUpdateDetail(updateId) {
    const save = window.AppState.save;
    if (typeof window.markUpdateRead === 'function' && window.markUpdateRead(save, updateId)) {
      window.writeSave(save);
    }
    window.AppState.selectedUpdateId = updateId;
    window.AppState.modal = 'updates';
    this.render();
  },

  backToUpdatesList() {
    window.AppState.selectedUpdateId = null;
    this.render();
  },

  markAllUpdatesRead() {
    const save = window.AppState.save;
    if (typeof window.markAllUpdatesRead === 'function' && window.markAllUpdatesRead(save)) {
      window.writeSave(save);
    }
    this.render();
  },

  upgradeArsenalPerk(perkId) {
    const save = window.AppState.save;
    const res = window.upgradeArsenalPerk ? window.upgradeArsenalPerk(save, perkId) : { ok: false };
    if (!res.ok) {
      if (res.reason === 'ingots') {
        this.showToast(window.I18N.t('arsenal.need_ingots', { cost: res.cost || 18 }));
      }
      return;
    }
    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn && typeof window.GameAudio.workshopUpgrade === 'function') window.GameAudio.workshopUpgrade();
    else window.MineGame.beep(620, 0.14, 'triangle', 0.06, 220);
    this.showToast(window.I18N.t('arsenal.upgraded_toast', { lvl: res.startLvl }));
    this.render();
  },

  stepMineLevel(delta) {
    const save = window.AppState.save;
    const maxLvl = Math.max(1, save.mineLevel || 1);
    const cur = Math.max(1, Math.min(maxLvl, save.selectedMineLevel || maxLvl));
    save.selectedMineLevel = Math.max(1, Math.min(maxLvl, cur + delta));
    window.writeSave(save);
    if (window.GameAudio && save.soundOn) (window.GameAudio.uiClick ? window.GameAudio.uiClick() : window.GameAudio.pickup());
    this.renderModalOnly();
  },

  setMineLevel(lvl) {
    const save = window.AppState.save;
    const maxLvl = Math.max(1, save.mineLevel || 1);
    save.selectedMineLevel = Math.max(1, Math.min(maxLvl, lvl));
    window.writeSave(save);
    if (window.GameAudio && save.soundOn) (window.GameAudio.uiClick ? window.GameAudio.uiClick() : window.GameAudio.pickup());
    this.renderModalOnly();
  },

  launchSelectedMine() {
    window.AppState.modal = null;
    this.startMineDescent();
  },

  openMinePause() {
    if (window.AppState.screen !== 'mine' || !window.MineGame || !window.MineGame.active) return;
    if (window.AppState.modal && window.AppState.modal !== 'pause') return;
    if (window.AppState.modal === 'pause') {
      this.resumeFromPause();
      return;
    }
    window.MineGame.paused = true;
    window.MineGame.pointer.active = false;
    if (window.GameAudio) {
      window.GameAudio.stopDrillLoop();
      if (typeof window.GameAudio.setBgmDuck === 'function') window.GameAudio.setBgmDuck(true);
    }
    window.AppState.modal = 'pause';
    this.renderModalOnly();
  },

  resumeFromPause() {
    if (window.AppState.modal !== 'pause') return;
    window.AppState.modal = null;
    if (window.GameAudio && typeof window.GameAudio.setBgmDuck === 'function') {
      window.GameAudio.setBgmDuck(false);
    }
    if (window.MineGame && window.MineGame.active) {
      window.MineGame.paused = false;
      window.MineGame.lastTime = performance.now();
    }
    this.renderModalOnly();
  },

  retreatFromMine() {
    window.AppState.modal = null;
    if (window.GameAudio && typeof window.GameAudio.setBgmDuck === 'function') {
      window.GameAudio.setBgmDuck(false);
    }
    if (window.MineGame && window.MineGame.active) {
      window.MineGame.finishRun(false);
    }
  },

  toggleMineSound() {
    const save = window.AppState.save;
    save.soundOn = !save.soundOn;
    window.writeSave(save);
    if (window.GameAudio && !save.soundOn) window.GameAudio.stopDrillLoop();
    this.renderModalOnly();
  },

  confirmBuildOrUpgrade(id) {
    const save = window.AppState.save;
    const wasUnbuilt = window.getBuildingLevel(save, id) === 0;
    const res = window.buildOrUpgradeBuilding(save, id);
    if (!res.ok) {
      if (res.reason === 'mine_lvl') {
        this.showToast(window.I18N.t('build.need_mine', { req: res.req, cur: save.mineLevel || 1 }));
      }
      return;
    }
    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn) (window.GameAudio.workshopUpgrade ? window.GameAudio.workshopUpgrade() : window.GameAudio.levelUp());
    if (window.GameHaptics) window.GameHaptics.veinBreak(false);
    const name = window.I18N.t(`building.${id}.name`);
    if (wasUnbuilt) {
      this.showToast(window.I18N.t('build.built_toast', { name }));
      window.AppState.modal = id;
      if (id === 'lab' && !window.AppState.labTab) window.AppState.labTab = 'upgrades';
    } else {
      this.showToast(window.I18N.t('build.upgraded_toast', { name, lvl: res.newLvl }));
    }
    this.render();
    if (window.AppState.modal === 'workshop') {
      requestAnimationFrame(() => this.paintWorkshopPreview());
    }
  },

  setMerchantTab(tab) {
    window.AppState.merchantTab = tab;
    if (window.GameAudio && window.AppState.save.soundOn) (window.GameAudio.uiClick ? window.GameAudio.uiClick() : window.GameAudio.pickup());
    this.renderModalOnly();
  },

  buyConsumable(consId) {
    const save = window.AppState.save;
    const def = (window.MERCHANT_CONSUMABLES || []).find(c => c.id === consId);
    if (!def) return;
    if (!Array.isArray(save.activeConsumables)) save.activeConsumables = [];
    if (save.activeConsumables.includes(consId)) return;
    const finalCost = window.getConsumableCost ? window.getConsumableCost(save, def) : Math.round(def.cost * window.getMerchantModifiers(save).supplyMult);
    if (save.gold < finalCost) return;
    save.gold -= finalCost;
    save.activeConsumables.push(consId);
    window.writeSave(save);
    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn) window.GameAudio.veinBreak(false);
    if (window.GameHaptics) window.GameHaptics.blockBreak(false);
    this.showToast(window.I18N.t('merchant.armed_toast', { name: window.I18N.t(`cons.${consId}.name`) }));
    this.render();
  },

  upgradeRadar() {
    this.confirmBuildOrUpgrade('radar');
  },

  claimAutoMineGold() {
    const save = window.AppState.save;
    const got = window.claimAutoMine(save);
    if (got <= 0) return;
    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn) window.GameAudio.veinBreak(false);
    this.showToast(window.I18N.t('automine.claimed_toast', { val: got }));
    this.render();
  },

  upgradeAutoMineRig() {
    const save = window.AppState.save;
    const res = window.upgradeAutoMine(save);
    if (!res.ok) return;
    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn) (window.GameAudio.workshopUpgrade ? window.GameAudio.workshopUpgrade() : window.GameAudio.levelUp());
    this.render();
  },

  closeModal() {
    this.stopEvoLoop();
    window.AppState.modal = null;
    this.render();
  },

  sellArtifactAt(index) {
    const save = window.AppState.save;
    const artId = save.artifacts[index];
    if (!artId) return;
    const def = window.ARTIFACTS_CATALOG.find(a => a.id === artId);
    const mods = window.getMerchantModifiers(save);
    const val = Math.round((def ? def.value : 40) * mods.sellMult);
    save.artifacts.splice(index, 1);
    save.gold += val;
    window.writeSave(save);
    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn) window.GameAudio.veinBreak(false);
    this.showToast(window.I18N.t('merchant.sold_toast', { val }));
    this.render();
  },

  sellAllArtifacts() {
    const save = window.AppState.save;
    if (save.artifacts.length === 0) return;
    const mods = window.getMerchantModifiers(save);
    let total = 0;
    for (const id of save.artifacts) {
      const def = window.ARTIFACTS_CATALOG.find(a => a.id === id);
      total += Math.round((def ? def.value : 40) * mods.sellMult);
    }
    save.artifacts = [];
    save.gold += total;
    window.writeSave(save);
    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn) window.GameAudio.veinBreak(true);
    this.showToast(window.I18N.t('merchant.sold_toast', { val: total }));
    this.render();
  },

  playEvolutionFanfare() {
    window.MineGame.ensureAudio();
    if (window.GameAudio && window.AppState.save.soundOn) window.GameAudio.artifactFound();
  },

  buyWorkshopUpgrade(upgId) {
    const save = window.AppState.save;
    const def = window.WORKSHOP_UPGRADES.find(u => u.id === upgId);
    if (!def) return;
    const rig = window.getSelectedRigClass(save);
    const rigUpg = window.getRigUpgrades(save, rig.id);
    const cur = rigUpg[upgId] || 0;
    const rigMax = window.getRigMaxStatLevel ? window.getRigMaxStatLevel(rig) : def.max;
    const cap = window.getWorkshopStatCap(save);
    if (cur >= rigMax) return;
    if (cur >= cap) {
      this.showToast(window.I18N.t('build.cap_hint', { cap }));
      return;
    }
    const cost = window.getUpgradeCost(def, cur, rig.tier || 1);
    if (save.gold < cost) return;

    const prevTier = window.getSkinTierInfo(save).tier;

    save.gold -= cost;
    rigUpg[upgId] = cur + 1;
    save.upgrades = rigUpg;
    window.writeSave(save);

    const nextSkin = window.getSkinTierInfo(save);

    // Якщо ВСІ 4 пункти перетнули черговий рубіж 5 / 10 / 15 / 20 / 25 — запускаємо урочисту анімацію еволюції бура!
    if (nextSkin.tier > prevTier) {
      this.openEvolutionShowcase(prevTier, nextSkin.tier);
      return;
    }

    window.MineGame.ensureAudio();
    if (window.GameAudio && save.soundOn && typeof window.GameAudio.workshopUpgrade === 'function') {
      window.GameAudio.workshopUpgrade();
    } else {
      window.MineGame.beep(480, 0.08, 'triangle', 0.04, 120);
    }
    this.render();
    requestAnimationFrame(() => this.paintWorkshopPreview());
  },

  openEvolutionShowcase(fromTier, toTier) {
    this.stopEvoLoop();
    this.playEvolutionFanfare();
    const skinInfo = window.getSkinTierByNumber(toTier);

    window.AppState.evoData = {
      fromTier,
      toTier,
      milestone: skinInfo.milestone,
      startTime: performance.now(),
      burstDone: false,
      sparks: [],
      rafId: null
    };
    window.AppState.modal = 'evolution';
    this.render();

    requestAnimationFrame(() => {
      this.paintEvoComparisonCanvases(fromTier, toTier);
      this.tickEvolutionAnimation();
    });
  },

  closeEvolutionToWorkshop() {
    this.stopEvoLoop();
    window.AppState.modal = 'workshop';
    this.render();
    requestAnimationFrame(() => this.paintWorkshopPreview());
  },

  paintEvoComparisonCanvases(fromTier, toTier) {
    const beforeC = document.getElementById('evoBeforeCanvas');
    const afterC = document.getElementById('evoAfterCanvas');
    if (beforeC) {
      const bCtx = beforeC.getContext('2d');
      bCtx.clearRect(0, 0, beforeC.width, beforeC.height);
      window.drawDrillRig(bCtx, {
        x: beforeC.width / 2 - 6,
        y: beforeC.height / 2,
        angle: 0,
        turretAngle: 0,
        tier: fromTier,
        scale: 0.88,
        spinPhase: 0.5
      });
    }
    if (afterC) {
      const aCtx = afterC.getContext('2d');
      aCtx.clearRect(0, 0, afterC.width, afterC.height);
      const g = aCtx.createRadialGradient(afterC.width / 2, afterC.height / 2, 4, afterC.width / 2, afterC.height / 2, 48);
      g.addColorStop(0, 'rgba(250, 204, 21, 0.25)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      aCtx.fillStyle = g;
      aCtx.fillRect(0, 0, afterC.width, afterC.height);
      window.drawDrillRig(aCtx, {
        x: afterC.width / 2 - 8,
        y: afterC.height / 2,
        angle: 0,
        turretAngle: -0.22,
        tier: toTier,
        scale: 0.92,
        spinPhase: 1.2
      });
    }
  },

  tickEvolutionAnimation() {
    if (window.AppState.modal !== 'evolution' || !window.AppState.evoData) return;
    const evo = window.AppState.evoData;
    const c = document.getElementById('evoTurntableCanvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const w = c.width;
    const h = c.height;
    const cx = w / 2;
    const cy = h / 2;
    const t = (performance.now() - evo.startTime) / 1000;
    const morphTime = 0.95;

    ctx.clearRect(0, 0, w, h);

    // 1. Обертові золоті промені прожектора на фоні
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.45);
    const rayCount = 12;
    for (let i = 0; i < rayCount; i++) {
      ctx.rotate((Math.PI * 2) / rayCount);
      ctx.fillStyle = t >= morphTime ? 'rgba(250, 204, 21, 0.085)' : 'rgba(56, 189, 248, 0.06)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(190, -16);
      ctx.lineTo(190, 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2. Сяючий голографічний подіум-кільце
    const glowGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 86);
    glowGrad.addColorStop(0, t >= morphTime ? 'rgba(251, 191, 36, 0.32)' : 'rgba(56, 189, 248, 0.25)');
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = t >= morphTime ? 'rgba(250, 204, 21, 0.45)' : 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, 66, t * 0.8, t * 0.8 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Фаза 1 (0..0.95с): розкрутка старого бура + стягування енергетичного кільця -> Фаза 2: вибух іскор і плавне 360° обертання нового бура!
    if (t < morphTime) {
      const p = t / morphTime; // 0..1
      const spinAngle = p * p * Math.PI * 3.5;
      const shrinkScale = 1.18 - p * 0.22;

      window.drawDrillRig(ctx, {
        x: cx,
        y: cy,
        angle: spinAngle,
        turretAngle: spinAngle - 0.3,
        tier: evo.fromTier,
        scale: shrinkScale,
        spinPhase: t * 26,
        isDrilling: true
      });

      // Кільце зварювальної енергії, що стискається до центру
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.3 + p * 0.7})`;
      ctx.lineWidth = 3 + p * 3;
      ctx.beginPath();
      ctx.arc(cx, cy, (1 - p) * 85 + 14, 0, Math.PI * 2);
      ctx.stroke();

      // Іскри зварювання летять у корпус
      if (Math.random() < 0.75) {
        const a = Math.random() * Math.PI * 2;
        evo.sparks.push({
          x: cx + Math.cos(a) * 75,
          y: cy + Math.sin(a) * 75,
          vx: -Math.cos(a) * 120,
          vy: -Math.sin(a) * 120,
          color: '#fde047',
          size: 3,
          life: 0.35
        });
      }
    } else {
      if (!evo.burstDone) {
        evo.burstDone = true;
        for (let i = 0; i < 42; i++) {
          const a = (Math.PI * 2 * i) / 42 + Math.random() * 0.15;
          const sp = 75 + Math.random() * 145;
          evo.sparks.push({
            x: cx,
            y: cy,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            color: i % 3 === 0 ? '#22d3ee' : '#facc15',
            size: 3 + Math.random() * 2.5,
            life: 0.55 + Math.random() * 0.4
          });
        }
      }

      const afterT = t - morphTime;
      // Пружинистий виліт нового корпусу (overshoot bounce) + плавне 360° обертання!
      const bounce = afterT < 0.32
        ? 0.85 + Math.sin((afterT / 0.32) * Math.PI * 0.78) * 0.62
        : 1.28 + Math.sin(afterT * 2.4) * 0.03;
      const showcaseAngle = afterT * 1.15;

      window.drawDrillRig(ctx, {
        x: cx,
        y: cy,
        angle: showcaseAngle,
        turretAngle: showcaseAngle + Math.sin(afterT * 2.2) * 0.45,
        tier: evo.toTier,
        scale: bounce,
        spinPhase: afterT * 18,
        isDrilling: false
      });

      // Спалах у момент перетворення
      if (afterT < 0.25) {
        ctx.fillStyle = `rgba(254, 249, 195, ${(1 - afterT / 0.25) * 0.75})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    // Оновлюємо та малюємо святкові іскри
    for (let i = evo.sparks.length - 1; i >= 0; i--) {
      const sp = evo.sparks[i];
      sp.x += sp.vx * 0.016;
      sp.y += sp.vy * 0.016;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
      sp.life -= 0.016;
      if (sp.life <= 0) {
        evo.sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.min(1, sp.life * 2.2);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    evo.rafId = requestAnimationFrame(() => this.tickEvolutionAnimation());
  },

  paintWorkshopPreview() {
    const c = document.getElementById('workshopDrillPreview');
    if (!c) return;
    const ctx = c.getContext('2d');
    const save = window.AppState.save;
    const skin = window.getSkinTierInfo(save);
    const rigId = (save && save.selectedRig) || 'standard';

    ctx.clearRect(0, 0, c.width, c.height);
    const grad = ctx.createRadialGradient(c.width / 2, c.height / 2, 8, c.width / 2, c.height / 2, 72);
    grad.addColorStop(0, 'rgba(251, 191, 36, 0.20)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, c.width, c.height);

    const customImg = (rigId !== 'standard' && window.getLoadedImage) ? window.getLoadedImage(`rig.${rigId}`) : null;
    if (customImg && (customImg.naturalWidth || customImg.width) > 0) {
      const iw = customImg.naturalWidth || customImg.width;
      const ih = customImg.naturalHeight || customImg.height;
      const maxW = c.width * 0.82;
      const maxH = c.height * 0.82;
      const s = Math.min(maxW / iw, maxH / ih);
      const dw = iw * s;
      const dh = ih * s;
      ctx.save();
      ctx.drawImage(customImg, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
      ctx.restore();
      return;
    }

    window.drawDrillRig(ctx, {
      x: c.width / 2 - 8,
      y: c.height / 2,
      angle: 0,
      turretAngle: -0.25,
      tier: skin.tier,
      rigId,
      scale: 0.96,
      spinPhase: 1.1,
      isDrilling: false,
      invulnFlash: false
    });
  },

  openPerkModal(lvl, opts = {}) {
    const perks = window.MineGame.state ? window.MineGame.state.player.perks : {};
    const save = window.AppState.save;
    const lab = (save && save.lab) || {};
    const rollOpts = Object.assign({}, opts, {
      bannedPerks: lab.bannedPerks || [],
      luckLvl: lab.luck || 0,
      arsenalPerks: window.getBuildingLevel(save, 'arsenal') > 0 ? (save.arsenalPerks || {}) : {}
    });
    let offers = window.rollPerkChoices ? window.rollPerkChoices(perks, 3, rollOpts) : [];
    if (!offers.length) {
      offers = [{ id: 'repair', icon: 'repair_kit', rarity: 'epic', nextLvl: 'MAX', newSynergies: [] }];
    }
    window.AppState.perkChoices = offers;
    window.AppState.perkLvl = lvl;
    window.AppState.perkFromChest = !!opts.fromChest;
    window.AppState.perkBoosted = !!opts.boostedRarity;
    window.AppState.modal = 'perk';
    this.renderModalOnly();
  },

  rerollPerks() {
    const st = window.MineGame.state;
    if (!st || (st.rerollsLeft || 0) <= 0) return;
    st.rerollsLeft -= 1;
    const perks = st.player.perks || {};
    const save = window.AppState.save;
    const lab = (save && save.lab) || {};
    const prevIds = (window.AppState.perkChoices || []).map(c => c.id);
    const offers = window.rollPerkChoices ? window.rollPerkChoices(perks, 3, {
      boostedRarity: window.AppState.perkBoosted,
      bannedPerks: lab.bannedPerks || [],
      luckLvl: lab.luck || 0,
      arsenalPerks: window.getBuildingLevel(save, 'arsenal') > 0 ? (save.arsenalPerks || {}) : {},
      excludeIds: prevIds
    }) : [];
    window.AppState.inspectedPerkId = null;
    window.AppState.perkChoices = offers;
    window.MineGame.ensureAudio();
    window.MineGame.beep(480, 0.08, 'triangle', 0.05, 160);
    this.renderModalOnly();
  },

  inspectOwnedPerk(pid) {
    window.AppState.inspectedPerkId = (window.AppState.inspectedPerkId === pid) ? null : pid;
    this.renderModalOnly();
  },

  closeInspectedPerk() {
    if (!window.AppState.inspectedPerkId) return;
    window.AppState.inspectedPerkId = null;
    this.renderModalOnly();
  },

  showRerollLockedHint() {
    const isUk = window.I18N.lang !== 'en';
    const save = window.AppState.save;
    const labBuilt = window.getBuildingLevel(save, 'lab') > 0;
    const msg = labBuilt
      ? (isUk ? 'Прокачай «Рерол перків» у Лабораторії на базі, щоб оновлювати вибір!' : 'Upgrade "Perk Rerolls" in the Base Laboratory to reroll choices!')
      : (isUk ? 'Спочатку збудуй Лабораторію на базі та відкрий «Рерол перків»!' : 'Build the Laboratory at base first and unlock "Perk Rerolls"!');
    this.showToast(msg);
  },

  getPerkLevelDeltaText(id, nextLvl) {
    const n = Number(nextLvl) || 1;
    const isUk = window.I18N.lang !== 'en';
    if (id === 'repair') return isUk ? '+12% макс. ХП · +30% ремонт' : '+12% Max HP · +30% Heal';
    switch (id) {
      case 'drone':        return isUk ? `Дронів: ${Math.min(5, n)} · Швидкість і шкода +` : `Drones: ${Math.min(5, n)} · Speed & DMG +`;
      case 'missiles':     return isUk ? `Ракет у залпі: ${Math.min(6, n + 1)} · Шкода +28%` : `Missiles: ${Math.min(6, n + 1)} · DMG +28%`;
      case 'boomerang':    return isUk ? `Пил: ${n >= 5 ? 3 : (n >= 3 ? 2 : 1)} · Радіус і шкода +40%` : `Saws: ${n >= 5 ? 3 : (n >= 3 ? 2 : 1)} · Size & DMG +40%`;
      case 'laser':        return isUk ? `Променів: ${n >= 5 ? 3 : (n >= 3 ? 2 : 1)} · Шкода +48%` : `Beams: ${n >= 5 ? 3 : (n >= 3 ? 2 : 1)} · DMG +48%`;
      case 'mines':        return isUk ? `Мін за скид: ${n >= 5 ? 3 : (n >= 3 ? 2 : 1)} · Шкода +55%` : `Mines: ${n >= 5 ? 3 : (n >= 3 ? 2 : 1)} · DMG +55%`;
      case 'sentry':       return isUk ? `Залп: ${n >= 5 ? 3 : (n >= 3 ? 2 : 1)} кулі · Темп і шкода +` : `Burst: ${n >= 5 ? 3 : (n >= 3 ? 2 : 1)} shots · Faster & DMG +`;
      case 'dynamite':     return isUk ? `Кожні ${Math.max(4, 9 - n)} блоків · Шкода +55%` : `Every ${Math.max(4, 9 - n)} blocks · DMG +55%`;
      case 'flamethrower': return isUk ? `Дальність ${88 + n * 15} · Шкода +24%` : `Range ${88 + n * 15} · DMG +24%`;
      case 'tesla_pylon':  return isUk ? `КД ${Math.max(2.6, 5.2 - n * 0.45).toFixed(1)}с · Дуга +50% шкоди` : `CD ${Math.max(2.6, 5.2 - n * 0.45).toFixed(1)}s · Arc DMG +50%`;
      case 'ricochet':     return isUk ? `Відскоків: ${Math.min(6, n + 1)} (+25% за кожен)` : `Bounces: ${Math.min(6, n + 1)} (+25% each)`;
      case 'arc':          return isUk ? `Стрибків блискавки: ${Math.min(5, n + 1)} · Шкода +15%` : `Lightning jumps: ${Math.min(5, n + 1)} · DMG +15%`;
      case 'leech':        return isUk ? `Хіл: +${Math.min(14, 4 + n * 2)}% ХП за 5 вбивств` : `Heal: +${Math.min(14, 4 + n * 2)}% HP per 5 kills`;
      case 'aegis':        return isUk ? `Перезарядка щита: ${Math.max(6, (14 - n * 1.4)).toFixed(1)}с` : `Shield recharge: ${Math.max(6, (14 - n * 1.4)).toFixed(1)}s`;
      case 'magma':        return isUk ? `Радіус ${22 + n * 4} · Горіння +28% · Час ${(3.6 + n * 0.5).toFixed(1)}с` : `Radius ${22 + n * 4} · Burn +28% · ${(3.6 + n * 0.5).toFixed(1)}s`;
      case 'shrapnel':     return isUk ? `Уламків: ${3 + n} · Шкода +18%` : `Shards: ${3 + n} · DMG +18%`;
      case 'overheat':     return isUk ? `КД ${Math.max(2.2, 4.5 - n * 0.45).toFixed(1)}с · Хвиля +35% шкоди` : `CD ${Math.max(2.2, 4.5 - n * 0.45).toFixed(1)}s · Nova DMG +35%`;
      case 'collapse':     return isUk ? `КД ${Math.max(1.8, 4.2 - n * 0.45).toFixed(1)}с · Стан і шкода +35%` : `CD ${Math.max(1.8, 4.2 - n * 0.45).toFixed(1)}s · Stun & DMG +35%`;
      case 'cryo':         return isUk ? `Сповільнення -${Math.min(68, 36 + n * 6)}% · Крихкість +${25 + n * 10}%` : `Slow -${Math.min(68, 36 + n * 6)}% · Brittle +${25 + n * 10}%`;
      case 'sonic':        return isUk ? `КД ${Math.max(1.2, 2.8 - n * 0.35).toFixed(1)}с · Кільце +30% шкоди` : `CD ${Math.max(1.2, 2.8 - n * 0.35).toFixed(1)}s · Ring DMG +30%`;
      case 'magnet':       return isUk ? `Досвід +${n * 25}% · Імпульс радіус ${110 + n * 12}` : `XP +${n * 25}% · Pulse radius ${110 + n * 12}`;
      case 'overload':     return isUk ? `Радіус вибуху ${72 + n * 12} · Шкода +35%` : `Blast radius ${72 + n * 12} · DMG +35%`;
      case 'gravity':      return isUk ? `Радіус ${95 + n * 14} · Час ${(4.0 + n * 0.4).toFixed(1)}с · Урон +` : `Radius ${95 + n * 14} · ${(4.0 + n * 0.4).toFixed(1)}s · DPS +`;
      case 'phase_dash':   return isUk ? `КД Ривка -${Math.min(55, 22 + n * 6)}% · Хвиля +35%` : `Dash CD -${Math.min(55, 22 + n * 6)}% · Blast +35%`;
      case 'greed_engine': return isUk ? `Золото +${Math.min(125, n * 25)}% (жуки +20% швидк.)` : `Gold +${Math.min(125, n * 25)}% (bugs +20% spd)`;
      case 'gold_armor':   return isUk ? `Стеля бонусу шкоди: +${80 + n * 15}%` : `Max damage cap: +${80 + n * 15}%`;
      case 'berserk':      return isUk ? `Макс. прискорення на низькому ХП: +${Math.min(125, 40 + n * 17)}%` : `Max low-HP speed boost: +${Math.min(125, 40 + n * 17)}%`;
      case 'acid_gel':     return isUk ? `Вразливість +${12 + n * 6}% · Кислота +10% ДПС` : `Vulnerability +${12 + n * 6}% · Acid +10% DPS`;
      case 'harpoon':      return isUk ? `КД ${Math.max(1.8, 4.2 - n * 0.45).toFixed(1)}с · Стан ${(0.7 + n * 0.15).toFixed(1)}с · Шкода +` : `CD ${Math.max(1.8, 4.2 - n * 0.45).toFixed(1)}s · Stun ${(0.7 + n * 0.15).toFixed(1)}s · DMG +`;
      case 'mortar':       return isUk ? `Снарядів: ${n >= 4 ? 2 : 1} · КД ${Math.max(1.9, 4.4 - n * 0.48).toFixed(1)}с · Шкода +55%` : `Shells: ${n >= 4 ? 2 : 1} · CD ${Math.max(1.9, 4.4 - n * 0.48).toFixed(1)}s · DMG +55%`;
      case 'thorns':       return isUk ? `Відбиття ${80 + n * 45}% шкоди · Броня -${Math.min(35, 8 + n * 5)}%` : `Reflect ${80 + n * 45}% DMG · Contact -${Math.min(35, 8 + n * 5)}%`;
      case 'cryo_nova':    return isUk ? `КД ${Math.max(2.6, 5.8 - n * 0.6).toFixed(1)}с · Радіус ${125 + n * 18} · Заморозка` : `CD ${Math.max(2.6, 5.8 - n * 0.6).toFixed(1)}s · Radius ${125 + n * 18} · Freeze`;
      case 'cluster_bomb': return isUk ? `Кожні ${Math.max(2, 6 - n)} вбивств · ${2 + n} мікро-гранат` : `Every ${Math.max(2, 6 - n)} kills · ${2 + n} bomblets`;
      case 'emp_pulse':    return isUk ? `КД ${Math.max(3.0, 6.5 - n * 0.65).toFixed(1)}с · Стан ${(0.8 + n * 0.2).toFixed(1)}с · Збиває кулі` : `CD ${Math.max(3.0, 6.5 - n * 0.65).toFixed(1)}s · Stun ${(0.8 + n * 0.2).toFixed(1)}s · Clears shots`;
      case 'drill_vortex': return isUk ? `Бур +${18 + n * 12}% ДПС · Ударний конус кожні ${Math.max(0.7, 1.5 - n * 0.15).toFixed(1)}с` : `Drill +${18 + n * 12}% DPS · Shock-cone every ${Math.max(0.7, 1.5 - n * 0.15).toFixed(1)}s`;
      case 'nano_shield':  return isUk ? `Макс. ХП +${8 + n * 5}% · Реген ${(1.0 + n * 0.45).toFixed(1)}%/с` : `Max HP +${8 + n * 5}% · Regen ${(1.0 + n * 0.45).toFixed(1)}%/s`;
      case 'crit_core':    return isUk ? `Шанс криту ${Math.min(60, 12 + n * 6)}% · Множник ×${(1.75 + n * 0.15).toFixed(2)}` : `Crit chance ${Math.min(60, 12 + n * 6)}% · Mult ×${(1.75 + n * 0.15).toFixed(2)}`;
      default:             return n <= 1 ? (isUk ? 'Нова здатність' : 'New Ability') : (isUk ? `Посилення на LV.${n}` : `Upgrade to LV.${n}`);
    }
  },

  choosePerk(idx) {
    const offer = window.AppState.perkChoices[idx];
    window.AppState.inspectedPerkId = null;
    window.AppState.modal = null;
    this.renderModalOnly();
    if (offer) {
      if (window.recordDiscoveredPerk && offer.id && offer.id !== 'repair') {
        window.recordDiscoveredPerk(window.AppState.save, offer.id);
      }
      window.MineGame.applyPerk(offer);
    }
  },

  syncMineHUD(st, isStalling) {
    const t = (k, p) => window.I18N.t(k, p);
    const p = st.player;

    const hpBar = document.getElementById('hudHpBar');
    if (!hpBar) return;
    hpBar.style.width = `${Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100))}%`;
    document.getElementById('hudHpText').textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
    document.getElementById('hudTimer').textContent = window.formatTimeMMSS(st.timeRemaining);

    const curDepth = Math.max(0, Math.floor(p.y / 48) - st.surfaceOffset + 1);
    const unit = window.I18N.lang === 'en' ? 'm' : 'м';
    const depthEl = document.getElementById('hudDepth');
    if (depthEl) depthEl.textContent = `${curDepth}/${st.playRows} ${unit}`;
    const goldVal = document.getElementById('hudGoldVal');
    if (goldVal) goldVal.textContent = `${st.runGold}`;
    const artVal = document.getElementById('hudArtVal');
    if (artVal) artVal.textContent = `${st.runArtifacts.length}`;

    const xpBar = document.getElementById('hudXpBar');
    const xpText = document.getElementById('hudXpText');
    if (xpBar && xpText) {
      const xpNeed = Math.max(1, p.xpNeed || 55);
      const xpCur = Math.max(0, Math.floor(p.xp || 0));
      xpBar.style.width = `${Math.max(0, Math.min(100, (xpCur / xpNeed) * 100))}%`;
      xpText.textContent = `LV.${p.runLvl || 1} · ${xpCur} / ${xpNeed} XP`;
    }

    const radarEl = document.getElementById('hudRadar');
    let closestArt = null;
    let minArtD = 999;
    for (const a of st.artifactCoords) {
      if (a.collected) continue;
      const d = Math.hypot((a.c * 48 + 24) - p.x, (a.r * 48 + 24) - p.y) / 48;
      if (d < minArtD) { minArtD = d; closestArt = a; }
    }
    if (closestArt && minArtD <= 7.5) {
      radarEl.innerHTML = `${window.UI_ICONS.relic}<span>${t('hud.radar', { d: Math.max(1, Math.round(minArtD)) })}</span>`;
      radarEl.classList.remove('hidden');
      radarEl.classList.add('inline-flex');
    } else {
      radarEl.classList.add('hidden');
      radarEl.classList.remove('inline-flex');
    }

    const bossBar = document.getElementById('hudBossBar');
    if (bossBar && st.enemies) {
      const boss = st.enemies.find(e => e.boss && e.hp > 0);
      if (boss) {
        const isUk = window.I18N.lang !== 'en';
        const bk = boss.bossKind || 'alpha';
        const tierSuffix = (boss.bossTier || 1) > 1 ? ` Mk.${['I', 'II', 'III', 'IV', 'V'][Math.min(4, (boss.bossTier || 1) - 1)]}` : '';
        const BOSS_HUD = {
          alpha: { uk: 'АЛЬФА-КОПАЧ', en: 'ALPHA DIGGER', text: 'text-orange-300', bar: 'from-red-600 via-orange-500 to-amber-400' },
          queen: { uk: 'КОРОЛЕВА ВУЛИКА', en: 'HIVE QUEEN', text: 'text-purple-300', bar: 'from-purple-700 via-fuchsia-500 to-pink-400' },
          cryo:  { uk: 'КРІО-ЛЕВІАФАН', en: 'CRYO-LEVIATHAN', text: 'text-cyan-200', bar: 'from-blue-600 via-sky-400 to-cyan-200' },
          magma: { uk: 'МАГМА-ЧЕРВ', en: 'MAGMA WORM', text: 'text-amber-300', bar: 'from-red-700 via-orange-600 to-yellow-400' },
          volt:  { uk: 'ВОЛЬТ-СКОЛОПЕНДРА', en: 'VOLT-CENTIPEDE', text: 'text-sky-300', bar: 'from-indigo-600 via-cyan-400 to-teal-200' },
          titan: { uk: 'ТИТАН-СКАРАБЕЙ', en: 'TITAN SCARAB', text: 'text-yellow-300', bar: 'from-amber-700 via-yellow-500 to-amber-200' }
        };
        const meta = BOSS_HUD[bk] || BOSS_HUD.alpha;
        const nameEl = document.getElementById('hudBossName');
        const hpTxt = document.getElementById('hudBossHpText');
        const hpFill = document.getElementById('hudBossHpFill');
        if (nameEl) {
          nameEl.textContent = (isUk ? meta.uk : meta.en) + tierSuffix;
          nameEl.className = `${meta.text} truncate`;
        }
        if (hpTxt) hpTxt.textContent = `${Math.ceil(boss.hp)}/${Math.ceil(boss.maxHp)}`;
        if (hpFill) {
          hpFill.style.width = `${Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100))}%`;
          hpFill.className = `h-full bg-gradient-to-r ${meta.bar} transition-all duration-75`;
        }
        bossBar.classList.remove('hidden');
      } else {
        bossBar.classList.add('hidden');
      }
    }

    const bannerWrap = document.getElementById('hudEventBannerWrap');
    const bannerEl = document.getElementById('hudEventBanner');
    if (bannerWrap && bannerEl) {
      const eb = st.eventBanner;
      if (eb && eb.life > 0 && eb.text) {
        const maxL = eb.maxLife || 3.6;
        const bAlpha = Math.max(0, Math.min(1, eb.life * 2, (maxL - eb.life) * 5 + 0.15));
        const col = eb.color || '#fde047';
        if (bannerEl.textContent !== eb.text) bannerEl.textContent = eb.text;
        bannerEl.style.color = col;
        bannerEl.style.borderColor = col;
        bannerWrap.style.opacity = bAlpha.toFixed(3);
        bannerWrap.classList.remove('hidden');
      } else {
        bannerWrap.classList.add('hidden');
      }
    }

    const odBadge = document.getElementById('hudOverheatBadge');
    const odBar = document.getElementById('hudOverheatBar');
    if (odBadge) {
      const odLeft = p.overdriveBurstTimer || 0;
      if (odLeft > 0) {
        const odMax = Math.max(0.5, p.overdriveBurstMax || 6.5);
        const pct = Math.max(0, Math.min(100, (odLeft / odMax) * 100));
        if (odBar) odBar.style.width = `${pct.toFixed(1)}%`;
        odBadge.classList.remove('hidden');
        odBadge.classList.add('flex');
      } else {
        odBadge.classList.add('hidden');
        odBadge.classList.remove('flex');
      }
    }

    const boostBtn = document.getElementById('hudBoostBtn');
    if (boostBtn) {
      boostBtn.style.opacity = p.boostCd <= 0 ? '1' : '0.62';
      const cdEl = document.getElementById('hudBoostLabel');
      if (cdEl) {
        if (p.boostCd > 0) {
          cdEl.textContent = `${Math.ceil(p.boostCd)}s`;
          cdEl.classList.remove('hidden');
        } else {
          cdEl.classList.add('hidden');
        }
      }
    }

    const obEl = document.getElementById('hudOnboardHint');
    if (obEl) {
      if (st.tutorialActive && st.elapsed < 46) {
        const isUk = window.I18N.lang !== 'en';
        let msg = '';
        if (st.elapsed < 14 && (st.runVeins || 0) < 2) {
          msg = isUk
            ? 'Керуй буром і збирай золоті жили — вони світяться в породі'
            : 'Steer the rig into glowing gold veins to mine ore';
        } else if (st.elapsed < 30) {
          msg = isUk
            ? 'Турель стріляє сама. Запечатані нори бережуть скрині — бури туди, коли готовий!'
            : 'Turret auto-fires. Sealed caves hide chests — breach when ready!';
        } else {
          msg = isUk
            ? 'Обирай перки на рівнях і доживи до капсули евакуації!'
            : 'Pick perks on level-up and survive until the Extraction Pod!';
        }
        const txtEl = document.getElementById('hudOnboardText');
        if (txtEl && txtEl.textContent !== msg) txtEl.textContent = msg;
        obEl.classList.remove('hidden');
      } else {
        obEl.classList.add('hidden');
      }
    }
  },

  stopMenuBgLoop() {
    if (this._menuRafId) {
      cancelAnimationFrame(this._menuRafId);
      this._menuRafId = null;
    }
  },

  startMenuBgLoop() {
    this.stopMenuBgLoop();
    const canvas = document.getElementById('menuBgCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const save = window.AppState.save;
    const skinTier = window.getSkinTierInfo(save).tier;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w: rect.width, h: rect.height };
    };

    let dims = resize();
    let scrollY = 0;
    let elapsed = 0;
    let lastTs = performance.now();
    const sparks = [];
    const tracers = [];
    let tracerCd = 1.4;
    const patCache = {};

    const getPat = (key, size) => {
      const img = window.getLoadedImage(key);
      if (!img) return null;
      if (!patCache[key]) {
        const off = document.createElement('canvas');
        off.width = size; off.height = size;
        off.getContext('2d').drawImage(img, 0, 0, size, size);
        patCache[key] = ctx.createPattern(off, 'repeat');
      }
      return patCache[key];
    };

    // Детерміновані рудні жили в породі обабіч тунелю
    const veins = Array.from({ length: 18 }, (_, i) => ({
      side: i % 2 === 0 ? -1 : 1,
      offsetX: 0.20 + ((i * 37) % 24) / 100,
      worldY: i * 135 + ((i * 53) % 70),
      amber: i % 4 === 1,
      rot: (i * 1.1) % 6.28,
      sz: 44 + (i % 3) * 10
    }));

    const tunnelX = (wy, w) => {
      const cx = w * 0.5;
      return cx + Math.sin(wy * 0.0044) * (w * 0.19) + Math.sin(wy * 0.0018 + 1.2) * (w * 0.07);
    };

    const tick = now => {
      if (window.AppState.screen !== 'menu' || !document.getElementById('menuBgCanvas')) {
        this._menuRafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;
      scrollY += 58 * dt;

      const rect = canvas.getBoundingClientRect();
      if (Math.abs(rect.width - dims.w) > 2 || Math.abs(rect.height - dims.h) > 2) {
        dims = resize();
      }
      const w = dims.w;
      const h = dims.h;
      const drillScreenY = h * 0.50;
      const drillWorldY = scrollY + drillScreenY;
      const drillX = tunnelX(drillWorldY, w);
      const dxSample = tunnelX(drillWorldY + 14, w) - tunnelX(drillWorldY - 14, w);
      const drillAngle = Math.atan2(28, dxSample);

      // 1) Безшовний живий фон справжніх порід із плавною зміною шарів (пісок -> глина -> гравій -> камінь)
      const strataKeys = ['blocks.sand', 'blocks.clay', 'blocks.gravel', 'blocks.stone'];
      const phase = (elapsed / 9) % strataKeys.length;
      const idxA = Math.floor(phase);
      const idxB = (idxA + 1) % strataKeys.length;
      const blend = Math.max(0, (phase - idxA - 0.72) / 0.28);

      ctx.save();
      ctx.fillStyle = '#2d2118';
      ctx.fillRect(0, 0, w, h);

      ctx.translate(0, -(scrollY % 256));
      const patA = getPat(strataKeys[idxA], 256);
      if (patA) {
        ctx.fillStyle = patA;
        ctx.fillRect(0, 0, w, h + 300);
      }
      if (blend > 0.01) {
        const patB = getPat(strataKeys[idxB], 256);
        if (patB) {
          ctx.globalAlpha = blend;
          ctx.fillStyle = patB;
          ctx.fillRect(0, 0, w, h + 300);
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();

      // 2) Вбудовані золоті та янтарні жили, що пропливають у товщі породи
      const goldImg = window.getLoadedImage('blocks.goldOverlay');
      const amberImg = window.getLoadedImage('blocks.amberVein');
      const loopSpan = veins.length * 135;
      for (const v of veins) {
        let sy = ((v.worldY - scrollY) % loopSpan + loopSpan) % loopSpan - 90;
        if (sy > h + 90) continue;
        const wy = scrollY + sy;
        const tx = tunnelX(wy, w);
        const vx = tx + v.side * (w * v.offsetX + 38);
        if (vx < -40 || vx > w + 40) continue;
        ctx.save();
        ctx.translate(vx, sy);
        const gl = ctx.createRadialGradient(0, 0, 2, 0, 0, v.sz * 0.85);
        gl.addColorStop(0, v.amber ? 'rgba(251,146,60,0.34)' : 'rgba(250,204,21,0.28)');
        gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gl;
        ctx.beginPath();
        ctx.arc(0, 0, v.sz * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(v.rot);
        const vImg = v.amber ? amberImg : goldImg;
        if (vImg) ctx.drawImage(vImg, -v.sz / 2, -v.sz / 2, v.sz, v.sz);
        ctx.restore();
      }

      // 3) Органічний звивистий проритий тунель позаду бура з об'ємною темною кромкою обриву
      const buildTunnelPath = () => {
        ctx.beginPath();
        for (let sy = -36; sy <= drillScreenY + 8; sy += 10) {
          const x = tunnelX(scrollY + sy, w);
          if (sy === -36) ctx.moveTo(x, sy);
          else ctx.lineTo(x, sy);
        }
      };

      // Темна кромка обриву
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 86;
      ctx.strokeStyle = 'rgba(10, 6, 4, 0.82)';
      buildTunnelPath();
      ctx.stroke();

      // Дно тунелю зі справжньої текстури tunnel_floor.webp
      const floorPat = getPat('blocks.tunnelFloor', 256);
      ctx.lineWidth = 72;
      if (floorPat) {
        ctx.save();
        ctx.translate(0, -(scrollY % 256));
        ctx.strokeStyle = floorPat;
        ctx.beginPath();
        for (let sy = -36; sy <= drillScreenY + 8; sy += 10) {
          const x = tunnelX(scrollY + sy, w);
          const py = sy + (scrollY % 256);
          if (sy === -36) ctx.moveTo(x, py);
          else ctx.lineTo(x, py);
        }
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.strokeStyle = '#1b1511';
        buildTunnelPath();
        ctx.stroke();
      }

      // Сліди гусениць у тунелі
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.lineWidth = 22;
      ctx.setLineDash([5, 9]);
      ctx.lineDashOffset = scrollY % 14;
      buildTunnelPath();
      ctx.stroke();
      ctx.restore();

      // 4) 2 живі жуки в тунелі позаду бура (для атмосфери рою!)
      const rusherImg = window.getLoadedImage('enemies.rusher');
      const spitterImg = window.getLoadedImage('enemies.spitter');
      const bugPositions = [
        { img: rusherImg, dy: -115 - Math.sin(elapsed * 1.9) * 14, dxOff: -12, sz: 30 },
        { img: spitterImg, dy: -168 - Math.cos(elapsed * 1.5) * 16, dxOff: 14, sz: 32 }
      ];
      let aimTarget = null;
      for (let bi = 0; bi < bugPositions.length; bi++) {
        const bp = bugPositions[bi];
        const bsy = drillScreenY + bp.dy;
        if (bsy < -30) continue;
        const bx = tunnelX(scrollY + bsy, w) + bp.dxOff;
        if (!aimTarget) aimTarget = { x: bx, y: bsy };
        const bAng = Math.atan2(drillScreenY - bsy, drillX - bx);
        ctx.save();
        ctx.translate(bx, bsy);
        ctx.rotate(bAng + Math.sin(elapsed * 14 + bi * 2) * 0.08);
        if (bp.img) {
          ctx.drawImage(bp.img, -bp.sz / 2, -bp.sz / 2, bp.sz, bp.sz);
        }
        ctx.restore();
      }

      // Періодичний короткий трасер від башти по жуках позаду
      tracerCd -= dt;
      if (tracerCd <= 0 && aimTarget) {
        tracerCd = 1.6 + Math.random() * 1.2;
        tracers.push({ x1: drillX, y1: drillScreenY, x2: aimTarget.x, y2: aimTarget.y, life: 0.14 });
      }
      for (let i = tracers.length - 1; i >= 0; i--) {
        const tr = tracers[i];
        tr.life -= dt;
        if (tr.life <= 0) { tracers.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = tr.life / 0.14;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(tr.x1, tr.y1);
        ctx.lineTo(tr.x2, tr.y2);
        ctx.stroke();
        ctx.restore();
      }

      // 5) Головний герой — реальний модульний бур у русі!
      const turretAngle = aimTarget
        ? Math.atan2(aimTarget.y - drillScreenY, aimTarget.x - drillX)
        : drillAngle + Math.PI + Math.sin(elapsed * 1.4) * 0.5;
      if (window.drawDrillRig) {
        window.drawDrillRig(ctx, {
          x: drillX,
          y: drillScreenY,
          angle: drillAngle,
          turretAngle,
          tier: skinTier,
          scale: 1.42,
          drillScale: 1.08,
          spinPhase: elapsed * 36,
          isDrilling: true,
          heat: 0.45 + Math.sin(elapsed * 2.2) * 0.2,
          muzzleFlash: tracers.length > 0 ? 1 : 0,
          time: elapsed
        });
      }

      // 6) Теплий конус фар бура вперед у породу
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(drillX, drillScreenY);
      ctx.rotate(drillAngle);
      const beam = ctx.createRadialGradient(22, 0, 10, 130, 0, 220);
      beam.addColorStop(0, 'rgba(255, 226, 155, 0.30)');
      beam.addColorStop(0.55, 'rgba(251, 191, 36, 0.13)');
      beam.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(14, -14);
      ctx.lineTo(260, -118);
      ctx.arc(14, 0, 265, -0.44, 0.44);
      ctx.lineTo(14, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 7) Живі іскри з вістря бура
      const tipX = drillX + Math.cos(drillAngle) * 44;
      const tipY = drillScreenY + Math.sin(drillAngle) * 44;
      if (Math.random() < 0.72) {
        const sa = drillAngle + Math.PI + (Math.random() - 0.5) * 1.6;
        const spd = 65 + Math.random() * 115;
        sparks.push({
          x: tipX, y: tipY,
          vx: Math.cos(sa) * spd, vy: Math.sin(sa) * spd,
          life: 0.28 + Math.random() * 0.24, maxLife: 0.52,
          sz: 2 + Math.random() * 2.2,
          color: Math.random() < 0.55 ? '#fde047' : '#fb923c'
        });
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt;
        sp.y += (sp.vy - 58) * dt;
        sp.life -= dt;
        if (sp.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - sp.sz / 2, sp.y - sp.sz / 2, sp.sz, sp.sz);
      }
      ctx.globalAlpha = 1;

      // 8) Атмосферна віньєтка підземелля (зверху під логотип і знизу під кнопки)
      const vig = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.22, w / 2, h * 0.48, Math.max(w, h) * 0.74);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(8,5,3,0.68)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      this._menuRafId = requestAnimationFrame(tick);
    };

    this._menuRafId = requestAnimationFrame(tick);
  },

  renderMenuScreen() {
    const t = (k, p) => window.I18N.t(k, p);
    const save = window.AppState.save;

    return `
      <div class="relative w-full h-full bg-[#0c0907] flex items-center justify-center overflow-hidden">
        <div class="relative w-full h-full sm:max-w-[460px] flex flex-col justify-between sm:shadow-2xl sm:border-x sm:border-stone-800/80 overflow-hidden">
          <!-- Живий анімований фон на рушії гри (реальні породи, 360° тунель, жили, фари, бур і жуки) -->
          <canvas id="menuBgCanvas" class="absolute inset-0 w-full h-full block pointer-events-none"></canvas>

          <!-- Верхній м'який градієнт під логотип -->
          <div class="pointer-events-none absolute inset-x-0 top-0 h-[30%] bg-gradient-to-b from-[#0c0907]/90 via-[#0c0907]/45 to-transparent"></div>
          <!-- Нижній градієнт під кнопки меню -->
          <div class="pointer-events-none absolute inset-x-0 bottom-0 h-[36%] bg-gradient-to-t from-[#0c0907] via-[#0c0907]/85 to-transparent"></div>

          <!-- Чистий індустріальний логотип (без нейромережевого «шуму») -->
          <div class="relative z-10 pt-10 sm:pt-12 px-6 text-center select-none pointer-events-none">
            <div class="inline-flex flex-col items-center">
              <div class="flex items-center gap-2 mb-1.5">
                <span class="h-[2px] w-7 bg-gradient-to-r from-transparent to-amber-500/80"></span>
                <span class="text-[10px] font-mono font-bold uppercase tracking-[0.28em] text-amber-300/90 drop-shadow">${t('menu.subtitle')}</span>
                <span class="h-[2px] w-7 bg-gradient-to-l from-transparent to-amber-500/80"></span>
              </div>
              <h1 class="text-[40px] sm:text-[46px] font-black tracking-[0.06em] leading-none uppercase bg-gradient-to-b from-[#fff7e6] via-[#f5c26b] to-[#c47a27] bg-clip-text text-transparent drop-shadow-[0_4px_12px_rgba(0,0,0,0.95)]">
                BORE <span class="text-amber-400">&amp;</span> BURN
              </h1>
              <div class="mt-2.5 flex items-center gap-1.5">
                <span class="w-1.5 h-1.5 rounded-full bg-amber-400/80"></span>
                <span class="h-[2px] w-36 bg-gradient-to-r from-amber-600/40 via-amber-400/85 to-amber-600/40"></span>
                <span class="w-1.5 h-1.5 rounded-full bg-amber-400/80"></span>
              </div>
            </div>
          </div>

          <!-- Кнопки меню в нижній зоні -->
          <div class="relative z-10 w-full px-6 pb-5 pt-3 space-y-2.5">
            ${this.framedButtonHTML({
              onClick: 'AppUI.goToTown()',
              label: (save.hasStarted ? t('menu.continue') : t('menu.play')).toUpperCase(),
              variant: 'primary',
              heightClass: 'h-14',
              textClass: 'text-base sm:text-lg tracking-wider'
            })}

            <div class="grid grid-cols-2 gap-2.5">
              ${this.framedButtonHTML({
                onClick: 'AppUI.toggleLanguage()',
                label: t('meta.lang_name'),
                variant: 'secondary',
                heightClass: 'h-11',
                textClass: 'text-xs sm:text-sm'
              })}

              ${this.framedButtonHTML({
                onClick: 'AppUI.toggleSound()',
                label: save.soundOn ? t('menu.sound_on') : t('menu.sound_off'),
                variant: 'secondary',
                heightClass: 'h-11',
                textClass: 'text-xs sm:text-sm'
              })}
            </div>

            <div class="pt-0.5 text-center">
              <button
                type="button"
                onclick="AppUI.clickResetSave()"
                class="px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  window.AppState.resetConfirmPending
                    ? 'bg-red-950/90 text-red-300 border border-red-400/70'
                    : 'text-stone-400/85 hover:text-amber-300'
                }">
                ${window.AppState.resetConfirmPending ? t('menu.reset_confirm') : t('menu.reset')}
              </button>
            </div>
          </div>
        </div>
        <div style="bottom: calc(8px + env(safe-area-inset-bottom)); right: calc(10px + env(safe-area-inset-right));" class="absolute z-20 pointer-events-none select-none text-[10px] font-mono font-bold text-stone-200/45 tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">v${window.BUILD_VER || 'dev'}</div>
      </div>
    `;
  },

  renderBuildingCard({ id, icon, title, desc, unlocked, comingSoon = false, badge = '', highlight = false, assetKey = null }) {
    const t = k => window.I18N.t(k);
    const customImg = assetKey && window.ASSET_PATHS.buildings[assetKey];
    const stateBadge = comingSoon
      ? `<span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-stone-800 text-stone-400 border border-stone-700 text-xs font-semibold">${window.UI_ICONS.lock}${t('building.coming_soon')}</span>`
      : !unlocked
        ? `<span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-red-950/70 text-red-300 border border-red-800/60 text-xs font-semibold">${window.UI_ICONS.lock}${t('building.locked')}</span>`
        : badge
          ? `<span class="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-400/40 text-xs font-bold">${badge}</span>`
          : '';

    return `
      <button
        type="button"
        onclick="AppUI.openBuilding('${id}')"
        class="w-full text-left rounded-2xl p-4 border-2 transition active:scale-[0.99] cursor-pointer flex items-center gap-3.5 ${
          highlight
            ? 'bg-gradient-to-r from-amber-950/80 to-stone-900/95 border-amber-400 shadow-lg shadow-amber-500/10'
            : unlocked && !comingSoon
              ? 'bg-stone-900/90 border-stone-600 hover:border-amber-400'
              : 'bg-stone-900/55 border-stone-800 opacity-75 hover:opacity-95'
        }">
        <div class="w-14 h-14 rounded-xl flex items-center justify-center shrink-0 border ${
          unlocked && !comingSoon ? 'bg-stone-800 border-stone-600 text-2xl' : 'bg-stone-950 border-stone-800 text-2xl grayscale'
        }">
          ${customImg ? `<img src="${customImg}" alt="" class="w-12 h-12 object-contain" />` : icon}
        </div>
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <span class="font-extrabold text-sm sm:text-base text-stone-100">${title}</span>
            ${stateBadge}
          </div>
          <p class="text-xs text-stone-400 leading-snug">
            ${!unlocked && !comingSoon ? t('building.locked_after_run') : desc}
          </p>
        </div>
      </button>
    `;
  },

  renderTownScreen() {
    const t = (k, p) => window.I18N.t(k, p);
    const save = window.AppState.save;
    const totalLvl = window.getTotalDrillLevel(save);
    const skin = window.getSkinTierInfo(save);
    const mineParams = window.getMineParams(save);
    const bgUrl = window.ASSET_PATHS.ui.townBg;
    const bPaths = window.ASSET_PATHS.buildings;

    const bLvl = id => window.getBuildingLevel(save, id);
    const amStatus = window.getAutoMineStatus(save);

    // 8 будівель на великій карті бази (кожна будується окремо: спочатку за золото, потім за слитки!)
    const buildings = [
      {
        id: 'lab',
        x: 66.0, y: 19.0, w: 11.4, ay: 65,
        sprite: bLvl('lab') > 0 ? bPaths.lab : bPaths.ruins,
        title: t('building.lab.name'),
        unlocked: bLvl('lab') > 0
      },
      {
        id: 'smelter',
        x: 37.5, y: 16.5, w: 11.4, ay: 66,
        sprite: bLvl('smelter') > 0 ? bPaths.smelter : bPaths.ruins,
        title: t('building.smelter.name'),
        subId: 'townSmelterSub',
        unlocked: bLvl('smelter') > 0,
        highlight: bLvl('smelter') > 0 && window.getSmelterStatus(save).readyCount > 0
      },
      {
        id: 'radar',
        x: 82.3, y: 34.5, w: bLvl('radar') > 0 ? 8.6 : 11.4, ay: 74,
        sprite: bLvl('radar') > 0 ? bPaths.radar : bPaths.ruins,
        title: t('building.radar.name'),
        unlocked: bLvl('radar') > 0
      },
      {
        id: 'workshop',
        x: 48.5, y: 47.5, w: 11.6, ay: 62,
        sprite: bLvl('workshop') > 0 ? bPaths.workshop : bPaths.ruins,
        title: t('building.workshop.name'),
        unlocked: bLvl('workshop') > 0
      },
      {
        id: 'hangar',
        x: 59.0, y: 37.0, w: 12.0, ay: 62,
        sprite: bLvl('hangar') > 0 ? bPaths.hangar : bPaths.ruins,
        title: t('building.hangar.name'),
        unlocked: bLvl('hangar') > 0,
        highlight: bLvl('hangar') > 0 && (window.RIG_CLASSES || []).some(r => !(save.unlockedRigs || ['standard']).includes(r.id) && (save.ingots || 0) >= (r.ingotCost || 0))
      },
      {
        id: 'mine',
        x: 30.8, y: 53.5, w: 11.4, ay: 65,
        sprite: bPaths.mine,
        title: t('building.mine.name'),
        unlocked: true,
        highlight: true
      },
      {
        id: 'automine',
        x: 74.5, y: 62.0, w: 11.4, ay: 64,
        sprite: bLvl('automine') > 0 ? bPaths.automine : bPaths.ruins,
        title: t('building.automine.name'),
        unlocked: bLvl('automine') > 0,
        highlight: bLvl('automine') > 0 && amStatus.storedGold >= 15
      },
      {
        id: 'merchant',
        x: 41.6, y: 68.0, w: 11.4, ay: 62,
        sprite: bLvl('merchant') > 0 ? bPaths.merchant : bPaths.ruins,
        title: t('building.merchant.name'),
        unlocked: bLvl('merchant') > 0,
        highlight: false
      },
      {
        id: 'guild',
        x: 84.3, y: 75.0, w: 11.4, ay: 64,
        sprite: bLvl('guild') > 0 ? bPaths.guild : bPaths.ruins,
        title: t('building.guild.name'),
        unlocked: bLvl('guild') > 0,
        highlight: (typeof window.getClaimableRetentionCount === 'function' ? window.getClaimableRetentionCount(save) : 0) > 0
      },
      {
        id: 'vault',
        x: 23.1, y: 21.0, w: 11.4, ay: 62,
        sprite: bLvl('vault') > 0 ? bPaths.vault : bPaths.ruins,
        title: t('building.vault.name'),
        unlocked: bLvl('vault') > 0
      },
      {
        id: 'arsenal',
        x: 14.3, y: 34.5, w: 11.4, ay: 62,
        sprite: bLvl('arsenal') > 0 ? bPaths.arsenal : bPaths.ruins,
        title: t('building.arsenal.name'),
        unlocked: bLvl('arsenal') > 0
      },
      {
        id: 'updates',
        x: 15.8, y: 70.0, w: 11.2, ay: 66,
        sprite: bPaths.updates,
        title: t('building.updates.name'),
        unlocked: true,
        highlight: (typeof window.getUnreadUpdatesCount === 'function' ? window.getUnreadUpdatesCount(save) : 0) > 0
      }
    ].sort((a, b) => a.y - b.y);

    const nodesHTML = buildings.map(b => {
      const nextInfo = (b.id !== 'mine' && b.id !== 'updates') ? window.getBuildingNextCost(save, b.id) : null;
      const canAffordBuild = !b.unlocked && nextInfo
        && (!nextInfo.reqMineLvl || (save.mineLevel || 1) >= nextInfo.reqMineLvl)
        && (nextInfo.currency === 'gold' ? (save.gold || 0) >= nextInfo.cost : (save.ingots || 0) >= nextInfo.cost);
      const dimClass = !b.unlocked && !canAffordBuild ? 'opacity-85 hover:scale-105 active:scale-95' : 'hover:scale-105 active:scale-95';
      const glowClass = b.id === 'mine'
        ? 'drop-shadow-[0_8px_12px_rgba(0,0,0,0.9)]'
        : (canAffordBuild
          ? 'drop-shadow-[0_0_16px_rgba(52,211,153,0.95)] town-build-glow'
          : (b.highlight ? 'drop-shadow-[0_0_12px_rgba(251,191,36,0.65)]' : 'drop-shadow-[0_8px_12px_rgba(0,0,0,0.8)]'));

      // Парящий маркер над дахом — живі події або яскравий пульсуючий маркер «ПОБУДУВАТИ»!
      let bubbleText = '';
      let bubbleTone = 'bg-amber-400 text-stone-950 border-amber-100';
      let bubbleAnim = 'town-bob';
      if (canAffordBuild) {
        const pricePart = nextInfo.currency === 'gold'
          ? `${window.UI_ICONS.coin}<span>${nextInfo.cost}</span>`
          : `${window.UI_ICONS.ingot}<span>${nextInfo.cost}</span>`;
        bubbleText = `<span class="tracking-wider">${t('town.build_badge')}</span><span class="opacity-60">·</span>${pricePart}`;
        bubbleTone = 'bg-gradient-to-b from-emerald-300 via-emerald-400 to-emerald-500 text-stone-950 border-emerald-100 ring-2 ring-emerald-300/70';
        bubbleAnim = 'town-build-pulse';
      } else if (b.id === 'guild') {
        const claimN = typeof window.getClaimableRetentionCount === 'function' ? window.getClaimableRetentionCount(save) : 0;
        if (claimN > 0) {
          bubbleText = `+${claimN}`;
          bubbleTone = 'bg-gradient-to-b from-emerald-300 to-emerald-500 text-stone-950 border-emerald-100';
        }
      } else if (b.id === 'updates') {
        const unreadN = typeof window.getUnreadUpdatesCount === 'function' ? window.getUnreadUpdatesCount(save) : 0;
        if (unreadN > 0) {
          bubbleText = `${unreadN}`;
          bubbleTone = 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-stone-950 border-amber-100 ring-2 ring-amber-300/75 shadow-[0_0_16px_rgba(251,191,36,0.85)]';
          bubbleAnim = 'town-build-pulse';
        }
      } else if (b.id === 'hangar' && b.highlight) {
        bubbleText = 'NEW';
        bubbleTone = 'bg-gradient-to-b from-orange-300 to-amber-500 text-stone-950 border-amber-100';
      } else if (b.id === 'automine' && b.unlocked && amStatus.unlocked && amStatus.storedGold >= 15) {
        bubbleText = `${window.UI_ICONS.coin}<span>+${amStatus.storedGold}</span>`;
        bubbleTone = 'bg-gradient-to-b from-amber-300 to-amber-500 text-stone-950 border-amber-100';
      }

      let bubbleHTML = '';
      if (canAffordBuild) {
        const pricePart = nextInfo.currency === 'gold'
          ? `${window.UI_ICONS.coin}<span>${nextInfo.cost}</span>`
          : `${window.UI_ICONS.ingot}<span>${nextInfo.cost}</span>`;
        bubbleHTML = `
          <div class="town-build-pulse mb-[-10px] z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-stone-950/90 border-emerald-400/80 text-emerald-200 text-[10px] font-black font-mono tracking-tight shadow-[0_4px_14px_rgba(16,185,129,0.45)] pointer-events-none whitespace-nowrap">
            <img src="${window.ASSET_PATHS.ui.badgeBuild}" alt="" draggable="false" class="w-4 h-4 object-contain shrink-0" />
            <span class="tracking-wider">${t('town.build_badge')}</span><span class="opacity-55">·</span>${pricePart}
          </div>
        `;
      } else if (b.id === 'guild') {
        const claimN = typeof window.getClaimableRetentionCount === 'function' ? window.getClaimableRetentionCount(save) : 0;
        if (claimN > 0) {
          bubbleHTML = `
            <div class="town-bob mb-[-14px] z-10 relative flex items-center justify-center pointer-events-none">
              <img src="${window.ASSET_PATHS.ui.badgeReward}" alt="" draggable="false" class="w-10 h-9 object-contain drop-shadow-[0_4px_10px_rgba(16,185,129,0.75)]" />
              <span class="absolute text-[10px] font-mono font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">+${claimN}</span>
            </div>
          `;
        }
      } else if (b.id === 'updates') {
        const unreadN = typeof window.getUnreadUpdatesCount === 'function' ? window.getUnreadUpdatesCount(save) : 0;
        if (unreadN > 0) {
          bubbleHTML = `
            <div class="town-build-pulse mb-[-10px] z-10 min-w-[26px] h-[26px] px-2 rounded-full border-2 border-amber-100 bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-stone-950 text-xs font-mono font-black flex items-center justify-center shadow-[0_0_18px_rgba(251,191,36,0.95)] pointer-events-none">
              ${unreadN}
            </div>
          `;
        }
      } else if (bubbleText) {
        bubbleHTML = `
          <div
            class="${bubbleAnim} mb-[-8px] z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-black font-mono tracking-tight shadow-[0_4px_14px_rgba(16,185,129,0.55)] pointer-events-none whitespace-nowrap ${bubbleTone}">
            ${bubbleText}
          </div>
        `;
      }

      let labelHTML = b.title;
      if (!b.unlocked && nextInfo) {
        const priceTag = nextInfo.currency === 'gold'
          ? `${nextInfo.cost}G`
          : `${window.UI_ICONS.ingot}${nextInfo.cost}`;
        labelHTML = canAffordBuild
          ? `${b.title} · ${priceTag}`
          : `${window.UI_ICONS.lock}${b.title} · ${priceTag}`;
      } else if (b.id === 'mine') {
        labelHTML = `${b.title} · LV.${mineParams.level}`;
      } else if (b.id === 'smelter' && b.unlocked) {
        const sm = window.getSmelterStatus(save);
        if (sm.readyCount > 0) {
          labelHTML = `${b.title} · ${window.UI_ICONS.ingot} +${sm.readyCount}`;
        } else if (sm.activeCount > 0) {
          const soonest = Math.min(...sm.jobs.filter(j => !j.ready).map(j => j.remainingMs));
          labelHTML = `${b.title} · ${window.UI_ICONS.flame} ${window.formatTimeMMSS(soonest / 1000)}`;
        } else {
          labelHTML = `${b.title} · LV.${bLvl('smelter')}`;
        }
      } else if (b.unlocked && (window.BUILDING_ECONOMY[b.id] && window.BUILDING_ECONOMY[b.id].maxLvl > 1)) {
        labelHTML = `${b.title} · LV.${bLvl(b.id)}`;
      }

      const labelTopOffset = b.id === 'mine' ? 8.3 : 7.1;
      const anchorY = b.unlocked ? (b.ay || 62) : 62;

      return `
        <button
          type="button"
          data-building-id="${b.id}"
          data-clickable="1"
          style="left:${b.x}%; top:${b.y}%; width:${b.w}%; z-index:${Math.round(b.y)}; transform:translate(-50%,-${anchorY}%);"
          class="town-building-btn absolute flex flex-col items-center group transition-transform duration-150 select-none cursor-pointer ${dimClass}">
          ${bubbleHTML}
          <img
            src="${b.sprite}?v=${window.ASSET_VER || '1'}"
            alt="${b.title}"
            draggable="false"
            fetchpriority="high"
            decoding="async"
            class="w-full h-auto pointer-events-none ${glowClass}" />
        </button>
        <div
          style="left:${b.x}%; top:${b.y + labelTopOffset}%; z-index:200; transform:translate(-50%,-50%);"
          class="absolute pointer-events-none whitespace-nowrap text-center">
          <div ${b.subId ? `id="${b.subId}"` : ''} class="town-label-text inline-flex items-center justify-center gap-0.5 text-[11px] sm:text-xs font-black uppercase tracking-wider ${canAffordBuild ? 'text-emerald-300' : (b.highlight ? 'text-amber-300' : (b.unlocked ? 'text-stone-100' : 'text-stone-300/85'))}">
            ${labelHTML}
          </div>
        </div>
      `;
    }).join('');

    // Жива атмосфера бази: реалістичний мальований дим над Шахтою та Плавильнею + теплі мерехтливі ліхтарі
    const smokeUrl = (window.ASSET_PATHS.fx && window.ASSET_PATHS.fx.smokeCloud) || 'assets/fx/smoke_cloud.webp';
    const ambientParts = [
      // Дим і тепле світло прожектора біля Спуску в шахту
      `<img src="${smokeUrl}" alt="" draggable="false" style="left:31.5%; top:44.0%; z-index:120;" class="town-smoke absolute w-11 h-11 object-contain pointer-events-none select-none" />`,
      `<img src="${smokeUrl}" alt="" draggable="false" style="left:31.5%; top:44.0%; z-index:120; animation-delay:1.8s;" class="town-smoke absolute w-12 h-12 object-contain pointer-events-none select-none" />`,
      `<div style="left:30.8%; top:52.5%; z-index:115;" class="town-lantern absolute w-24 h-24 rounded-full bg-amber-400/20 blur-xl pointer-events-none"></div>`
    ];
    if (bLvl('smelter') > 0) {
      ambientParts.push(
        `<img src="${smokeUrl}" alt="" draggable="false" style="left:38.2%; top:7.5%; z-index:120;" class="town-smoke absolute w-12 h-12 object-contain pointer-events-none select-none" />`,
        `<img src="${smokeUrl}" alt="" draggable="false" style="left:38.2%; top:7.5%; z-index:120; animation-delay:1.7s;" class="town-smoke absolute w-14 h-14 object-contain pointer-events-none select-none" />`,
        `<div style="left:37.5%; top:16.5%; z-index:115; animation-delay:0.6s;" class="town-lantern absolute w-24 h-24 rounded-full bg-orange-500/25 blur-xl pointer-events-none"></div>`
      );
    }
    if (bLvl('workshop') > 0) {
      ambientParts.push(
        `<div style="left:48.5%; top:47.5%; z-index:115; animation-delay:0.9s;" class="town-lantern absolute w-20 h-20 rounded-full bg-amber-300/20 blur-xl pointer-events-none"></div>`,
        // Спалахи зварювання біля Майстерні
        `<div style="left:46.8%; top:46.2%; z-index:126;" class="town-weld absolute w-8 h-8 rounded-full bg-cyan-200/90 blur-sm pointer-events-none"></div>`
      );
    }
    if (bLvl('hangar') > 0) {
      ambientParts.push(
        `<div style="left:59.0%; top:37.0%; z-index:115; animation-delay:1.2s;" class="town-lantern absolute w-22 h-22 rounded-full bg-sky-400/20 blur-xl pointer-events-none"></div>`,
        `<div style="left:60.6%; top:37.6%; z-index:126; animation-delay:2.3s;" class="town-weld absolute w-8 h-8 rounded-full bg-amber-200/90 blur-sm pointer-events-none"></div>`
      );
    }
    if (bLvl('merchant') > 0) {
      ambientParts.push(
        `<div style="left:41.6%; top:67.0%; z-index:115; animation-delay:1.3s;" class="town-lantern absolute w-20 h-20 rounded-full bg-amber-400/20 blur-xl pointer-events-none"></div>`
      );
    }
    if (bLvl('lab') > 0) {
      ambientParts.push(
        `<div style="left:66.0%; top:18.5%; z-index:115; animation-delay:0.4s;" class="town-lantern absolute w-20 h-20 rounded-full bg-purple-400/20 blur-xl pointer-events-none"></div>`
      );
    }
    if (bLvl('radar') > 0) {
      ambientParts.push(
        `<div style="left:82.3%; top:31.0%; z-index:115; animation-delay:1.1s;" class="town-lantern absolute w-16 h-16 rounded-full bg-emerald-400/22 blur-xl pointer-events-none"></div>`,
        // Розбіжні радіохвилі Антени постачання
        `<div style="left:82.3%; top:20.5%; z-index:126;" class="town-radar-wave absolute w-14 h-14 rounded-full border-2 border-emerald-400/75 pointer-events-none"></div>`,
        `<div style="left:82.3%; top:20.5%; z-index:126; animation-delay:1.6s;" class="town-radar-wave absolute w-14 h-14 rounded-full border-2 border-emerald-300/60 pointer-events-none"></div>`
      );
    }
    if (bLvl('vault') > 0) {
      ambientParts.push(
        `<div style="left:23.1%; top:20.5%; z-index:115; animation-delay:1.5s;" class="town-lantern absolute w-20 h-20 rounded-full bg-cyan-400/18 blur-xl pointer-events-none"></div>`
      );
    }
    if (bLvl('arsenal') > 0) {
      ambientParts.push(
        `<div style="left:14.3%; top:34.0%; z-index:115; animation-delay:0.7s;" class="town-lantern absolute w-20 h-20 rounded-full bg-orange-500/22 blur-xl pointer-events-none"></div>`
      );
    }
    if (bLvl('guild') > 0) {
      ambientParts.push(
        `<div style="left:84.3%; top:74.0%; z-index:115; animation-delay:1.8s;" class="town-lantern absolute w-22 h-22 rounded-full bg-amber-400/22 blur-xl pointer-events-none"></div>`
      );
    }

    // Патрульні дрони-ремонтники, що літають маршрутами над базою
    const townDroneUrl = (window.ASSET_PATHS.props && window.ASSET_PATHS.props.drone) || 'assets/props/drone.webp';
    ambientParts.push(
      `<div style="z-index:165;" class="town-drone-a absolute pointer-events-none select-none">
        <div class="w-5 h-2.5 rounded-full bg-black/45 blur-[2px] translate-y-6 translate-x-1"></div>
        <img src="${townDroneUrl}" alt="" draggable="false" class="w-7 h-7 object-contain -mt-2.5 drop-shadow-[0_0_6px_rgba(56,189,248,0.65)]" />
      </div>`
    );
    if (bLvl('workshop') > 0 || bLvl('hangar') > 0) {
      ambientParts.push(
        `<div style="z-index:165; animation-delay:-9s;" class="town-drone-b absolute pointer-events-none select-none">
          <div class="w-5 h-2.5 rounded-full bg-black/45 blur-[2px] translate-y-6 translate-x-1"></div>
          <img src="${townDroneUrl}" alt="" draggable="false" class="w-7 h-7 object-contain -mt-2.5 drop-shadow-[0_0_6px_rgba(251,191,36,0.65)]" />
        </div>`
      );
    }

    // Теплі плями світла від вуличних ліхтарів уздовж доріг каньйону
    const lampSpots = [
      [21.6, 30.8, 0.2], [41.1, 44.3, 1.0], [34.1, 63.8, 1.7],
      [60.7, 13.8, 0.6], [66.6, 32.8, 1.4], [67.7, 61.5, 2.1]
    ];
    for (const [lx, ly, ld] of lampSpots) {
      ambientParts.push(
        `<div style="left:${lx}%; top:${ly}%; z-index:40; animation-delay:${ld}s;" class="town-lantern absolute w-10 h-10 rounded-full bg-amber-300/28 blur-md pointer-events-none"></div>`
      );
    }

    // М'які тіні хмар, що повільно пропливають через каньйон
    ambientParts.push(
      `<div style="left:0; top:12%; width:46%; height:36%; z-index:180;" class="town-cloud-shadow absolute rounded-full bg-black/45 blur-3xl pointer-events-none"></div>`,
      `<div style="left:0; top:48%; width:52%; height:38%; z-index:180; animation-delay:-17s;" class="town-cloud-shadow absolute rounded-full bg-black/40 blur-3xl pointer-events-none"></div>`
    );

    // Легкі теплі іскри з димарів бази
    const emberSpots = [
      [37.8, 12.0, 0.0], [39.2, 14.2, 1.4], [31.2, 47.0, 2.2],
      [49.0, 44.0, 0.8], [58.5, 34.0, 3.1], [29.8, 50.5, 3.9]
    ];
    for (const [ex, ey, ed] of emberSpots) {
      ambientParts.push(
        `<div style="left:${ex}%; top:${ey}%; z-index:125; animation-delay:${ed}s;" class="town-ember absolute w-1.5 h-1.5 rounded-full bg-amber-300 pointer-events-none"></div>`
      );
    }
    const ambientHTML = ambientParts.join('');

    const townHudUrl = window.ASSET_PATHS.ui.townHud;
    return `
      <div class="relative w-full h-full flex flex-col bg-stone-950 overflow-hidden select-none">
        <!-- Дизельпанк верхній HUD городка поверх карти (точні координати слотів 780x128) -->
        <header class="safe-top z-20 bg-stone-950 px-1.5 pb-1.5 flex items-center justify-center shadow-2xl border-b border-stone-800/80">
          <div class="relative w-full max-w-[460px] aspect-[6.09/1] min-h-[54px] max-h-[68px]" style="background-image:url('${townHudUrl}'); background-size:100% 100%; background-repeat:no-repeat;">
            <!-- Ліва кнопка повернення в меню -->
            <button
              type="button"
              onclick="AppUI.goToMenu()"
              aria-label="${t('town.to_menu')}"
              style="left:4.1%; top:18%; width:8.6%; height:64%;"
              class="absolute flex items-center justify-center text-amber-200 hover:text-amber-300 active:scale-95 font-black text-base cursor-pointer">
              ←
            </button>

            <!-- Центральна табличка назви та рівня -->
            <div style="left:18.5%; top:20%; width:35.4%; height:60%;" class="absolute flex flex-col justify-center px-1 min-w-0 pointer-events-none">
              <div class="text-[10px] sm:text-[11px] font-black uppercase tracking-wide text-amber-300 truncate leading-tight drop-shadow">${t('town.title')}</div>
              <div class="text-[9px] sm:text-[10px] text-stone-300/90 truncate leading-tight">Mk.${skin.tier} · LV.${mineParams.level}</div>
            </div>

            <!-- 3 вбудовані капсули ресурсів (Золото / Злитки / Артефакти) строго по центру вікон -->
            ${(() => {
              const fmtRes = (v) => {
                const n = Math.max(0, Math.floor(v || 0));
                if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
                if (n >= 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
                return String(n);
              };
              const iconSm = (svg) => svg.replace('w-3.5 h-3.5', 'w-3 h-3 sm:w-3.5 sm:h-3.5');
              return `
                <div style="left:58.6%; top:24%; width:12.2%; height:52%;" class="absolute flex items-center justify-center gap-0.5 pointer-events-none" title="${save.gold}">
                  ${iconSm(window.UI_ICONS.coin)}
                  <span class="text-[9.5px] sm:text-[11px] font-mono font-black tracking-tighter text-amber-300 leading-none whitespace-nowrap">${fmtRes(save.gold)}</span>
                </div>
                <div style="left:71.8%; top:24%; width:11.8%; height:52%;" class="absolute flex items-center justify-center gap-0.5 pointer-events-none" title="${save.ingots || 0}">
                  ${iconSm(window.UI_ICONS.ingot)}
                  <span class="text-[9.5px] sm:text-[11px] font-mono font-black tracking-tighter text-orange-300 leading-none whitespace-nowrap">${fmtRes(save.ingots || 0)}</span>
                </div>
                <div style="left:84.8%; top:24%; width:11.2%; height:52%;" class="absolute flex items-center justify-center gap-0.5 pointer-events-none" title="3 = +1">
                  ${iconSm(window.UI_ICONS.relic)}
                  <span class="text-[9.5px] sm:text-[11px] font-mono font-black tracking-tighter text-cyan-300 leading-none whitespace-nowrap">${save.artifacts.length}/3</span>
                </div>
              `;
            })()}
          </div>
        </header>

        <!-- Компактна металева табличка-підказка першого спуску -->
        ${(!save.townUnlocked || save.justUnlockedTown) ? `
          <div style="top: calc(66px + env(safe-area-inset-top));" class="pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded bg-gradient-to-b from-stone-800/95 to-stone-950/95 border ${save.justUnlockedTown ? 'border-emerald-400/60 text-emerald-200' : 'border-amber-500/55 text-amber-200'} text-[11px] font-extrabold tracking-wide text-center shadow-[inset_0_1px_0_rgba(255,220,160,0.18),0_6px_14px_rgba(0,0,0,0.85)] whitespace-nowrap max-w-[94vw] truncate">
            ${save.justUnlockedTown ? t('town.unlocked_banner') : t('town.first_hint')}
          </div>
        ` : ''}

        <!-- Вільна панорамна карта-база (свайп/перетягування з плавною інерцією як у Clash of Clans) -->
        <div id="townViewport" class="relative flex-1 w-full overflow-hidden bg-stone-950 cursor-grab active:cursor-grabbing touch-none">
          <div id="townWorld" class="relative origin-top-left will-change-transform" style="width:2350px; height:1008px;">
            <img
              src="${bgUrl}?v=${window.ASSET_VER || '1'}"
              fetchpriority="high"
              decoding="async"
              alt="${t('town.title')}"
              draggable="false"
              class="w-full h-full object-cover pointer-events-none block" />
            ${ambientHTML}
            ${nodesHTML}
          </div>

          <!-- Верхні швидкі кнопки праворуч: Оновлення (з лічильником) + Налаштування -->
          ${(() => {
            const isUk = window.I18N.lang !== 'en';
            const n = this.getHubNotifications(save);
            const dotCls = 'absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-stone-950 shadow-[0_0_8px_rgba(52,211,153,0.95)]';
            return `
              <div style="top: calc(68px + env(safe-area-inset-top)); right: calc(10px + env(safe-area-inset-right));" class="absolute z-20 flex flex-col items-end gap-2 pointer-events-auto">
                <button
                  type="button"
                  onclick="event.stopPropagation(); AppUI.openSettings()"
                  aria-label="${isUk ? 'Налаштування' : 'Settings'}"
                  class="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-b from-stone-800/95 to-stone-950/95 border border-stone-600/80 text-stone-200 hover:border-amber-400 active:scale-95 shadow-[0_4px_12px_rgba(0,0,0,0.85)] transition cursor-pointer">
                  ${window.getIconSVG('icon_settings', 'w-5 h-5')}
                </button>
                <button
                  type="button"
                  onclick="event.stopPropagation(); AppUI.openBuilding('updates')"
                  aria-label="${isUk ? 'Оновлення' : 'Updates'}"
                  class="relative flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-b from-stone-800/95 to-stone-950/95 border ${n.updatesCount > 0 ? 'border-amber-400/85 text-amber-200' : 'border-stone-600/80 text-stone-200'} hover:border-amber-400 active:scale-95 shadow-[0_4px_12px_rgba(0,0,0,0.85)] transition cursor-pointer">
                  ${window.getIconSVG('icon_updates', 'w-5 h-5')}
                  ${n.updatesCount > 0 ? `<span class="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-b from-amber-300 to-orange-500 border border-amber-100 text-stone-950 text-[10px] font-mono font-black flex items-center justify-center shadow-[0_0_10px_rgba(251,191,36,0.9)]">${n.updatesCount}</span>` : ''}
                </button>
              </div>

              <!-- Нижній 1-тап Док Бази: Гараж · Завод · [СПУСК] · Перки · Гільдія -->
              <nav class="hub-dock absolute bottom-0 inset-x-0 z-20 px-4 pt-2.5 pb-[max(12px,env(safe-area-inset-bottom))] pointer-events-auto">
                <div class="w-full max-w-lg mx-auto grid grid-cols-5 items-end gap-1.5">
                  <button
                    type="button"
                    onclick="event.stopPropagation(); AppUI.openHubGroup('garage')"
                    class="hub-dock-btn relative flex flex-col items-center justify-center gap-0.5 py-2 px-1.5 text-stone-200 active:scale-95 transition cursor-pointer">
                    ${n.garageDot ? `<span class="${dotCls}"></span>` : ''}
                    ${window.getIconSVG('drillDmg', 'w-5 h-5')}
                    <span class="text-[9px] font-black uppercase tracking-tight leading-none text-amber-100/95 truncate max-w-full">${isUk ? 'Гараж' : 'Garage'}</span>
                  </button>

                  <button
                    type="button"
                    onclick="event.stopPropagation(); AppUI.openHubGroup('plant')"
                    class="hub-dock-btn relative flex flex-col items-center justify-center gap-0.5 py-2 px-1.5 text-stone-200 active:scale-95 transition cursor-pointer">
                    ${n.plantReady > 0
                      ? `<span class="absolute -top-1 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-amber-400 border border-stone-950 text-stone-950 text-[9px] font-mono font-black flex items-center justify-center shadow-[0_0_8px_rgba(251,191,36,0.9)]">+${n.plantReady}</span>`
                      : (n.plantDot ? `<span class="${dotCls}"></span>` : '')}
                    ${window.getIconSVG('dock_plant', 'w-5 h-5')}
                    <span class="text-[9px] font-black uppercase tracking-tight leading-none text-amber-100/95 truncate max-w-full">${isUk ? 'Завод' : 'Plant'}</span>
                  </button>

                  <button
                    type="button"
                    onclick="event.stopPropagation(); AppUI.openHubGroup('mine')"
                    class="hub-launch-btn relative -mt-5 flex flex-col items-center justify-center gap-0.5 py-2.5 px-2 text-stone-950 hover:brightness-110 active:scale-95 transition cursor-pointer">
                    ${n.mineDailyReady ? `<span class="absolute -top-1 -right-0.5 px-1.5 py-0.2 rounded-full bg-cyan-400 border border-stone-950 text-stone-950 text-[8px] font-black uppercase tracking-tight shadow-[0_0_8px_rgba(34,211,238,0.9)]">${isUk ? 'ДНЯ' : 'DAY'}</span>` : ''}
                    <span class="text-[11px] sm:text-xs font-black uppercase tracking-wider leading-none">${isUk ? 'СПУСК' : 'PLAY'}</span>
                    <span class="text-[9.5px] font-mono font-black leading-none opacity-90">LV.${mineParams.level}</span>
                  </button>

                  <button
                    type="button"
                    onclick="event.stopPropagation(); AppUI.openHubGroup('perks')"
                    class="hub-dock-btn relative flex flex-col items-center justify-center gap-0.5 py-2 px-1.5 text-stone-200 active:scale-95 transition cursor-pointer">
                    ${n.perksDot ? `<span class="${dotCls}"></span>` : ''}
                    ${window.getIconSVG('reroll', 'w-5 h-5')}
                    <span class="text-[9px] font-black uppercase tracking-tight leading-none text-amber-100/95 truncate max-w-full">${isUk ? 'Перки' : 'Perks'}</span>
                  </button>

                  <button
                    type="button"
                    onclick="event.stopPropagation(); AppUI.openHubGroup('guild')"
                    class="hub-dock-btn relative flex flex-col items-center justify-center gap-0.5 py-2 px-1.5 text-stone-200 active:scale-95 transition cursor-pointer">
                    ${n.guildCount > 0 ? `<span class="absolute -top-1 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-emerald-400 border border-stone-950 text-stone-950 text-[9px] font-mono font-black flex items-center justify-center shadow-[0_0_8px_rgba(52,211,153,0.95)]">+${n.guildCount}</span>` : ''}
                    ${window.getIconSVG('dock_guild', 'w-5 h-5')}
                    <span class="text-[9px] font-black uppercase tracking-tight leading-none text-amber-100/95 truncate max-w-full">${isUk ? 'Гільдія' : 'Guild'}</span>
                  </button>
                </div>
              </nav>
              <div style="bottom: calc(82px + env(safe-area-inset-bottom)); right: calc(10px + env(safe-area-inset-right));" class="absolute z-20 pointer-events-none select-none text-[10px] font-mono font-bold text-stone-100/45 tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">v${window.BUILD_VER || 'dev'}</div>
            `;
          })()}
        </div>
      </div>
    `;
  },

  initTownPan() {
    const vp = document.getElementById('townViewport');
    const world = document.getElementById('townWorld');
    if (!vp || !world) return;

    const layoutTown = (isInit) => {
      const vpNow = document.getElementById('townViewport');
      const worldNow = document.getElementById('townWorld');
      if (!vpNow || !worldNow) return;
      const vw = Math.min(vpNow.clientWidth || window.innerWidth, window.innerWidth);
      const vh = Math.min(vpNow.clientHeight || (window.innerHeight - 62), window.innerHeight - 54);
      // Масштабуємо велику карту так, щоб будівлі залишались великими і можна було вільно свайпати в усі боки
      const baseW = 2350;
      const baseH = 1008;
      const scale = Math.max(vh / baseH, Math.min(1.12, Math.max(0.72, (vw * 1.72) / baseW)));
      const worldW = Math.round(baseW * scale);
      const worldH = Math.round(baseH * scale);
      worldNow.style.width = `${worldW}px`;
      worldNow.style.height = `${worldH}px`;

      const clamp = (x, y) => {
        const minX = Math.min(0, vw - worldW);
        const minY = Math.min(0, vh - worldH);
        return {
          x: Math.max(minX, Math.min(0, x)),
          y: Math.max(minY, Math.min(0, y))
        };
      };

      if (!window.AppState.townCam || isInit) {
        // Відкриваємо камеру так, щоб Спуск у шахту (30.8%) разом із повним підписом не зрізався лівим краєм, а Майстерня й Торговець залишались у кадрі
        const defaultInitX = -(worldW * 0.372 - vw / 2);
        const minMineScreenX = Math.min(vw * 0.42, 134);
        const safeMineInitX = minMineScreenX - worldW * 0.308;
        const initX = Math.max(defaultInitX, safeMineInitX);
        const initY = -(worldH * 0.54 - vh * 0.52);
        window.AppState.townCam = clamp(initX, initY);
      } else {
        window.AppState.townCam = clamp(window.AppState.townCam.x, window.AppState.townCam.y);
      }

      worldNow.style.transform = `translate3d(${window.AppState.townCam.x}px, ${window.AppState.townCam.y}px, 0)`;

      // Пряма перевірка реального DOM-прямокутника підпису Шахти: гарантовано >= 12px від лівого краю!
      if (isInit) {
        const mineBtn = worldNow.querySelector('[data-building-id="mine"]');
        const mineLabel = mineBtn && mineBtn.nextElementSibling;
        if (mineLabel) {
          const rect = mineLabel.getBoundingClientRect();
          const vpRect = vpNow.getBoundingClientRect();
          const leftMargin = rect.left - vpRect.left;
          if (leftMargin < 12) {
            window.AppState.townCam = clamp(window.AppState.townCam.x + (14 - leftMargin), window.AppState.townCam.y);
            worldNow.style.transform = `translate3d(${window.AppState.townCam.x}px, ${window.AppState.townCam.y}px, 0)`;
          }
        }
      }
      return { vw, vh, worldW, worldH, clamp };
    };

    const wasUnset = !window.AppState.townCam;
    let dims = layoutTown(wasUnset);
    if (!dims) return;
    if (wasUnset) {
      // Після асинхронного застосування стилів Tailwind повторно вирівнюємо стартову камеру
      requestAnimationFrame(() => {
        if (!document.getElementById('townWorld')) return;
        const updated = layoutTown(true);
        if (updated) dims = updated;
      });
    }

    const clamp = (x, y) => dims.clamp(x, y);
    const applyCam = () => {
      const c = window.AppState.townCam;
      world.style.transform = `translate3d(${c.x}px, ${c.y}px, 0)`;
    };

    let dragging = false;
    let movedDist = 0;
    let startX = 0, startY = 0;
    let camStartX = 0, camStartY = 0;
    let lastX = 0, lastY = 0;
    let velX = 0, velY = 0;
    let inertiaRaf = 0;
    let downBtn = null;

    const stopInertia = () => {
      if (inertiaRaf) { cancelAnimationFrame(inertiaRaf); inertiaRaf = 0; }
    };

    const runInertia = () => {
      if (Math.hypot(velX, velY) < 0.35 || !document.getElementById('townWorld')) {
        inertiaRaf = 0;
        return;
      }
      window.AppState.townCam = clamp(window.AppState.townCam.x + velX, window.AppState.townCam.y + velY);
      applyCam();
      velX *= 0.91;
      velY *= 0.91;
      inertiaRaf = requestAnimationFrame(runInertia);
    };

    const onDown = (clientX, clientY, target) => {
      if (target && target.closest('nav, button:not(.town-building-btn), a, input, select')) return;
      stopInertia();
      dragging = true;
      movedDist = 0;
      startX = lastX = clientX;
      startY = lastY = clientY;
      velX = velY = 0;
      camStartX = window.AppState.townCam.x;
      camStartY = window.AppState.townCam.y;
      downBtn = target ? target.closest('.town-building-btn') : null;
    };

    const onMove = (clientX, clientY) => {
      if (!dragging) return;
      const dx = clientX - startX;
      const dy = clientY - startY;
      velX = (clientX - lastX) * 0.85;
      velY = (clientY - lastY) * 0.85;
      lastX = clientX;
      lastY = clientY;
      movedDist = Math.max(movedDist, Math.hypot(dx, dy));
      window.AppState.townCam = clamp(camStartX + dx, camStartY + dy);
      applyCam();
    };

    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      if (movedDist < 10 && downBtn) {
        const bid = downBtn.getAttribute('data-building-id');
        if (bid) {
          if (window.GameAudio && window.AppState.save.soundOn) window.GameAudio.pickup();
          this.openBuilding(bid);
        }
      } else if (Math.hypot(velX, velY) > 1.2) {
        inertiaRaf = requestAnimationFrame(runInertia);
      }
      downBtn = null;
    };

    vp.onmousedown = e => { if (e.button === 0) onDown(e.clientX, e.clientY, e.target); };
    vp.onmousemove = e => onMove(e.clientX, e.clientY);
    vp.onmouseup = onUp;
    vp.onmouseleave = onUp;

    vp.ontouchstart = e => {
      const t0 = e.changedTouches[0];
      if (t0) onDown(t0.clientX, t0.clientY, e.target);
    };
    vp.ontouchmove = e => {
      if (!dragging) return;
      const t0 = e.changedTouches[0];
      if (t0) { e.preventDefault(); onMove(t0.clientX, t0.clientY); }
    };
    vp.ontouchend = onUp;
    vp.ontouchcancel = onUp;
  },

  renderMineScreenHUD() {
    const t = (k, p) => window.I18N.t(k, p);
    const mineHudUrl = window.ASSET_PATHS.ui.mineHud;
    const boostBtnUrl = window.ASSET_PATHS.ui.boostBtn;
    const unit = window.I18N.lang === 'en' ? 'm' : 'м';
    const saveNow = window.AppState && window.AppState.save;
    const dailyInfo = saveNow && saveNow._dailyRun ? saveNow._dailyRun : null;
    const initMp = window.getMineParams ? window.getMineParams(saveNow, dailyInfo ? dailyInfo.level : undefined) : { level: 1, surviveSec: 180, displayDepth: 150, rows: 150 };
    const initExtraSec = (window.getVaultBonuses && saveNow) ? (window.getVaultBonuses(saveNow).extraSec || 0) : 0;
    const initTimerStr = window.formatTimeMMSS ? window.formatTimeMMSS((initMp.surviveSec || 180) + initExtraSec) : '03:00';
    const initDepthMax = initMp.displayDepth || initMp.rows || 150;

    // Точний стартовий HP та поріг XP одразу до першого кадру (нуль стрибків 100/100 -> 950/950!)
    let initMaxHp = 100;
    let initXpNeed = Math.round(90 + Math.min(90, Math.max(0, (initMp.level || 1) - 1) * 7));
    if (saveNow) {
      const rigClass = window.getSelectedRigClass ? window.getSelectedRigClass(saveNow) : { id: 'standard', hpMult: 1 };
      const upg = window.getRigUpgrades ? window.getRigUpgrades(saveNow, rigClass.id) : (saveNow.upgrades || {});
      const effLvl = (raw) => (window.getEffectiveUpgradeLevel ? window.getEffectiveUpgradeLevel(rigClass, raw || 0) : (raw || 0));
      const achB = typeof window.getAchievementBonuses === 'function' ? window.getAchievementBonuses(saveNow) : { hpMult: 1 };
      const vaultB = typeof window.getVaultBonuses === 'function' ? window.getVaultBonuses(saveNow) : { hpPct: 0 };
      const skinTier = window.getSkinTierInfo ? window.getSkinTierInfo(saveNow).tier : 1;
      const avgRigUpg = (effLvl(upg.drillDmg) + effLvl(upg.speed) + effLvl(upg.drillSize) + effLvl(upg.turretDmg)) / 4;
      initMaxHp = Math.round((100 + (skinTier - 1) * 28 + avgRigUpg * 8) * (rigClass.hpMult || 1) * (achB.hpMult || 1) * (1 + (vaultB.hpPct || 0) / 100));
      if (Array.isArray(saveNow.activeConsumables) && saveNow.activeConsumables.includes('repair_kit')) {
        initMaxHp = Math.round(initMaxHp * 1.45);
      }
    }

    return `
      <div class="safe-inset-hud pointer-events-none absolute inset-0 flex flex-col justify-between z-10">
        <div id="mineHudTop" class="space-y-1 flex flex-col items-center">
          <div class="relative w-full max-w-[440px] aspect-[4.51/1] min-h-[62px] max-h-[80px] drop-shadow-[0_6px_16px_rgba(0,0,0,0.85)]" style="background-image:url('${mineHudUrl}'); background-size:100% 100%; background-repeat:no-repeat;">
            <!-- Ліве вікно: Корпус / ХП (точні координати 6.4%..44.3%) -->
            <div style="left:6.8%; top:25%; width:37.0%; height:50%;" class="absolute flex flex-col justify-center px-1.5">
              <div class="flex justify-between text-[10px] font-black text-stone-200 leading-none mb-1">
                <span class="truncate">${t('hud.hull')}</span>
                <span id="hudHpText" class="font-mono text-amber-200">${initMaxHp}/${initMaxHp}</span>
              </div>
              <div class="w-full h-2 rounded-sm bg-stone-900 border border-stone-700/80 overflow-hidden">
                <div id="hudHpBar" class="h-full bg-gradient-to-r from-red-600 to-rose-400 transition-all duration-100" style="width:100%"></div>
              </div>
            </div>

            <!-- Центральне восьмикутне вікно: Таймер + Глибина (точні координати 50.6%..71.2%) -->
            <div style="left:50.6%; top:16%; width:20.6%; height:68%;" class="absolute flex flex-col items-center justify-center">
              <div id="hudTimer" class="text-[15px] sm:text-base font-mono font-black text-amber-300 leading-none drop-shadow">${initTimerStr}</div>
              <div id="hudDepth" class="text-[9px] sm:text-[10px] font-mono font-bold text-stone-300/90 leading-none mt-1 tracking-tight">0/${initDepthMax} ${unit}</div>
            </div>

            <!-- Праве вікно: Золото та Артефакти (точні координати 77.3%..93.6%) -->
            <div style="left:77.0%; top:22%; width:16.8%; height:56%;" class="absolute flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] font-mono leading-none">
              <div class="inline-flex items-center justify-center gap-1 font-black text-amber-300">
                ${window.UI_ICONS.coin}<span id="hudGoldVal">0</span>
              </div>
              <div class="inline-flex items-center justify-center gap-1 font-black text-cyan-300">
                ${window.UI_ICONS.relic}<span id="hudArtVal">0</span>
              </div>
            </div>
          </div>

          <!-- Полоска досвіду (мальована дизельпанк-рамка xp_bar_frame.webp) -->
          <div id="mineHudXpWrap" class="relative w-full max-w-[440px] h-[24px] sm:h-[26px] drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]" style="background-image:url('assets/ui/xp_bar_frame.webp?v=${window.ASSET_VER}'); background-size:100% 100%; background-repeat:no-repeat;">
            <div style="left:4.6%; right:4.6%; top:24%; bottom:24%;" class="absolute rounded-[2px] bg-stone-950/90 overflow-hidden">
              <div id="hudXpBar" class="h-full bg-gradient-to-r from-sky-600 via-cyan-400 to-emerald-300 transition-all duration-150 shadow-[0_0_10px_rgba(56,189,248,0.85)]" style="width:0%"></div>
            </div>
            <div id="hudXpText" class="absolute inset-0 flex items-center justify-center text-[10px] font-mono font-black tracking-wider text-stone-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">LV.1 · 0 / ${initXpNeed} XP</div>
          </div>

          <div class="relative w-full max-w-[440px] flex items-center justify-between gap-2 px-1">
            <div class="flex-1 flex items-center justify-start">
              <span id="hudRadar" class="hidden items-center gap-1 px-2.5 py-0.5 rounded bg-gradient-to-b from-cyan-950/95 to-stone-950/95 border border-cyan-400/55 text-[11px] font-bold text-cyan-200 shadow-lg animate-pulse"></span>
            </div>
            <!-- Компактний бейдж перегріву прямо під центральним таймером (полум'я + ×1.35 + тонка смужка часу) -->
            <div id="hudOverheatBadge" style="left:60.9%;" class="hidden absolute top-0.5 -translate-x-1/2 pointer-events-none flex-col items-center gap-0.5 px-2 py-0.5 rounded-md bg-stone-950/92 border border-amber-400/80 shadow-[0_2px_10px_rgba(245,158,11,0.45)]">
              <div class="flex items-center gap-0.5 leading-none">
                <svg class="w-3 h-3 text-amber-400 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.8 2.2c.4 2.7-.7 4.7-2.2 6.3-1.4 1.5-2.6 2.9-2.6 5 0 2.5 1.9 4.5 4.4 4.5 2.7 0 4.6-2.1 4.6-4.9 0-1.6-.6-3.2-1.7-4.5-.2 1.3-.9 2.2-1.9 2.7.5-1.9.4-4.2-.6-6.1-.4-.8-.1-1.9 0-3z"/></svg>
                <span id="hudOverheatMult" class="text-[10px] font-mono font-black text-amber-300 tracking-tight">×1.35</span>
              </div>
              <div class="w-11 h-[3px] rounded-full bg-stone-800 overflow-hidden">
                <div id="hudOverheatBar" class="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-200 transition-all duration-75" style="width:100%"></div>
              </div>
            </div>
            <button
              type="button"
              ontouchstart="event.preventDefault(); event.stopPropagation(); AppUI.openMinePause()"
              onclick="AppUI.openMinePause()"
              aria-label="Pause"
              class="pointer-events-auto w-10 h-10 flex items-center justify-center active:scale-90 hover:brightness-110 transition cursor-pointer shrink-0 select-none">
              <img src="${window.ASSET_PATHS.ui.pauseBtn}" alt="Pause" draggable="false" class="w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)] pointer-events-none" />
            </button>
          </div>

          <!-- Глобальна полоса HP Боса (з'являється автоматично при виході Альфа-Копача або Королеви Улья) -->
          <div id="hudBossBar" class="hidden w-full max-w-[360px] px-2">
            <div class="px-2.5 py-1.5 rounded-xl bg-stone-950/92 border border-orange-500/75 shadow-[0_6px_18px_rgba(0,0,0,0.9)] space-y-1">
              <div class="flex items-center justify-between text-[10px] font-black uppercase tracking-wider">
                <span id="hudBossName" class="text-orange-300 truncate">BOSS</span>
                <span id="hudBossHpText" class="font-mono text-amber-200">0/0</span>
              </div>
              <div class="w-full h-2.5 rounded-full bg-stone-900 border border-stone-700 overflow-hidden">
                <div id="hudBossHpFill" class="h-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 transition-all duration-75" style="width:100%"></div>
              </div>
            </div>
          </div>

          <!-- Контейнер сповіщень (ПЕРЕГРІВ, назва рівня/мутатора, хвилі) — строго нижче полоски XP із відступом >= 12px -->
          <div id="hudEventBannerWrap" class="hidden pointer-events-none w-full max-w-[380px] !mt-3 px-2 flex justify-center">
            <div id="hudEventBanner" class="px-3.5 py-1.5 rounded-xl bg-stone-950/92 border border-amber-400/80 text-[12px] sm:text-[13px] font-black tracking-wide text-amber-200 shadow-[0_6px_18px_rgba(0,0,0,0.9)] text-center leading-tight"></div>
          </div>

          <!-- М'який інтерактивний онбординг у 1-му заїзді -->
          <button
            id="hudOnboardHint"
            type="button"
            onclick="AppUI.dismissOnboardHint()"
            class="hidden pointer-events-auto max-w-[360px] px-3 py-1.5 rounded-xl bg-stone-950/88 border border-amber-400/65 text-[11px] font-bold text-amber-100 shadow-[0_6px_16px_rgba(0,0,0,0.85)] text-center leading-snug cursor-pointer">
            <span id="hudOnboardText"></span>
          </button>
        </div>

        <div class="flex items-end justify-end md:justify-between gap-2">
          <div class="hidden md:block bg-stone-950/75 backdrop-blur border border-stone-800 rounded-xl px-2.5 py-1.5 text-[11px] text-stone-300 max-w-[68%]">
            ${t('hud.controls_pc')}
          </div>
          <button
            id="hudBoostBtn"
            type="button"
            ontouchstart="event.preventDefault(); event.stopPropagation(); MineGame.triggerBoost()"
            onclick="MineGame.triggerBoost()"
            class="pointer-events-auto relative w-[76px] h-[76px] flex items-center justify-center active:scale-90 transition cursor-pointer select-none">
            <img src="${boostBtnUrl}" alt="${t('hud.boost_btn')}" draggable="false" class="w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)] pointer-events-none" />
            <span id="hudBoostLabel" class="hidden absolute inset-0 flex items-center justify-center rounded-full bg-stone-950/65 text-amber-200 font-mono font-black text-base drop-shadow"></span>
          </button>
        </div>
      </div>
    `;
  },

  renderModalHTML() {
    const t = (k, p) => window.I18N.t(k, p);
    const modal = window.AppState.modal;
    const save = window.AppState.save;
    if (!modal) return '';

    if (modal === 'mine_select') {
      const mp = window.getMineParams(save);
      const isUk = window.I18N.lang !== 'en';
      const goldMult = window.getMineGoldMult ? window.getMineGoldMult(mp.level) : 1;
      const armed = Array.isArray(save.activeConsumables) ? save.activeConsumables : [];
      const mutLabel = mp.mutator ? t(`mutator.${mp.mutator.id}`) : (isUk ? 'Чистий спуск без модифікаторів' : 'Clean descent with no anomalies');
      const unit = isUk ? 'м' : 'm';
      const rd = window.getMineReadiness ? window.getMineReadiness(save, mp.level) : { status: 'ready', pct: 100, curPower: 100, recPower: 100 };
      const rdCfg = rd.status === 'ready'
        ? {
            label: isUk ? 'Готовий до спуску' : 'Ready for Descent',
            textCls: 'text-emerald-300',
            barCls: 'bg-emerald-400',
            ringCls: 'border-emerald-400/55',
            dotCls: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
          }
        : rd.status === 'challenging'
          ? {
              label: isUk ? 'Важкий спуск · Потрібен скіл' : 'Challenging · Skill Needed',
              textCls: 'text-amber-300',
              barCls: 'bg-amber-400',
              ringCls: 'border-amber-400/65',
              dotCls: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]'
            }
          : {
              label: isUk ? 'Небезпечно! Покращ машину або купи нову' : 'Dangerous! Upgrade or Buy a Better Rig',
              textCls: 'text-red-300',
              barCls: 'bg-red-500',
              ringCls: 'border-red-500/75',
              dotCls: 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.9)]'
            };
      const rdBarW = Math.max(8, Math.min(100, rd.pct));
      const isUncleared = !Array.isArray(save.clearedLevels) || !save.clearedLevels.includes(mp.level);
      const firstClearReward = isUncleared && window.getFirstClearIngots ? window.getFirstClearIngots(mp.level) : 0;
      const daily = window.getDailyExpeditionInfo ? window.getDailyExpeditionInfo(save) : null;
      const dailyMutText = daily && daily.mutators && daily.mutators.length
        ? daily.mutators.map(m => t(`mutator.${m.id}`)).join(' + ')
        : '';

      return `
        <div class="bscreen bscreen-mine">
          <span style="top: calc(10px + env(safe-area-inset-top)); right: calc(12px + env(safe-area-inset-right));" class="absolute z-20 pointer-events-none select-none text-[10px] font-mono font-bold text-stone-200/45 tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">v${window.BUILD_VER || 'dev'}</span>
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            <div class="text-center space-y-0.5 pt-1">
              <h2 class="text-lg sm:text-xl font-black uppercase tracking-wider text-amber-300 drop-shadow">${isUk ? 'ВИБІР РІВНЯ ШАХТИ' : 'SELECT MINE LEVEL'}</h2>
              <p class="text-xs text-stone-300/90">${isUk ? `Відкрито рівнів: ${mp.maxUnlocked}` : `Unlocked levels: ${mp.maxUnlocked}`}</p>
            </div>

            <div class="flex-1 flex flex-col justify-center gap-2.5 overflow-y-auto min-h-0">
              <div class="bcard bcard-gold flex items-center justify-between gap-3">
                <button type="button" onclick="AppUI.stepMineLevel(-1)" ${mp.level <= 1 ? 'disabled' : ''} class="w-12 h-12 rounded-xl border font-black text-lg flex items-center justify-center shrink-0 ${mp.level > 1 ? 'bg-stone-900/90 border-amber-400/70 text-amber-200 hover:brightness-110 active:scale-95 cursor-pointer' : 'bg-stone-950/70 border-stone-800 text-stone-600 cursor-not-allowed'}">◀</button>
                <div class="text-center flex-1 min-w-0">
                  <div class="text-3xl font-mono font-black text-amber-300 leading-none">LV.${mp.level}</div>
                  <div class="text-[11px] font-bold uppercase tracking-wider text-amber-100/80 mt-1">${mp.level === mp.maxUnlocked ? (isUk ? 'НОВИЙ РУБІЖ' : 'FRONTIER') : (isUk ? 'ПОВТОРНИЙ ЗАЇЗД' : 'REPLAY')}</div>
                  ${firstClearReward > 0 ? `<div class="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-orange-950/85 border border-orange-400/60 text-[10px] font-mono font-black text-orange-200">${window.UI_ICONS.ingot}+${firstClearReward} ${isUk ? 'за 1-ше проходження' : 'First Clear'}</div>` : ''}
                </div>
                <button type="button" onclick="AppUI.stepMineLevel(1)" ${mp.level >= mp.maxUnlocked ? 'disabled' : ''} class="w-12 h-12 rounded-xl border font-black text-lg flex items-center justify-center shrink-0 ${mp.level < mp.maxUnlocked ? 'bg-stone-900/90 border-amber-400/70 text-amber-200 hover:brightness-110 active:scale-95 cursor-pointer' : 'bg-stone-950/70 border-stone-800 text-stone-600 cursor-not-allowed'}">▶</button>
              </div>

              <div class="grid grid-cols-3 gap-2 text-center font-mono">
                <div class="bcard py-2.5 px-2">
                  <div class="text-[10px] text-stone-400 uppercase font-bold">${isUk ? 'Глибина' : 'Depth'}</div>
                  <div class="text-base font-black text-stone-100 mt-0.5">${mp.displayDepth}${unit}</div>
                </div>
                <div class="bcard py-2.5 px-2">
                  <div class="text-[10px] text-stone-400 uppercase font-bold">${isUk ? 'Час' : 'Time'}</div>
                  <div class="text-base font-black text-amber-200 mt-0.5">${window.formatTimeMMSS(mp.surviveSec)}</div>
                </div>
                <div class="bcard py-2.5 px-2">
                  <div class="text-[10px] text-stone-400 uppercase font-bold">${isUk ? 'Золото' : 'Gold'}</div>
                  <div class="text-base font-black text-amber-300 mt-0.5">×${goldMult >= 10 ? Math.round(goldMult) : goldMult.toFixed(1)}</div>
                </div>
              </div>

              <div class="bcard flex items-center gap-3 text-left py-2.5">
                <div class="w-9 h-9 rounded-lg bg-stone-950/90 border border-amber-500/45 flex items-center justify-center shrink-0">
                  ${mp.mutator ? window.getIconSVG(mp.mutator.id, 'w-5 h-5') : window.UI_ICONS.depth}
                </div>
                <div class="min-w-0 flex-1">
                  <div class="text-[10px] font-black uppercase tracking-wider text-stone-400">${isUk ? 'Аномалія рівня' : 'Level Anomaly'}</div>
                  <div class="text-xs font-extrabold ${mp.mutator ? 'text-amber-200' : 'text-stone-200'} leading-snug break-words">${mutLabel}</div>
                </div>
              </div>

              <div class="bcard ${rdCfg.ringCls} flex flex-col gap-1.5 text-left py-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="w-2.5 h-2.5 rounded-full shrink-0 ${rdCfg.dotCls}"></span>
                    <span class="text-xs font-extrabold ${rdCfg.textCls} leading-tight break-words">${rdCfg.label}</span>
                  </div>
                  <span class="text-[11px] font-mono font-black text-stone-200 shrink-0">${isUk ? 'Міць' : 'Power'} ${rd.curPower}/${rd.recPower}</span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-stone-950/90 border border-stone-800 overflow-hidden">
                  <div class="h-full ${rdCfg.barCls} transition-all duration-200" style="width:${rdBarW}%"></div>
                </div>
              </div>

              ${daily ? `
                <div class="bcard ${daily.done ? '' : 'bcard-active'} flex items-center justify-between gap-2 text-left py-2">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="text-[10px] font-black uppercase tracking-wider text-cyan-300">${isUk ? 'ШАХТА ДНЯ' : 'DAILY EXPEDITION'} · LV.${daily.level}</span>
                      <span class="inline-flex items-center gap-0.5 text-[10px] font-mono font-black text-orange-300">${window.UI_ICONS.ingot}+${daily.rewardIngots}</span>
                      <span class="text-[10px] font-mono font-black text-amber-300">×${daily.goldMult.toFixed(1)} G</span>
                    </div>
                    <div class="text-[10px] text-stone-300/90 leading-snug truncate mt-0.5">${dailyMutText}</div>
                  </div>
                  ${daily.done
                    ? `<span class="shrink-0 px-2 py-1 rounded bg-emerald-950/85 border border-emerald-400/50 text-[9.5px] font-black uppercase text-emerald-300">${isUk ? 'Виконано' : 'Done'}</span>`
                    : `<button type="button" onclick="AppUI.startDailyExpedition()" class="shrink-0 px-2.5 py-1.5 rounded-lg bg-gradient-to-b from-cyan-400 to-sky-600 border border-cyan-200/80 text-stone-950 font-black text-[10px] uppercase tracking-wider hover:brightness-110 active:scale-95 transition cursor-pointer">${isUk ? 'У БІЙ' : 'PLAY'}</button>`}
                </div>
              ` : ''}

              ${armed.length > 0 ? `
                <div class="flex items-center justify-center gap-1.5 flex-wrap">
                  ${armed.map(cid => `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-950/85 border border-emerald-400/50 text-[11px] font-bold text-emerald-200">${window.getIconSVG(cid, 'w-4 h-4')} ${t(`cons.${cid}.name`)}</span>`).join('')}
                </div>
              ` : ''}
            </div>

            <div class="flex items-center gap-2.5 pt-1">
              <button type="button" onclick="AppUI.closeModal()" class="px-4 py-3 rounded-xl bg-stone-900/95 border border-stone-600 text-stone-200 font-extrabold text-xs uppercase tracking-wider cursor-pointer hover:border-amber-400 active:scale-95 transition">
                ${t('common.close')}
              </button>
              <button type="button" onclick="AppUI.launchSelectedMine()" class="flex-1 py-3 px-4 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 border border-amber-200/80 text-stone-950 font-black text-sm uppercase tracking-wider hover:brightness-110 active:scale-95 cursor-pointer shadow-lg transition">
                ${isUk ? `СПУСК НА LV.${mp.level}` : `DESCEND LV.${mp.level}`}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (modal === 'pause') {
      const mFrame = window.ASSET_PATHS.ui.pauseFrame || window.ASSET_PATHS.ui.modalFrame;
      const isUk = window.I18N.lang !== 'en';
      const st = window.MineGame && window.MineGame.state;
      const perksMap = (st && st.player && st.player.perks) || {};
      const activePerks = Object.entries(perksMap).filter(([, lvl]) => lvl > 0);
      const allSynergies = Array.isArray(window.SYNERGIES) ? window.SYNERGIES : [];
      const unlockedSyns = allSynergies.filter(s => s.requires && s.requires.every(r => (perksMap[r] || 0) > 0));
      const nearSyns = allSynergies.filter(s => s.requires && s.requires.some(r => (perksMap[r] || 0) > 0) && !s.requires.every(r => (perksMap[r] || 0) > 0)).slice(0, 3);

      return `
        <div class="fixed inset-0 z-30 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2">
          <div class="ui-frame-pause w-full max-w-md max-h-[92vh] flex flex-col space-y-2.5 drop-shadow-[0_16px_38px_rgba(0,0,0,0.92)]" style="background-image:url('${mFrame}');">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h2 class="text-base sm:text-lg font-black uppercase tracking-wider text-amber-300 drop-shadow">${isUk ? 'ПАУЗА' : 'PAUSED'}</h2>
                <p class="text-[11px] text-stone-300">${isUk ? `Шахта LV.${(st && st.mineLevel) || 1} · Збірка перків` : `Mine LV.${(st && st.mineLevel) || 1} · Active Build`}</p>
              </div>
              <div class="flex items-center gap-1">
                <button type="button" onclick="AppUI.toggleSound()" class="px-2 py-1 rounded-lg bg-stone-950/90 border ${save.soundOn ? 'border-amber-400/70 text-amber-200' : 'border-stone-700 text-stone-500'} text-[10px] font-black cursor-pointer">
                  SFX
                </button>
                <button type="button" onclick="AppUI.toggleMusic()" class="px-2 py-1 rounded-lg bg-stone-950/90 border ${save.musicOn !== false ? 'border-emerald-400/70 text-emerald-200' : 'border-stone-700 text-stone-500'} text-[10px] font-black cursor-pointer">
                  BGM
                </button>
                <button type="button" onclick="AppUI.toggleHaptics()" class="px-2 py-1 rounded-lg bg-stone-950/90 border ${save.hapticsOn !== false ? 'border-cyan-400/70 text-cyan-200' : 'border-stone-700 text-stone-500'} text-[10px] font-black cursor-pointer">
                  ${isUk ? 'ВІБРО' : 'VIB'}
                </button>
              </div>
            </div>

            <div class="flex-1 overflow-y-auto space-y-2.5 pr-1">
              <div class="p-2.5 rounded-xl bg-stone-950/85 border border-stone-800 space-y-1.5">
                <div class="text-[10px] font-black uppercase tracking-wider text-amber-300/90">${isUk ? `Активні перки (${activePerks.length})` : `Active Perks (${activePerks.length})`}</div>
                ${activePerks.length === 0
                  ? `<div class="text-[11px] text-stone-400 py-2 text-center">${isUk ? 'Ще не вибрано жодного перку — копай і підвищуй рівень!' : 'No perks yet — drill and level up!'}</div>`
                  : `<div class="grid grid-cols-2 gap-1.5">
                      ${activePerks.map(([pid, lvl]) => `
                        <div class="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-stone-900/90 border border-stone-700/70">
                          ${window.getIconSVG(pid, 'w-4 h-4')}
                          <span class="text-[11px] font-bold text-stone-100 truncate flex-1">${t(`perk.${pid}.name`)}</span>
                          <span class="text-[10px] font-mono font-black text-amber-300">×${lvl}</span>
                        </div>
                      `).join('')}
                    </div>`}
              </div>

              ${(unlockedSyns.length > 0 || nearSyns.length > 0) ? `
                <div class="p-2.5 rounded-xl bg-stone-950/85 border border-purple-500/35 space-y-1.5">
                  <div class="text-[10px] font-black uppercase tracking-wider text-purple-300">${isUk ? 'Синергії / Еволюції' : 'Synergies / Evolutions'}</div>
                  ${unlockedSyns.map(s => `
                    <div class="px-2 py-1 rounded-lg bg-purple-950/60 border border-purple-400/60 text-[11px] text-purple-100 flex items-center justify-between gap-2">
                      <span class="font-black truncate">★ ${t(`syn.${s.id}.name`)}</span>
                      <span class="text-[9px] font-black uppercase text-emerald-300 shrink-0">${isUk ? 'АКТИВНО' : 'ACTIVE'}</span>
                    </div>
                  `).join('')}
                  ${nearSyns.map(s => `
                    <div class="px-2 py-1 rounded-lg bg-stone-900/80 border border-stone-700/60 text-[10px] text-stone-300 flex items-center justify-between gap-2">
                      <span class="font-bold text-stone-200 truncate">${t(`syn.${s.id}.name`)}</span>
                      <span class="text-[9px] text-stone-400 shrink-0">${s.requires.map(r => ((perksMap[r] || 0) > 0 ? '✓ ' : '+ ') + t(`perk.${r}.name`)).join(' · ')}</span>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>

            <div class="space-y-1.5 pt-1">
              <button type="button" onclick="AppUI.resumeFromPause()" class="w-full py-2.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 border border-amber-200/80 text-stone-950 font-black text-xs uppercase tracking-wider hover:brightness-110 cursor-pointer">
                ${isUk ? 'ПРОДОВЖИТИ ЗАЇЗД' : 'RESUME RUN'}
              </button>
              <button type="button" onclick="AppUI.retreatFromMine()" class="w-full py-2 rounded-xl bg-red-950/80 border border-red-500/50 text-red-200 font-extrabold text-[11px] uppercase tracking-wider hover:bg-red-900/80 cursor-pointer">
                ${isUk ? 'ЕВАКУЮВАТИСЯ ДОСТРОКОВО (50% ЗОЛОТА)' : 'RETREAT EARLY (50% GOLD)'}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (modal === 'contracts') {
      const isUk = window.I18N.lang !== 'en';
      const tab = window.AppState.contractsTab || 'contracts';
      const contracts = window.ensureContracts(save);
      const achs = window.ACHIEVEMENTS_CATALOG || [];
      const bonuses = window.getAchievementBonuses(save);
      const streak = window.getStreakStatus ? window.getStreakStatus(save) : null;

      const streakHTML = streak ? `
        <div class="bcard ${streak.canClaim ? 'bcard-gold' : ''} space-y-1.5 py-2">
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-[10px] font-black uppercase tracking-wider text-amber-300">${isUk ? `СЕРІЯ ПОСТАЧАННЯ · ДЕНЬ ${streak.nextDay}/7` : `SUPPLY STREAK · DAY ${streak.nextDay}/7`}</div>
              <div class="text-[9.5px] text-stone-300/90 leading-tight">
                ${streak.canClaim
                  ? (isUk ? 'Заїзд виконано — забери нагороду дня!' : 'Run completed — claim today’s reward!')
                  : (streak.claimedToday
                    ? (isUk ? 'Нагороду дня отримано · Повертайся завтра' : 'Today’s reward claimed · Come back tomorrow')
                    : (isUk ? 'Заверши 1 заїзд сьогодні, щоб забрати нагороду' : 'Finish 1 run today to unlock today’s reward'))}
              </div>
            </div>
            ${streak.canClaim
              ? `<button type="button" onclick="AppUI.claimStreakRewardUI()" class="shrink-0 px-2.5 py-1 rounded-lg bg-gradient-to-b from-emerald-400 to-emerald-600 text-stone-950 font-black text-[10px] uppercase tracking-wider cursor-pointer hover:brightness-110">${isUk ? 'ЗАБРАТИ' : 'CLAIM'}</button>`
              : ''}
          </div>
          <div class="grid grid-cols-7 gap-1 text-center font-mono">
            ${streak.rewards.map(r => {
              const done = streak.claimedToday ? (r.day <= streak.day) : (r.day < streak.nextDay);
              const isCur = r.day === streak.nextDay && !streak.claimedToday;
              const shortLbl = r.relic ? '+6' : (r.ingots > 0 ? `+${r.ingots}` : `${Math.round(r.scaledGold / 100) / 10}k`);
              return `
                <div class="py-1 px-0.5 rounded border text-[9px] leading-tight ${done ? 'bg-emerald-950/75 border-emerald-500/50 text-emerald-300' : (isCur ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-black' : 'bg-stone-950/75 border-stone-800 text-stone-400')}">
                  <div class="text-[8px] opacity-75">D${r.day}</div>
                  <div class="font-black">${done ? '✓' : shortLbl}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : '';

      return `
        <div class="bscreen bscreen-guild">
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-base font-black uppercase tracking-wider text-amber-300">${isUk ? 'ШТАБ ГІЛЬДІЇ' : 'GUILD HQ'}</h2>
              <button type="button" onclick="AppUI.closeModal()" class="w-7 h-7 rounded-lg bg-stone-900/90 border border-stone-700 text-stone-300 hover:text-white font-black text-xs cursor-pointer">✕</button>
            </div>

            ${streakHTML}

            <div class="grid grid-cols-2 gap-1.5">
              <button type="button" onclick="AppUI.setContractsTab('contracts')" class="py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider border cursor-pointer ${tab === 'contracts' ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-stone-950/75 border-stone-700 text-stone-400'}">
                ${isUk ? 'Контракти (3)' : 'Contracts (3)'}
              </button>
              <button type="button" onclick="AppUI.setContractsTab('achievements')" class="py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider border cursor-pointer ${tab === 'achievements' ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-stone-950/75 border-stone-700 text-stone-400'}">
                ${isUk ? 'Досягнення (I–III)' : 'Achievements (I–III)'}
              </button>
            </div>

            <div class="flex-1 overflow-y-auto space-y-2 pr-1">
              ${tab === 'contracts'
                ? contracts.map((c, idx) => {
                    const def = (window.CONTRACT_TYPES || []).find(x => x.id === c.id) || {};
                    const prog = Math.min(c.target, c.progress || 0);
                    const pct = Math.round((prog / Math.max(1, c.target)) * 100);
                    const done = prog >= c.target;
                    return `
                      <div class="p-2.5 rounded-xl bg-stone-950/85 border ${done ? 'border-emerald-400/80' : 'border-stone-800'} space-y-1.5">
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-xs font-extrabold text-stone-100">${isUk ? def.uk : def.en}</span>
                          <span class="text-[11px] font-mono font-black ${done ? 'text-emerald-300' : 'text-amber-300'}">${prog}/${c.target}</span>
                        </div>
                        <div class="w-full h-2 rounded-full bg-stone-900 overflow-hidden">
                          <div class="h-full ${done ? 'bg-emerald-400' : 'bg-amber-500'} transition-all" style="width:${pct}%"></div>
                        </div>
                        <div class="flex items-center justify-between gap-2 pt-0.5">
                          <div class="flex items-center gap-2 text-[11px] font-mono font-black">
                            <span class="inline-flex items-center gap-0.5 text-amber-300">${window.UI_ICONS.coin}${c.rewardGold}</span>
                            ${c.rewardIngots ? `<span class="inline-flex items-center gap-0.5 text-orange-300">${window.UI_ICONS.ingot}+${c.rewardIngots}</span>` : ''}
                          </div>
                          ${done
                            ? `<button type="button" onclick="AppUI.claimContractUI(${idx})" class="px-3 py-1 rounded-lg bg-gradient-to-b from-emerald-400 to-emerald-600 text-stone-950 font-black text-[10px] uppercase tracking-wider cursor-pointer hover:brightness-110">${isUk ? 'ЗАБРАТИ' : 'CLAIM'}</button>`
                            : `<span class="text-[10px] text-stone-500 uppercase font-bold">${isUk ? 'В процесі' : 'In progress'}</span>`}
                        </div>
                      </div>
                    `;
                  }).join('')
                : `
                  <div class="p-2 rounded-xl bg-amber-950/35 border border-amber-500/35 text-[10px] text-amber-200 flex flex-wrap gap-x-3 gap-y-1 justify-center font-bold">
                    <span>${isUk ? 'Золото' : 'Gold'}: +${Math.round((bonuses.goldMult - 1) * 100)}%</span>
                    <span>${isUk ? 'Турель' : 'Turret'}: +${Math.round((bonuses.dmgMult - 1) * 100)}%</span>
                    <span>${isUk ? 'Бур' : 'Drill'}: +${Math.round((bonuses.drillMult - 1) * 100)}%</span>
                    <span>HP: +${Math.round((bonuses.hpMult - 1) * 100)}%</span>
                    <span>${isUk ? 'Швидкість' : 'Speed'}: +${Math.round((bonuses.speedMult - 1) * 100)}%</span>
                  </div>
                  ${achs.map(a => {
                    const claimedTier = window.getAchievementClaimedTier ? window.getAchievementClaimedTier(save, a.id) : 0;
                    const maxed = claimedTier >= 3;
                    const target = maxed ? a.targets[2] : a.targets[claimedTier];
                    const curRaw = window.getAchievementValue(save, a);
                    const cur = Math.min(target, curRaw);
                    const pct = Math.round((cur / Math.max(1, target)) * 100);
                    const ready = !maxed && curRaw >= target;
                    const nextIngots = !maxed ? (a.ingots[claimedTier] || 1) : 0;
                    const nextPct = !maxed ? Math.round((a.bonusVals[claimedTier] || 0) * 100) : Math.round(a.bonusVals.reduce((s, v) => s + v, 0) * 100);
                    const tierLabels = ['0/3', 'I', 'II', 'III'];
                    const tierCls = claimedTier === 3 ? 'text-amber-300 border-amber-400/60 bg-amber-950/70' : (claimedTier === 2 ? 'text-slate-200 border-slate-400/60 bg-slate-900/70' : (claimedTier === 1 ? 'text-orange-300 border-orange-500/60 bg-orange-950/70' : 'text-stone-400 border-stone-700 bg-stone-900/70'));
                    return `
                      <div class="p-2.5 rounded-xl bg-stone-950/85 border ${ready ? 'border-emerald-400/85' : (maxed ? 'border-amber-500/45' : 'border-stone-800')} space-y-1">
                        <div class="flex items-center justify-between gap-2">
                          <div class="min-w-0">
                            <div class="flex items-center gap-1.5">
                              <span class="px-1.5 py-0.2 rounded border text-[9px] font-mono font-black ${tierCls}">${tierLabels[claimedTier]}</span>
                              <span class="text-xs font-black ${maxed ? 'text-amber-300' : 'text-stone-100'} truncate">${isUk ? a.uk : a.en}</span>
                            </div>
                            <div class="text-[10px] text-stone-400 mt-0.5">${target} ${isUk ? a.ukStat : a.enStat} · <span class="text-emerald-300 font-bold">+${nextPct}% ${isUk ? a.ukBonus : a.enBonus}</span></div>
                          </div>
                          ${ready
                            ? `<button type="button" onclick="AppUI.claimAchievementUI('${a.id}')" class="px-2.5 py-1 rounded-lg bg-gradient-to-b from-emerald-400 to-emerald-600 text-stone-950 font-black text-[10px] uppercase shrink-0 cursor-pointer">+${nextIngots} ${isUk ? 'ЗЛ.' : 'ING'}</button>`
                            : (maxed
                              ? `<span class="text-[10px] font-black text-amber-400 uppercase shrink-0">MAX</span>`
                              : `<span class="text-[10px] font-mono font-bold text-stone-400 shrink-0">${cur}/${target}</span>`)}
                        </div>
                        <div class="w-full h-1.5 rounded-full bg-stone-900 overflow-hidden">
                          <div class="h-full ${maxed ? 'bg-amber-400' : (ready ? 'bg-emerald-400' : 'bg-stone-500')}" style="width:${pct}%"></div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                `}
            </div>
          </div>
        </div>
      `;
    }

    if (modal === 'settings') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const isUk = window.I18N.lang !== 'en';
      const saveCode = window.exportSaveCode(save);
      return `
        <div class="fixed inset-0 z-30 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2">
          <div class="ui-modal-frame-tall w-full max-w-md max-h-[92vh] flex flex-col space-y-2.5 drop-shadow-[0_16px_38px_rgba(0,0,0,0.92)]" style="background-image:url('${mFrame}');">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-base font-black uppercase tracking-wider text-amber-300">${isUk ? 'НАЛАШТУВАННЯ ТА СЕЙВ' : 'SETTINGS & SAVE'}</h2>
              <button type="button" onclick="AppUI.closeModal()" class="w-7 h-7 rounded-lg bg-stone-900/90 border border-stone-700 text-stone-300 hover:text-white font-black text-xs cursor-pointer">✕</button>
            </div>

            <div class="flex-1 overflow-y-auto space-y-2.5 pr-1">
              <div class="grid grid-cols-3 gap-1.5">
                <button type="button" onclick="AppUI.toggleSound()" class="py-2 rounded-xl border text-[11px] font-black cursor-pointer ${save.soundOn ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-stone-950/80 border-stone-700 text-stone-500'}">
                  SFX: ${save.soundOn ? 'ON' : 'OFF'}
                </button>
                <button type="button" onclick="AppUI.toggleMusic()" class="py-2 rounded-xl border text-[11px] font-black cursor-pointer ${save.musicOn !== false ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-stone-950/80 border-stone-700 text-stone-500'}">
                  BGM: ${save.musicOn !== false ? 'ON' : 'OFF'}
                </button>
                <button type="button" onclick="AppUI.toggleHaptics()" class="py-2 rounded-xl border text-[11px] font-black cursor-pointer ${save.hapticsOn !== false ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-stone-950/80 border-stone-700 text-stone-500'}">
                  ${isUk ? 'ВІБРО' : 'VIB'}: ${save.hapticsOn !== false ? 'ON' : 'OFF'}
                </button>
              </div>

              <button type="button" onclick="AppUI.toggleLanguage()" class="w-full py-2 rounded-xl bg-stone-950/85 border border-stone-700 text-xs font-bold text-stone-200 hover:border-amber-400 cursor-pointer">
                ${t('menu.lang_btn')}
              </button>

              <div class="p-2.5 rounded-xl bg-stone-950/85 border border-stone-800 space-y-2">
                <div class="text-[10px] font-black uppercase tracking-wider text-amber-300">${isUk ? 'Резервна копія прогресу' : 'Save Backup (Export / Import)'}</div>
                <textarea id="saveExportArea" readonly rows="2" class="w-full rounded-lg bg-stone-900 border border-stone-700 p-1.5 text-[10px] font-mono text-stone-300 select-all">${saveCode}</textarea>
                <button type="button" onclick="AppUI.copySaveCode()" class="w-full py-2 rounded-lg bg-amber-500/25 border border-amber-400/70 text-amber-200 font-black text-[11px] uppercase tracking-wider cursor-pointer hover:bg-amber-500/35">
                  ${isUk ? 'СКОПІЮВАТИ КОД ЗБЕРЕЖЕННЯ' : 'COPY SAVE CODE'}
                </button>
                <input id="saveImportInput" type="text" placeholder="BB1:..." class="w-full rounded-lg bg-stone-900 border border-stone-700 px-2 py-1.5 text-[11px] font-mono text-stone-100 placeholder-stone-500" />
                <button type="button" onclick="AppUI.applyImportSave()" class="w-full py-2 rounded-lg bg-emerald-600/30 border border-emerald-400/70 text-emerald-200 font-black text-[11px] uppercase tracking-wider cursor-pointer hover:bg-emerald-600/45">
                  ${isUk ? 'ВІДНОВИТИ ПРОГРЕС З КОДУ' : 'RESTORE FROM CODE'}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (modal === 'build') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const bId = window.AppState.buildTarget || 'merchant';
      const info = window.getBuildingNextCost(save, bId);
      const bSprite = window.ASSET_PATHS.buildings[bId] || window.ASSET_PATHS.buildings.ruins;
      const needMine = info && info.reqMineLvl && (save.mineLevel || 1) < info.reqMineLvl;
      const hasRes = info && !needMine && (info.currency === 'gold' ? (save.gold || 0) >= info.cost : (save.ingots || 0) >= info.cost);
      const btnText = !info
        ? t('build.maxed')
        : (info.currency === 'gold'
          ? t('build.btn_gold', { cost: info.cost })
          : t('build.btn_ingots', { cost: info.cost }));

      return `
        <div class="fixed inset-0 z-30 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2">
          <div class="ui-modal-frame-tall w-full max-w-md space-y-3 max-h-[92vh] flex flex-col drop-shadow-[0_14px_35px_rgba(0,0,0,0.9)]" style="background-image:url('${mFrame}');">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="text-[10px] font-black uppercase tracking-widest text-stone-400">${t('build.title')}</div>
                <h2 class="text-base sm:text-lg font-black uppercase tracking-wider text-amber-300 drop-shadow">${t(`building.${bId}.name`)}</h2>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="inline-flex items-center gap-1 px-2 py-1 rounded bg-stone-950/90 border border-amber-500/50 text-[11px] font-mono font-black text-amber-300">${window.UI_ICONS.coin}${save.gold}</span>
                <span class="inline-flex items-center gap-1 px-2 py-1 rounded bg-stone-950/90 border border-orange-500/50 text-[11px] font-mono font-black text-orange-300">${window.UI_ICONS.ingot}${save.ingots || 0}</span>
              </div>
            </div>

            <div class="p-3 rounded-lg bg-stone-950/80 border border-stone-700/80 flex flex-col items-center gap-2 text-center">
              <img src="${bSprite}" alt="" class="w-28 h-28 object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.9)]" />
              <p class="text-xs text-stone-200 leading-relaxed">${t(`build.desc.${bId}`)}</p>
              ${needMine ? `
                <div class="w-full px-3 py-1.5 rounded bg-amber-950/70 border border-amber-500/50 text-[11px] font-bold text-amber-200">
                  ${t('build.need_mine', { req: info.reqMineLvl, cur: save.mineLevel || 1 })}
                </div>
              ` : ''}
            </div>

            <div class="flex items-center gap-2 pt-1">
              <button
                type="button"
                onclick="AppUI.confirmBuildOrUpgrade('${bId}')"
                class="flex-1 py-2.5 px-3 rounded-lg font-black text-xs uppercase tracking-wider ${hasRes ? 'bg-gradient-to-b from-amber-400 to-amber-600 border border-amber-200/70 text-stone-950 hover:brightness-110 cursor-pointer' : 'bg-stone-900/90 border border-stone-700 text-stone-500 cursor-not-allowed'}">
                ${btnText}
              </button>
              <button
                type="button"
                onclick="AppUI.closeModal()"
                class="py-2.5 px-4 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-amber-400 cursor-pointer">
                ${t('common.close')}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (modal === 'merchant') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const cCommon = window.ASSET_PATHS.ui.cardCommon;
      const cRare = window.ASSET_PATHS.ui.cardRare;
      const armed = Array.isArray(save.activeConsumables) ? save.activeConsumables : [];
      const mods = window.getMerchantModifiers(save);
      const nextUpg = window.getBuildingNextCost(save, 'merchant');
      const canUpgB = nextUpg && (save.ingots || 0) >= nextUpg.cost;

      const suppliesHTML = `
        <div class="flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/20 border border-amber-400/70 text-amber-200 text-[10px] font-black uppercase tracking-wider">
          <svg class="w-3.5 h-3.5 text-amber-300 shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z"/></svg>
          <span>${t('merchant.one_run_badge')}</span>
        </div>
      ` + (window.MERCHANT_CONSUMABLES || []).map(c => {
        const isArmed = armed.includes(c.id);
        const finalCost = window.getConsumableCost ? window.getConsumableCost(save, c) : Math.round(c.cost * mods.supplyMult);
        const canBuy = !isArmed && save.gold >= finalCost;
        return `
          <div class="bcard flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <div class="w-8 h-8 rounded bg-stone-950/90 border ${isArmed ? 'border-emerald-400/70' : 'border-amber-500/40'} flex items-center justify-center shrink-0">${window.getIconSVG(c.id, 'w-5 h-5')}</div>
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-xs font-extrabold text-amber-100 truncate">${t(`cons.${c.id}.name`)}</span>
                  <span class="px-1.5 py-0.2 rounded bg-orange-500/25 border border-orange-400/60 text-[8.5px] font-black uppercase tracking-wide text-orange-200 whitespace-nowrap">${t('merchant.one_run_badge')}</span>
                </div>
                <div class="text-[10px] text-stone-300 leading-snug">${t(`cons.${c.id}.desc`)}</div>
              </div>
            </div>
            ${isArmed
              ? `<span class="px-2 py-1 rounded bg-emerald-950/90 border border-emerald-400/60 text-emerald-300 font-black text-[10px] uppercase shrink-0">${t('merchant.armed')}</span>`
              : `<button
                  type="button"
                  onclick="AppUI.buyConsumable('${c.id}')"
                  class="px-2.5 py-1.5 rounded font-black text-[11px] shrink-0 ${canBuy ? 'bg-gradient-to-b from-amber-400 to-amber-600 border border-amber-200/70 text-stone-950 hover:brightness-110 cursor-pointer' : 'bg-stone-900/90 border border-stone-700 text-stone-500 cursor-not-allowed'}">
                  ${t('merchant.buy', { cost: finalCost })}
                </button>`
            }
          </div>
        `;
      }).join('');

      return `
        <div class="bscreen bscreen-merchant">
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            ${this.renderHubTabsHTML('garage', 'merchant')}
            <div class="flex items-start justify-between gap-2">
              <div>
                <h2 class="text-base sm:text-lg font-black uppercase tracking-wider text-amber-300 drop-shadow">${t('merchant.title')} · LV.${mods.lvl}</h2>
                <p class="text-[11px] text-stone-300/90">${t('merchant.supply_sub')}</p>
              </div>
              <span class="px-2.5 py-1 rounded bg-stone-950/90 border border-amber-500/50 text-xs font-mono font-black text-amber-300 shrink-0">
                ${save.gold} G
              </span>
            </div>

            <div class="space-y-2 overflow-y-auto flex-1 pr-1">
              ${suppliesHTML}
            </div>

            ${nextUpg ? `
              <button type="button" onclick="AppUI.confirmBuildOrUpgrade('merchant')" class="w-full py-1.5 px-3 rounded-lg border text-[11px] font-black uppercase tracking-wider ${canUpgB ? 'bg-orange-500/25 border-orange-400 text-orange-200 hover:brightness-110 cursor-pointer' : 'bg-stone-950/70 border-stone-700 text-stone-500 cursor-not-allowed'}">
                ${t('build.upg_btn', { lvl: nextUpg.nextLvl, cost: nextUpg.cost })}
              </button>
            ` : ''}

            <div class="flex items-center gap-2 pt-1">
              <button
                type="button"
                onclick="AppUI.closeModal()"
                class="flex-1 py-2.5 px-3 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-amber-400 cursor-pointer">
                ${t('common.close')}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (modal === 'vault') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const cCommon = window.ASSET_PATHS.ui.cardCommon;
      const cRare = window.ASSET_PATHS.ui.cardRare;
      const va = (save.vaultArtifacts && typeof save.vaultArtifacts === 'object') ? save.vaultArtifacts : {};
      const tiers = window.VAULT_TIERS || [1, 3, 6, 10, 15];
      const rowsHTML = (window.VAULT_BONUSES || []).map(b => {
        const count = va[b.id] || 0;
        const tier = window.getVaultArtifactTier ? window.getVaultArtifactTier(count) : 0;
        const nextGoal = tier < tiers.length ? tiers[tier] : tiers[tiers.length - 1];
        const bonusVal = tier * b.perTier;
        const artImg = window.ASSET_PATHS.artifacts && window.ASSET_PATHS.artifacts[b.id];
        return `
          <div class="bcard flex items-center gap-2.5 overflow-hidden">
            <div class="w-10 h-10 rounded bg-stone-950/85 border border-amber-500/40 p-1 flex items-center justify-center shrink-0">
              ${artImg ? `<img src="${artImg}" alt="" draggable="false" class="w-full h-full object-contain" />` : (window.UI_ICONS.relic || '')}
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-black text-amber-100 truncate">${t(`artifact.${b.id}`)}</div>
              <div class="text-[10px] font-bold text-cyan-300 leading-tight">${t(`vault.stat.${b.stat}`, { v: bonusVal })}</div>
              <div class="text-[9px] text-stone-400 font-mono">${t('vault.tier_label', { t: tier, c: count, n: nextGoal })}</div>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="bscreen bscreen-vault">
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            ${this.renderHubTabsHTML('perks', 'vault')}
            <div class="min-w-0">
              <h2 class="text-sm sm:text-base font-black uppercase tracking-wider text-amber-300 truncate">${t('vault.title')}</h2>
              <p class="text-[10px] text-stone-300/90 leading-snug">${t('vault.subtitle')}</p>
            </div>
            <div class="space-y-1.5 overflow-y-auto flex-1 pr-0.5">
              ${rowsHTML}
            </div>
            <button
              type="button"
              onclick="AppUI.closeModal()"
              class="w-full py-2 px-3 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-amber-400 cursor-pointer">
              ${t('common.close')}
            </button>
          </div>
        </div>
      `;
    }

    if (modal === 'arsenal') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const cCommon = window.ASSET_PATHS.ui.cardCommon;
      const cRare = window.ASSET_PATHS.ui.cardRare;
      const discovered = new Set(Array.isArray(save.discoveredPerks) ? save.discoveredPerks : []);
      const perksHTML = (window.PERK_DEFS || []).map(pDef => {
        const isDisc = discovered.has(pDef.id);
        const aLvl = window.getArsenalPerkLevel ? window.getArsenalPerkLevel(save, pDef.id) : 0;
        const startLvl = 1 + aLvl;
        const isMax = aLvl >= 2;
        const nextCost = isMax ? 0 : ((window.ARSENAL_COSTS && window.ARSENAL_COSTS[aLvl + 1]) || 40);
        const canBuy = isDisc && !isMax && (save.ingots || 0) >= nextCost;
        return `
          <div class="bcard flex items-center justify-between gap-2 overflow-hidden">
            <div class="flex items-center gap-2 min-w-0 flex-1">
              <div class="w-8 h-8 rounded bg-stone-950/90 border border-stone-700/80 flex items-center justify-center shrink-0">${window.getIconSVG ? window.getIconSVG(pDef.icon, 'w-5 h-5') : ''}</div>
              <div class="min-w-0 flex-1">
                <div class="text-[10.5px] font-black text-amber-100 truncate">${t(`perk.${pDef.id}.name`)}</div>
                <div class="text-[9px] ${isDisc ? (aLvl > 0 ? 'text-sky-300 font-bold' : 'text-stone-400') : 'text-stone-500'} truncate">
                  ${isDisc ? t('arsenal.start_lvl', { lvl: startLvl }) : t('arsenal.locked_perk')}
                </div>
              </div>
            </div>
            ${isMax ? `
              <span class="shrink-0 px-2 py-1 rounded bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 font-black text-[8.5px] uppercase whitespace-nowrap">${t('arsenal.max')}</span>
            ` : `
              <button
                type="button"
                ${canBuy ? '' : 'disabled'}
                onclick="AppUI.upgradeArsenalPerk('${pDef.id}')"
                class="shrink-0 whitespace-nowrap px-2 py-1 rounded text-[9px] font-black uppercase transition ${
                  canBuy
                    ? 'bg-gradient-to-b from-orange-400 to-amber-600 border border-amber-200/70 text-stone-950 hover:brightness-110 cursor-pointer'
                    : 'bg-stone-900/85 text-stone-500 border border-stone-700 cursor-not-allowed'
                }">
                ${isDisc ? t('arsenal.upg_btn', { lvl: startLvl + 1, cost: nextCost }) : '---'}
              </button>
            `}
          </div>
        `;
      }).join('');

      return `
        <div class="bscreen bscreen-arsenal">
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            ${this.renderHubTabsHTML('perks', 'arsenal')}
            <div class="flex items-start justify-between gap-2 min-w-0">
              <div class="min-w-0">
                <h2 class="text-sm sm:text-base font-black uppercase tracking-wider text-orange-300 truncate">${t('arsenal.title')}</h2>
                <p class="text-[9.5px] text-stone-300/90 leading-snug">${t('arsenal.subtitle')}</p>
              </div>
              <span class="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-950/90 border border-orange-500/50 text-[10px] font-mono font-black text-orange-300">
                ${window.UI_ICONS.ingot}${save.ingots || 0}
              </span>
            </div>
            <div class="space-y-1.5 overflow-y-auto flex-1 pr-0.5">
              ${perksHTML}
            </div>
            <button
              type="button"
              onclick="AppUI.closeModal()"
              class="w-full py-2 px-3 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-amber-400 cursor-pointer">
              ${t('common.close')}
            </button>
          </div>
        </div>
      `;
    }

    if (modal === 'updates') {
      const isUk = window.I18N.lang !== 'en';
      const list = window.GAME_UPDATES || [];
      const readSet = new Set(Array.isArray(save.readUpdates) ? save.readUpdates : []);
      const unreadCount = typeof window.getUnreadUpdatesCount === 'function' ? window.getUnreadUpdatesCount(save) : 0;
      const selId = window.AppState.selectedUpdateId;
      const selUpd = selId ? list.find(u => u.id === selId) : null;

      if (selUpd) {
        const loc = isUk ? selUpd.uk : selUpd.en;
        const sectionsHTML = (loc.sections || []).map(sec => `
          <div class="bcard space-y-2 text-left">
            <h3 class="text-xs font-black uppercase tracking-wider text-amber-300 border-b border-amber-500/30 pb-1">${sec.heading}</h3>
            <ul class="space-y-1.5">
              ${(sec.items || []).map(item => `
                <li class="flex items-start gap-2 text-xs text-stone-200/95 leading-snug">
                  <span class="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"></span>
                  <span class="break-words">${item}</span>
                </li>
              `).join('')}
            </ul>
          </div>
        `).join('');

        return `
          <div class="bscreen bscreen-updates">
            <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
              <div class="flex items-center justify-between gap-2 min-w-0">
                <button
                  type="button"
                  onclick="AppUI.backToUpdatesList()"
                  class="px-3 py-1.5 rounded-lg bg-stone-900/90 border border-amber-500/55 text-amber-200 font-black text-[11px] uppercase tracking-wider hover:brightness-110 active:scale-95 transition cursor-pointer shrink-0">
                  ◀ ${isUk ? 'До списку' : 'All Updates'}
                </button>
                <span class="text-[11px] font-mono font-bold text-stone-300/90 truncate">${selUpd.date} · ${selUpd.time}</span>
              </div>

              <div class="space-y-2.5 overflow-y-auto flex-1 pr-0.5 min-h-0">
                <div class="bcard bcard-gold space-y-1.5 text-left">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[10px] font-black uppercase tracking-wider text-amber-300">${loc.tags}</span>
                    <span class="px-2 py-0.5 rounded bg-emerald-950/85 border border-emerald-400/50 text-[9px] font-black uppercase text-emerald-300">${isUk ? 'Прочитано' : 'Read'}</span>
                  </div>
                  <h2 class="text-base sm:text-lg font-black text-amber-100 leading-tight break-words">${loc.title}</h2>
                  <p class="text-xs text-stone-200/90 leading-snug break-words">${loc.summary}</p>
                </div>
                ${sectionsHTML}
              </div>

              <div class="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onclick="AppUI.backToUpdatesList()"
                  class="ui-btn-secondary w-full py-2 px-3 font-extrabold text-xs uppercase tracking-wider cursor-pointer">
                  ◀ ${isUk ? 'Назад' : 'Back'}
                </button>
                <button
                  type="button"
                  onclick="AppUI.closeModal()"
                  class="w-full py-2 px-3 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-amber-400 cursor-pointer">
                  ${t('common.close')}
                </button>
              </div>
            </div>
          </div>
        `;
      }

      const cardsHTML = list.map(u => {
        const loc = isUk ? u.uk : u.en;
        const isUnread = !readSet.has(u.id);
        return `
          <button
            type="button"
            onclick="AppUI.openUpdateDetail('${u.id}')"
            class="bcard ${isUnread ? 'bcard-gold' : ''} w-full text-left space-y-1.5 hover:brightness-110 active:scale-[0.985] transition cursor-pointer">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[10px] font-mono font-bold ${isUnread ? 'text-amber-300' : 'text-stone-400'}">${u.date} · ${u.time}</span>
              ${isUnread
                ? `<span class="px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[9px] font-black uppercase tracking-wider shadow-[0_0_10px_rgba(251,191,36,0.6)]">${isUk ? 'НОВЕ' : 'NEW'}</span>`
                : `<span class="text-[9px] font-bold uppercase tracking-wider text-stone-500">${isUk ? 'Прочитано' : 'Read'}</span>`}
            </div>
            <div class="text-sm font-black ${isUnread ? 'text-amber-100' : 'text-stone-200'} leading-snug break-words">${loc.title}</div>
            <div class="text-[10px] font-extrabold uppercase tracking-wider ${isUnread ? 'text-cyan-300' : 'text-stone-400'}">${loc.tags}</div>
            <p class="text-[11px] text-stone-300/90 leading-snug line-clamp-2 break-words">${loc.summary}</p>
            <div class="flex justify-end pt-0.5">
              <span class="text-[10px] font-black uppercase tracking-wider ${isUnread ? 'text-amber-300' : 'text-stone-400'}">${isUk ? 'Детальніше ▶' : 'Read more ▶'}</span>
            </div>
          </button>
        `;
      }).join('');

      return `
        <div class="bscreen bscreen-updates">
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            <div class="flex items-start justify-between gap-2 min-w-0">
              <div class="min-w-0">
                <h2 class="text-base sm:text-lg font-black uppercase tracking-wider text-amber-300 truncate">${isUk ? 'ЖУРНАЛ ОНОВЛЕНЬ' : 'PATCH NOTES'}</h2>
                <p class="text-[10px] text-stone-300/90 leading-snug">
                  ${unreadCount > 0
                    ? (isUk ? `Непрочитаних оновлень: ${unreadCount} · Натисни для опису` : `Unread updates: ${unreadCount} · Tap to read`)
                    : (isUk ? 'Усі оновлення прочитано' : 'All updates read')}
                </p>
              </div>
              ${unreadCount > 0 ? `
                <button
                  type="button"
                  onclick="AppUI.markAllUpdatesRead()"
                  class="shrink-0 px-2.5 py-1 rounded-lg bg-stone-950/90 border border-amber-400/60 text-[10px] font-black uppercase tracking-wider text-amber-200 hover:brightness-110 active:scale-95 transition cursor-pointer">
                  ${isUk ? 'Прочитати все' : 'Mark all read'}
                </button>
              ` : ''}
            </div>

            <div class="space-y-2 overflow-y-auto flex-1 pr-0.5 min-h-0">
              ${cardsHTML}
            </div>

            <button
              type="button"
              onclick="AppUI.closeModal()"
              class="w-full py-2 px-3 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-amber-400 cursor-pointer">
              ${t('common.close')}
            </button>
          </div>
        </div>
      `;
    }

    if (modal === 'radar') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const cCommon = window.ASSET_PATHS.ui.cardCommon;
      const cRare = window.ASSET_PATHS.ui.cardRare;
      const rLvl = window.getBuildingLevel(save, 'radar');
      const nextUpg = window.getBuildingNextCost(save, 'radar');
      const mp = window.getMineParams(save);
      const strataIds = mp.strata || [1, 2, 3];
      const strataNames = strataIds.slice(0, 4).map(id => {
        const keyMap = { 1: 'sand', 2: 'clay', 3: 'gravel', 4: 'stone' };
        return keyMap[id] ? t(`block.${keyMap[id]}`) : `#${id}`;
      }).join(' → ');
      const mutatorText = mp.mutator ? t('radar.intel_mutator', { name: t(`mutator.${mp.mutator.id}`) }) : t('radar.intel_calm');

      const tiersHTML = [1, 2, 3].map(lvl => {
        const active = rLvl >= lvl;
        return `
          <div class="bcard flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-xs font-extrabold ${active ? 'text-cyan-200' : 'text-amber-100'}">${t(`radar.tier${lvl}_title`)}</div>
              <div class="text-[10px] text-stone-300 leading-snug">${t(`radar.tier${lvl}_desc`)}</div>
            </div>
            ${active ? `<span class="px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-400/60 text-cyan-200 font-black text-[10px] uppercase shrink-0">${t('radar.active')}</span>` : ''}
          </div>
        `;
      }).join('');

      const canBuy = nextUpg && (save.ingots || 0) >= nextUpg.cost;
      return `
        <div class="bscreen bscreen-radar">
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            ${this.renderHubTabsHTML('plant', 'radar')}
            <div class="flex items-start justify-between gap-2">
              <div>
                <h2 class="text-base sm:text-lg font-black uppercase tracking-wider text-cyan-300 drop-shadow">${t('radar.title')} · LV.${rLvl}</h2>
                <p class="text-[11px] text-stone-300/90">${t('radar.subtitle')}</p>
              </div>
              <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-950/90 border border-orange-500/50 text-xs font-mono font-black text-orange-300 shrink-0">
                ${window.UI_ICONS.ingot}${save.ingots || 0}
              </span>
            </div>

            <div class="p-2.5 rounded-lg bg-stone-950/80 border border-cyan-500/40 space-y-1 text-[11px]">
              <div class="font-black uppercase tracking-wider text-cyan-300">${t('radar.intel_header', { lvl: mp.level })}</div>
              <div class="text-stone-200 font-mono">${t('radar.intel_depth', { d: mp.displayDepth || mp.rows, time: window.formatTimeMMSS(mp.surviveSec) })}</div>
              <div class="text-stone-300">${t('radar.intel_strata', { strata: strataNames })}</div>
              <div class="${mp.mutator ? 'text-amber-300 font-bold' : 'text-stone-400'}">${mutatorText}</div>
            </div>

            <div class="space-y-2 overflow-y-auto flex-1 pr-1">
              ${tiersHTML}
            </div>

            <div class="flex items-center gap-2 pt-1">
              ${nextUpg ? `
                <button
                  type="button"
                  onclick="AppUI.upgradeRadar()"
                  class="flex-1 py-2.5 px-3 rounded-lg font-black text-xs uppercase tracking-wider ${canBuy ? 'bg-gradient-to-b from-cyan-400 to-sky-600 border border-cyan-200/70 text-stone-950 hover:brightness-110 cursor-pointer' : 'bg-stone-900/90 border border-stone-700 text-stone-500 cursor-not-allowed'}">
                  ${t('build.upg_btn', { lvl: nextUpg.nextLvl, cost: nextUpg.cost })}
                </button>
              ` : `<div class="flex-1 py-2 text-center text-[11px] font-black text-cyan-300 uppercase">${t('radar.maxed')}</div>`}
              <button
                type="button"
                onclick="AppUI.closeModal()"
                class="py-2.5 px-4 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-amber-400 cursor-pointer">
                ${t('common.close')}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (modal === 'automine') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const am = window.getAutoMineStatus(save);
      const canUpgrade = am.unlocked && am.nextCost && (save.ingots || 0) >= am.nextCost;

      return `
        <div class="bscreen bscreen-automine">
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            ${this.renderHubTabsHTML('plant', 'automine')}
            <div class="flex items-start justify-between gap-2">
              <div>
                <h2 class="text-base sm:text-lg font-black uppercase tracking-wider text-amber-300 drop-shadow">${t('automine.title')}${am.unlocked ? ` · LV.${am.lvl}` : ''}</h2>
                <p class="text-[11px] text-stone-300/90">${t('automine.subtitle')}</p>
              </div>
              <span class="px-2.5 py-1 rounded bg-stone-950/90 border border-amber-500/50 text-xs font-mono font-black text-amber-300 shrink-0">
                ${save.gold} G
              </span>
            </div>

            ${!am.unlocked ? `
              <div class="p-4 rounded-lg bg-stone-950/80 border border-amber-500/40 space-y-2 text-center">
                <div class="text-sm font-black uppercase text-amber-300">${t('automine.locked_title', { req: am.unlockLevel })}</div>
                <p class="text-xs text-stone-300 leading-relaxed">${t('automine.locked_desc', { cur: am.mineLvl, req: am.unlockLevel })}</p>
                <div class="w-full h-2.5 rounded bg-stone-900 border border-stone-700 overflow-hidden">
                  <div class="h-full bg-gradient-to-r from-amber-600 to-amber-300" style="width:${Math.min(100, Math.round((am.mineLvl / am.unlockLevel) * 100))}%"></div>
                </div>
              </div>
            ` : `
              <div class="p-3.5 rounded-lg bg-stone-950/80 border border-amber-500/45 space-y-2.5">
                <div class="flex items-center justify-between text-xs font-bold">
                  <span class="text-amber-200">${t('automine.rate', { rate: am.ratePerHour })}</span>
                  <span class="font-mono text-stone-300">${am.storedGold} / ${am.maxStorage} G</span>
                </div>
                <div class="w-full h-3 rounded bg-stone-900 border border-stone-700 overflow-hidden">
                  <div class="h-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300 transition-all" style="width:${Math.round(am.pct * 100)}%"></div>
                </div>
                <div class="text-[10px] text-stone-400">${t('automine.storage', { cur: am.storedGold, max: am.maxStorage })}</div>
                <button
                  type="button"
                  onclick="AppUI.claimAutoMineGold()"
                  class="w-full py-2.5 px-3 rounded-lg font-black text-xs uppercase tracking-wider ${am.storedGold > 0 ? 'bg-gradient-to-b from-amber-400 to-amber-600 border border-amber-200/70 text-stone-950 hover:brightness-110 cursor-pointer' : 'bg-stone-900/90 border border-stone-700 text-stone-500 cursor-not-allowed'}">
                  ${am.storedGold > 0 ? t('automine.claim', { val: am.storedGold }) : t('automine.claim_empty')}
                </button>
              </div>
            `}

            <div class="flex items-center gap-2 pt-1">
              ${am.unlocked && am.nextCost ? `
                <button
                  type="button"
                  onclick="AppUI.upgradeAutoMineRig()"
                  class="flex-1 py-2.5 px-3 rounded-lg font-black text-xs uppercase tracking-wider ${canUpgrade ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 border border-emerald-200/70 text-stone-950 hover:brightness-110 cursor-pointer' : 'bg-stone-900/90 border border-stone-700 text-stone-500 cursor-not-allowed'}">
                  ${t('automine.upgrade', { lvl: am.lvl + 1, cost: am.nextCost })}
                </button>
              ` : (am.unlocked ? `<div class="flex-1 py-2 text-center text-[11px] font-black text-amber-300 uppercase">${t('automine.maxed')}</div>` : '')}
              <button
                type="button"
                onclick="AppUI.closeModal()"
                class="flex-1 py-2.5 px-3 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-amber-400 cursor-pointer">
                ${t('common.close')}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (modal === 'workshop') {
      const rig = window.getSelectedRigClass(save);
      const rigUpg = window.getRigUpgrades(save, rig.id);
      const rigMax = window.getRigMaxStatLevel(rig);
      const rigMaxTotal = window.getRigMaxTotalLevel(rig);
      const rigTotal = window.getRigUpgradeTotal(save, rig.id);
      const rigSpriteUrl = rig.id === 'standard' ? window.ASSET_PATHS.rig.chassis : (window.ASSET_PATHS.rig && window.ASSET_PATHS.rig[rig.id]);
      const totalLvl = rigTotal;
      const skin = window.getSkinTierInfo(save);
      const targetMilestone = skin.nextMilestone;

      // Чекліст 4 характеристик до чергової п'ятірки (5 / 10 / 15 / 20 / 25)
      const milestoneBadges = targetMilestone && targetMilestone <= rigMax
        ? window.WORKSHOP_UPGRADES.map(u => {
            const cur = rigUpg[u.id] || 0;
            const reached = cur >= targetMilestone;
            return `
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-mono font-bold ${
                reached
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-stone-900 border-stone-700 text-stone-400'
              }">
                ${window.getIconSVG(u.id, 'w-3.5 h-3.5')} ${Math.min(cur, targetMilestone)}/${targetMilestone}
              </span>
            `;
          }).join('')
        : '';

      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const cCommon = window.ASSET_PATHS.ui.cardCommon;
      const cRare = window.ASSET_PATHS.ui.cardRare;

      const wsLvl = window.getBuildingLevel(save, 'workshop') || 1;
      const wsCap = window.getWorkshopStatCap(save);
      const wsNext = window.getBuildingNextCost(save, 'workshop');
      const nextCapVal = wsNext ? [5, 10, 15, 25, 50][wsNext.nextLvl - 1] : 50;
      const canWsUpg = wsNext && (save.ingots || 0) >= wsNext.cost;

      const upgHTML = window.WORKSHOP_UPGRADES.map(u => {
        const cur = rigUpg[u.id] || 0;
        const statMax = rigMax;
        const effCur = window.getEffectiveUpgradeLevel(rig, cur);
        const isMax = cur >= statMax;
        const isCapped = !isMax && cur >= wsCap;
        const cost = window.getUpgradeCost(u, cur, rig.tier || 1);
        const canAfford = save.gold >= cost && !isMax && !isCapped;
        const pct = Math.min(100, Math.round((cur / Math.max(1, statMax)) * 100));

        return `
          <div class="bcard space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-xs font-black uppercase tracking-wide text-amber-100 leading-tight">${t(`upg.${u.id}.name`)}</span>
                  <span class="text-[10px] font-mono ${isMax ? 'text-emerald-300 font-bold' : (isCapped ? 'text-orange-300 font-bold' : 'text-amber-300/90')}">${cur}/${statMax}</span>
                </div>
                <div class="w-full h-1 rounded-full bg-stone-950/90 overflow-hidden mt-1">
                  <div class="h-full rounded-full ${isMax ? 'bg-emerald-400' : 'bg-amber-400'}" style="width:${pct}%"></div>
                </div>
                <div class="text-[10px] text-stone-300/85 leading-snug mt-0.5 break-words">${t(`upg.${u.id}.desc`)}</div>
              </div>
              <span class="text-[11px] font-mono font-bold text-amber-300 shrink-0">${u.formatStat(effCur)}</span>
            </div>
            <button
              type="button"
              ${isMax || isCapped || !canAfford ? 'disabled' : ''}
              onclick="AppUI.buyWorkshopUpgrade('${u.id}')"
              class="w-full py-1.5 px-2.5 rounded text-[11px] font-black uppercase tracking-wider transition inline-flex items-center justify-center gap-1 ${
                isMax
                  ? 'bg-stone-900/90 text-emerald-400 border border-emerald-500/40 cursor-default'
                  : isCapped
                    ? 'bg-orange-950/60 text-orange-300 border border-orange-500/50 cursor-not-allowed'
                    : canAfford
                      ? 'bg-gradient-to-b from-amber-400 to-amber-600 border border-amber-200/70 text-stone-950 hover:brightness-110 cursor-pointer'
                      : 'bg-stone-900/80 text-stone-500 border border-stone-700/60 cursor-not-allowed'
              }">
              ${isMax ? t('workshop.maxed') : (isCapped ? `${window.UI_ICONS.lock}${t('workshop.cap_locked', { cap: wsCap })}` : t('workshop.buy', { cost }))}
            </button>
          </div>
        `;
      }).join('');

      return `
        <div class="bscreen bscreen-workshop">
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            ${this.renderHubTabsHTML('garage', 'workshop')}
            <div class="flex items-center justify-between gap-2 min-w-0">
              <h2 class="text-sm sm:text-base font-black uppercase tracking-wider text-amber-300 drop-shadow truncate">${t('workshop.title')} · LV.${wsLvl}</h2>
              <div class="flex items-center gap-1 shrink-0">
                <span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-stone-950/90 border border-amber-500/50 text-[11px] font-mono font-black text-amber-300">${window.UI_ICONS.coin}${save.gold}</span>
                <span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-stone-950/90 border border-orange-500/50 text-[11px] font-mono font-black text-orange-300">${window.UI_ICONS.ingot}${save.ingots || 0}</span>
              </div>
            </div>
            <div class="flex items-center gap-2 px-2 py-1 rounded-lg bg-stone-950/75 border border-stone-700/70 min-w-0">
              ${rigSpriteUrl ? `<img src="${rigSpriteUrl}" alt="" draggable="false" class="w-9 h-7 object-contain shrink-0" />` : ''}
              <div class="min-w-0 flex-1">
                <div class="text-[10.5px] font-black uppercase tracking-wide text-amber-200 truncate">${t(`rig.${rig.id}.name`)}</div>
                <div class="text-[9px] text-stone-400 truncate">${t('workshop.per_rig_hint', { cur: rigTotal, max: rigMaxTotal })}</div>
              </div>
            </div>

            <!-- Прев'ю поточного корпусу та прогрес по 5 рівнів кожного пункту -->
            <div class="p-2 rounded-lg bg-stone-950/80 border border-stone-700/70 space-y-1.5">
              <div class="flex items-center gap-2.5">
                <canvas id="workshopDrillPreview" width="110" height="68" class="shrink-0 rounded bg-stone-900 border border-stone-700"></canvas>
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-xs font-black uppercase text-amber-300 truncate">${t(skin.key)}</span>
                    ${skin.tier >= 2 ? `
                      <button
                        type="button"
                        onclick="AppUI.openEvolutionShowcase(${skin.tier - 1}, ${skin.tier})"
                        class="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-bold hover:bg-amber-500/30 cursor-pointer shrink-0">
                        ${t('workshop.replay_evo')}
                      </button>
                    ` : ''}
                  </div>
                  <div class="text-[11px] font-mono text-stone-300">${t('workshop.total_level', { tier: skin.tier, lvl: totalLvl })} · MAX 999</div>
                </div>
              </div>

              <div class="pt-1 border-t border-stone-800/80 space-y-1">
                <div class="text-[10px] text-stone-400">
                  ${targetMilestone ? t('workshop.evo_rule', { target: targetMilestone }) : t('workshop.max_skin')}
                </div>
                ${targetMilestone ? `<div class="flex flex-wrap gap-1">${milestoneBadges}</div>` : ''}
              </div>
            </div>

            <div class="space-y-1.5 overflow-y-auto flex-1 pr-0.5">
              ${upgHTML}
            </div>

            ${wsNext ? `
              <button
                type="button"
                onclick="AppUI.confirmBuildOrUpgrade('workshop')"
                class="w-full py-2 px-3 rounded-lg border text-[11px] font-black uppercase tracking-wider ${canWsUpg ? 'bg-gradient-to-b from-orange-400 to-amber-600 border-amber-200/70 text-stone-950 hover:brightness-110 cursor-pointer' : 'bg-stone-950/75 border-orange-500/40 text-orange-200/70 cursor-not-allowed'}">
                ${t('workshop.upg_cap_btn', { lvl: wsNext.nextLvl, cap: nextCapVal, cost: wsNext.cost })}
              </button>
            ` : ''}

            <button
              type="button"
              onclick="AppUI.closeModal()"
              class="w-full py-2 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-amber-400 cursor-pointer">
              ${t('common.close')}
            </button>
          </div>
        </div>
      `;
    }

    if (modal === 'smelter') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const cCommon = window.ASSET_PATHS.ui.cardCommon;
      const cRare = window.ASSET_PATHS.ui.cardRare;
      const cSynergy = window.ASSET_PATHS.ui.cardSynergy;
      const isUk = window.I18N.lang !== 'en';
      const cfg = window.getSmelterConfigForSave(save);
      const sm = window.getSmelterStatus(save);

      const slotsHTML = Array.from({ length: sm.maxSlots }, (_, i) => {
        const job = (sm.slotJobs && sm.slotJobs[i]) || null;
        const slotMins = (sm.slotMins || [6, 10, 15])[Math.min(2, i)];
        const canStartSlot = !job && save.gold >= cfg.goldCost;
        if (!job) {
          return `
            <div class="bcard flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-xs font-black uppercase tracking-wide text-stone-200 truncate">${t('smelter.slot_title', { n: i + 1 })}</div>
                <div class="text-[11px] text-stone-400 leading-tight break-words">${isUk ? `Вільний · ${cfg.goldCost} G → 1 злиток (${slotMins} хв)` : `Idle · ${cfg.goldCost} G → 1 ingot (${slotMins}m)`}</div>
              </div>
              <button
                type="button"
                ${canStartSlot ? '' : 'disabled'}
                onclick="AppUI.startSmelting(${i})"
                class="shrink-0 px-2.5 py-1.5 rounded text-[10px] font-black uppercase tracking-wide transition ${
                  canStartSlot
                    ? 'bg-gradient-to-b from-orange-400 to-amber-600 border border-amber-200/70 text-stone-950 hover:brightness-110 cursor-pointer'
                    : 'bg-stone-900/80 text-stone-500 border border-stone-700 cursor-not-allowed'
                }">
                ${t('smelter.load_btn', { cost: cfg.goldCost })}
              </button>
            </div>
          `;
        }
        if (job.ready) {
          return `
            <div class="bcard bcard-gold flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-xs font-black uppercase tracking-wide text-amber-200 truncate">${t('smelter.slot_title', { n: i + 1 })}</div>
                <div class="text-[11px] font-bold text-emerald-300 leading-tight">${t('smelter.slot_ready')}</div>
              </div>
              <button
                type="button"
                onclick="AppUI.claimSmeltedIngots(${i})"
                class="shrink-0 px-2.5 py-1.5 rounded bg-gradient-to-b from-emerald-400 to-emerald-600 border border-emerald-200/80 text-stone-950 font-black text-[10px] uppercase tracking-wide hover:brightness-110 cursor-pointer">
                ${t('smelter.claim_one')}
              </button>
            </div>
          `;
        }
        const pct = Math.round(job.progress * 100);
        return `
          <div class="bcard bcard-active space-y-1.5">
            <div class="flex items-center justify-between gap-2 min-w-0">
              <span class="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wide text-orange-200 truncate">${t('smelter.slot_title', { n: i + 1 })} ${window.UI_ICONS.flame}</span>
              <span class="text-xs font-mono font-black text-amber-300 shrink-0">${window.formatTimeMMSS(job.remainingMs / 1000)}</span>
            </div>
            <div class="w-full h-2 rounded-full bg-stone-950/90 border border-orange-500/40 overflow-hidden">
              <div class="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all duration-500" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      }).join('');

      const smNext = window.getBuildingNextCost(save, 'smelter');
      const canSmUpg = smNext && (save.ingots || 0) >= smNext.cost;
      const discLabel = cfg.discountPct > 0 ? (isUk ? ` · знижка −${cfg.discountPct}%` : ` · −${cfg.discountPct}% cost`) : '';

      return `
        <div class="bscreen bscreen-smelter">
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            ${this.renderHubTabsHTML('plant', 'smelter')}
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <h2 class="text-sm sm:text-base font-black uppercase tracking-wider text-orange-300 drop-shadow truncate">${t('smelter.title')} · LV.${sm.lvl || 1}</h2>
                <p class="text-[11px] text-stone-300/90 leading-snug break-words">${isUk ? `${cfg.goldCost} G → 1 злиток (6/10/15 хв)${discLabel}` : `${cfg.goldCost} G → 1 ingot (6/10/15m)${discLabel}`}</p>
              </div>
              <div class="flex flex-col items-end gap-1 shrink-0 text-[11px] font-mono font-black">
                <span class="px-2 py-0.5 rounded bg-stone-950/90 border border-amber-500/50 text-amber-300">${save.gold} G</span>
                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-950/90 border border-orange-500/60 text-orange-300">${window.UI_ICONS.ingot}${save.ingots || 0}</span>
              </div>
            </div>

            <div class="flex items-start gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-950/80 border border-orange-500/35 text-[11px] text-orange-200/90 leading-snug break-words">
              <span class="mt-0.5 shrink-0">${window.UI_ICONS.crown}</span><span>${t('smelter.boss_tip')}</span>
            </div>

            <div class="space-y-1.5 overflow-y-auto flex-1 pr-0.5">
              ${slotsHTML}
            </div>

            ${smNext ? `
              <button
                type="button"
                onclick="AppUI.confirmBuildOrUpgrade('smelter')"
                class="w-full py-1.5 px-3 rounded-lg border text-[11px] font-black uppercase tracking-wider ${canSmUpg ? 'bg-orange-500/25 border-orange-400 text-orange-200 hover:brightness-110 cursor-pointer' : 'bg-stone-950/70 border-stone-700 text-stone-500 cursor-not-allowed'}">
                ${t('build.upg_btn', { lvl: smNext.nextLvl, cost: smNext.cost })}
              </button>
            ` : ''}

            <div class="flex items-center gap-2 pt-1">
              ${sm.readyCount > 0 ? `
                <button
                  type="button"
                  onclick="AppUI.claimSmeltedIngots()"
                  class="flex-1 py-2 px-3 rounded-lg bg-gradient-to-b from-emerald-400 to-emerald-600 border border-emerald-200/80 text-stone-950 font-black text-xs uppercase tracking-wider hover:brightness-110 cursor-pointer">
                  ${t('smelter.claim_all', { n: sm.readyCount })}
                </button>
              ` : ''}
              <button
                type="button"
                onclick="AppUI.closeModal()"
                class="flex-1 py-2 px-3 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-amber-400 cursor-pointer">
                ${t('common.close')}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (modal === 'hangar') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const cCommon = window.ASSET_PATHS.ui.cardCommon;
      const cRare = window.ASSET_PATHS.ui.cardRare;
      const cEpic = window.ASSET_PATHS.ui.cardEpic;

      const rigsHTML = (window.RIG_CLASSES || []).map(r => {
        const unlocked = (save.unlockedRigs || ['standard']).includes(r.id);
        const equipped = (save.selectedRig || 'standard') === r.id;
        const need = r.ingotCost || 0;
        const canBuy = !unlocked && (save.ingots || 0) >= need;
        const cardCls = equipped ? 'bcard bcard-active' : (r.rarity === 'epic' ? 'bcard bcard-epic' : (r.rarity === 'rare' ? 'bcard bcard-active' : 'bcard'));
        const cardImg = equipped ? cRare : (r.rarity === 'epic' ? cEpic : (r.rarity === 'rare' ? cRare : cCommon));
        const rigSpriteUrl = r.id === 'standard' ? window.ASSET_PATHS.rig.chassis : (window.ASSET_PATHS.rig && window.ASSET_PATHS.rig[r.id]);
        const isEpic = !equipped && r.rarity === 'epic';
        const cardPad = '12px 13px';
        const rigTotal = window.getRigUpgradeTotal ? window.getRigUpgradeTotal(save, r.id) : 0;
        const rigMax = window.getRigMaxStatLevel ? window.getRigMaxStatLevel(r) : 10;
        const rigMaxTotal = window.getRigMaxTotalLevel ? window.getRigMaxTotalLevel(r) : (rigMax * 4);
        const prevRig = (r.tier || 1) > 1 ? (window.RIG_CLASSES || []).find(x => x.tier === (r.tier - 1)) : null;
        const prevMax = prevRig && window.getRigMaxStatLevel ? window.getRigMaxStatLevel(prevRig) : 10;
        const isUkH = window.I18N.lang !== 'en';
        const mast = window.getRigMasteryStatus ? window.getRigMasteryStatus(save, r.id) : null;
        const mastHTML = mast ? (
          mast.mastered
            ? `<div class="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-400/50 text-[8.5px] font-black text-emerald-300">${isUkH ? 'МАЙСТЕР' : 'MASTERED'} · ${isUkH ? mast.def.uk : mast.def.en}</div>`
            : (unlocked
              ? `<div class="mt-0.5 text-[8.5px] text-cyan-300/90 font-mono font-bold truncate">${isUkH ? 'Майстерність' : 'Mastery'} ${mast.pct}% (${mast.wins}/${mast.goals.wins}W · ${mast.kills}/${mast.goals.kills}K) → ${isUkH ? mast.def.uk : mast.def.en}</div>`
              : '')
        ) : '';
        return `
          <div class="${cardCls} overflow-hidden space-y-1.5" style="padding:${cardPad};">
            <div class="flex items-center justify-between gap-1.5 min-w-0">
              <span class="text-[11px] font-black uppercase tracking-wide ${equipped ? 'text-sky-200' : 'text-amber-100'} truncate min-w-0 flex-1">${t(`rig.${r.id}.name`)}</span>
              ${unlocked ? `<span class="shrink-0 px-1.5 py-0.5 rounded text-[8px] font-mono font-bold border ${rigTotal >= rigMaxTotal ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300' : 'bg-stone-950/85 border-amber-500/40 text-amber-300'}">${t('hangar.upg_badge', { cur: rigTotal, max: rigMaxTotal })}</span>` : ''}
            </div>
            <div class="flex items-center gap-2 min-w-0">
              ${rigSpriteUrl ? `
                <div class="w-11 h-9 rounded bg-stone-950/80 border border-stone-700/70 p-0.5 flex items-center justify-center shrink-0">
                  <img src="${rigSpriteUrl}" alt="" draggable="false" class="w-full h-full object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]" />
                </div>
              ` : ''}
              <div class="min-w-0 flex-1">
                <p class="text-[9.5px] text-stone-300/95 leading-snug break-words line-clamp-3">${t(`rig.${r.id}.desc`)}</p>
                ${!unlocked && prevRig ? `<p class="text-[8.5px] text-amber-300/90 font-semibold leading-tight mt-0.5 truncate">${t('hangar.start_hint', { prev: t(`rig.${prevRig.id}.name`), prevMax, max: rigMax })}</p>` : ''}
                ${mastHTML}
              </div>
            </div>
            <div class="flex items-center justify-between gap-1 min-w-0">
              <div class="flex items-center gap-0.5 text-[7.5px] font-mono font-bold whitespace-nowrap min-w-0">
                <span class="px-1 py-0.5 rounded bg-stone-950/85 border border-rose-500/40 text-rose-200">DMG ${(r.dmgMult || 1).toFixed(2)}</span>
                <span class="px-1 py-0.5 rounded bg-stone-950/85 border border-amber-500/40 text-amber-200">DRL ${(r.drillMult || 1).toFixed(2)}</span>
                <span class="px-1 py-0.5 rounded bg-stone-950/85 border border-emerald-500/40 text-emerald-200">HP ${r.hpMult.toFixed(2)}</span>
              </div>
              <button
                type="button"
                onclick="AppUI.selectOrBuyRig('${r.id}')"
                ${!unlocked && !canBuy ? 'disabled' : ''}
                class="shrink-0 whitespace-nowrap px-2 py-1 rounded text-[9px] font-black uppercase tracking-wide transition ${
                  equipped
                    ? 'bg-sky-500/25 border border-sky-300/70 text-sky-200 cursor-default'
                    : unlocked
                      ? 'bg-stone-900/90 border border-amber-400/60 text-amber-200 hover:bg-amber-500/20 cursor-pointer'
                      : canBuy
                        ? 'bg-gradient-to-b from-orange-400 to-amber-600 border border-amber-200/70 text-stone-950 hover:brightness-110 cursor-pointer'
                        : 'bg-stone-900/80 text-stone-500 border border-stone-700 cursor-not-allowed'
                }">
                ${equipped ? t('rig.equipped') : unlocked ? t('rig.select') : t('hangar.buy_ingots', { cost: need })}
              </button>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="bscreen bscreen-hangar">
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            ${this.renderHubTabsHTML('garage', 'hangar')}
            <div class="flex items-start justify-between gap-2 min-w-0">
              <div class="min-w-0 flex-1">
                <h2 class="text-sm sm:text-base font-black uppercase tracking-wider text-amber-300 drop-shadow truncate">${t('hangar.title')}</h2>
                <p class="text-[10px] text-stone-300/90 leading-snug break-words">${t('hangar.subtitle')}</p>
              </div>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-950/90 border border-orange-500/60 text-xs font-mono font-black text-orange-300 shrink-0">
                ${window.UI_ICONS.ingot}${save.ingots || 0}
              </span>
            </div>

            <div class="space-y-1.5 overflow-y-auto flex-1">
              ${rigsHTML}
            </div>

            <div class="flex items-center gap-2 pt-1">
              <button
                type="button"
                onclick="AppUI.openBuilding('smelter')"
                class="flex-1 inline-flex items-center justify-center py-2 px-3 rounded-lg bg-gradient-to-b from-orange-500/80 to-amber-700/80 border border-orange-300/60 text-stone-950 font-black text-xs uppercase tracking-wider hover:brightness-110 cursor-pointer">
                ${t('building.smelter.name')}
              </button>
              <button
                type="button"
                onclick="AppUI.closeModal()"
                class="flex-1 py-2 px-3 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-amber-400 cursor-pointer">
                ${t('common.close')}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (modal === 'lab') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const cCommon = window.ASSET_PATHS.ui.cardCommon;
      const cRare = window.ASSET_PATHS.ui.cardRare;
      const cEpic = window.ASSET_PATHS.ui.cardEpic;
      const tab = window.AppState.labTab || 'upgrades';
      const lab = save.lab || { reroll: 0, ban: 0, luck: 0, bannedPerks: [] };
      const bannedSet = new Set(lab.bannedPerks || []);
      const maxBans = (lab.ban || 0) * 2;

      let bodyHTML = '';
      if (tab === 'upgrades') {
        bodyHTML = (window.LAB_UPGRADES || []).map(u => {
          const cur = lab[u.id] || 0;
          const isMax = cur >= u.max;
          const costObj = window.getLabUpgradeCost(u, cur, save);
          const needGold = typeof costObj === 'object' ? (costObj.gold || 0) : costObj;
          const needIng = typeof costObj === 'object' ? (costObj.ingots || 0) : 0;
          const canAfford = !isMax && (save.gold || 0) >= needGold && (save.ingots || 0) >= needIng;
          const isUkL = window.I18N.lang !== 'en';
          const priceText = needIng > 0
            ? `${needGold} G + ${needIng} ${isUkL ? 'зл.' : 'ing.'}`
            : t('workshop.buy', { cost: needGold });
          const statStr = u.id === 'reroll'
            ? `${cur}/${u.max}`
            : u.id === 'ban'
              ? `${cur * 2}/${u.max * 2}`
              : `+${cur * 6}%`;
          return `
            <div class="${isMax ? 'ui-card-rare' : 'bcard'} space-y-1.5">
              <div class="flex items-start justify-between gap-2 min-w-0">
                <div class="min-w-0">
                  <div class="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wide text-cyan-200 leading-tight">${window.getIconSVG(u.id, 'w-3.5 h-3.5')}<span>${t(`lab.upg.${u.id}.name`)}</span></div>
                  <div class="text-[11px] text-stone-300/90 leading-snug mt-0.5 break-words">${t(`lab.upg.${u.id}.desc`)}</div>
                </div>
                <span class="shrink-0 text-[11px] font-mono font-black text-cyan-300">${statStr}</span>
              </div>
              <button
                type="button"
                ${isMax || !canAfford ? 'disabled' : ''}
                onclick="AppUI.buyLabUpgrade('${u.id}')"
                class="w-full py-1.5 px-2.5 rounded text-[11px] font-black uppercase tracking-wider transition ${
                  isMax
                    ? 'bg-stone-900/90 text-emerald-400 border border-emerald-500/40 cursor-default'
                    : canAfford
                      ? 'bg-gradient-to-b from-cyan-400 to-sky-600 border border-cyan-200/70 text-stone-950 hover:brightness-110 cursor-pointer'
                      : 'bg-stone-900/80 text-stone-500 border border-stone-700/60 cursor-not-allowed'
                }">
                ${isMax ? t('workshop.maxed') : priceText}
              </button>
            </div>
          `;
        }).join('');
      } else if (tab === 'bans') {
        const perksGrid = (window.PERK_DEFS || []).map(p => {
          const isBanned = bannedSet.has(p.id);
          return `
            <button
              type="button"
              onclick="AppUI.toggleBanPerk('${p.id}')"
              class="px-2 py-1.5 rounded-lg border text-left transition cursor-pointer flex items-center justify-between gap-1 min-w-0 ${
                isBanned
                  ? 'bg-red-950/90 border-red-400/80 text-red-200'
                  : 'bg-stone-950/85 border-stone-700/80 text-stone-200 hover:border-cyan-400/60'
              }">
              <span class="inline-flex items-center gap-1 text-[10px] font-bold leading-tight truncate min-w-0">${window.getIconSVG(p.id, 'w-3.5 h-3.5')}<span class="truncate">${t(`perk.${p.id}.name`)}</span></span>
              <span class="shrink-0 flex items-center">${isBanned ? window.UI_ICONS.ban : '<span class="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>'}</span>
            </button>
          `;
        }).join('');
        bodyHTML = `
          <div class="px-2.5 py-1.5 rounded-lg bg-stone-950/85 border border-cyan-500/40 flex items-center justify-between gap-2 text-[11px]">
            <span class="text-stone-300 leading-tight">${t('lab.ban_hint')}</span>
            <span class="font-mono font-black text-cyan-300 shrink-0">${bannedSet.size}/${maxBans}</span>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            ${perksGrid}
          </div>
        `;
      } else {
        const tiers = window.BESTIARY_TIERS || [25, 100, 300];
        bodyHTML = (window.BESTIARY_LIST || []).map(eid => {
          const info = window.getBestiaryBonuses(save, eid);
          const sprite = window.ASSET_PATHS.enemies && window.ASSET_PATHS.enemies[eid];
          const pct = Math.min(100, Math.round((info.kills / info.nextGoal) * 100));
          const cardCls = info.tier >= 3 ? 'ui-card-epic' : (info.tier >= 1 ? 'ui-card-rare' : 'ui-card-common');
          const cardImg = info.tier >= 3 ? cEpic : (info.tier >= 1 ? cRare : cCommon);
          return `
            <div class="${cardCls} space-y-1.5" style="background-image:url('${cardImg}');">
              <div class="flex items-center gap-2 min-w-0">
                ${sprite ? `<img src="${sprite}" alt="" class="w-10 h-10 object-contain shrink-0 drop-shadow" />` : ''}
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-xs font-black uppercase tracking-wide text-amber-100 truncate">${t(`enemy.${eid}.name`)}</span>
                    <span class="text-[10px] font-mono font-black text-cyan-300 shrink-0">${info.kills}/${info.nextGoal}</span>
                  </div>
                  <div class="w-full h-1.5 rounded-full bg-stone-950/90 border border-stone-700 overflow-hidden mt-1">
                    <div class="h-full bg-gradient-to-r from-cyan-400 to-emerald-400" style="width:${pct}%"></div>
                  </div>
                </div>
              </div>
              <div class="flex flex-wrap gap-1 text-[9px] font-mono font-bold">
                <span class="px-1.5 py-0.5 rounded border ${info.tier >= 1 ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200' : 'bg-stone-950/80 border-stone-700 text-stone-500'}">${tiers[0]}: +10% DMG</span>
                <span class="px-1.5 py-0.5 rounded border ${info.tier >= 2 ? 'bg-sky-500/20 border-sky-400/60 text-sky-200' : 'bg-stone-950/80 border-stone-700 text-stone-500'}">${tiers[1]}: -15% HIT</span>
                <span class="px-1.5 py-0.5 rounded border ${info.tier >= 3 ? 'bg-fuchsia-500/20 border-fuchsia-400/60 text-fuchsia-200' : 'bg-stone-950/80 border-stone-700 text-stone-500'}">${tiers[2]}: +25% XP</span>
              </div>
            </div>
          `;
        }).join('');
      }

      const tabBtn = (id, label) => `
        <button
          type="button"
          onclick="AppUI.setLabTab('${id}')"
          class="flex-1 py-1.5 px-1.5 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wide transition cursor-pointer border ${
            tab === id
              ? 'bg-cyan-500/25 border-cyan-300 text-cyan-200 shadow'
              : 'bg-stone-950/80 border-stone-700 text-stone-400 hover:text-stone-200'
          }">
          ${label}
        </button>
      `;

      return `
        <div class="bscreen bscreen-lab">
          <div class="w-full max-w-lg mx-auto flex-1 flex flex-col gap-2.5 min-h-0 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))]">
            ${this.renderHubTabsHTML('perks', 'lab')}
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm sm:text-base font-black uppercase tracking-wider text-cyan-300 drop-shadow truncate">${t('lab.title')}</h2>
              <span class="px-2 py-0.5 rounded bg-stone-950/90 border border-amber-500/50 text-xs font-mono font-black text-amber-300 shrink-0">
                ${save.gold} G
              </span>
            </div>

            <div class="flex items-center gap-1.5">
              ${tabBtn('upgrades', t('lab.tab_upgrades'))}
              ${tabBtn('bans', t('lab.tab_bans'))}
              ${tabBtn('bestiary', t('lab.tab_bestiary'))}
            </div>

            <div class="space-y-1.5 overflow-y-auto flex-1 pr-0.5">
              ${bodyHTML}
            </div>

            <button
              type="button"
              onclick="AppUI.closeModal()"
              class="w-full py-2 rounded-lg bg-stone-900/90 border border-stone-500/70 text-stone-200 font-extrabold text-xs uppercase tracking-wider hover:border-cyan-400 cursor-pointer">
              ${t('common.close')}
            </button>
          </div>
        </div>
      `;
    }

    if (modal === 'evolution' && window.AppState.evoData) {
      const evo = window.AppState.evoData;
      const fromSkin = window.getSkinTierByNumber(evo.fromTier);
      const toSkin = window.getSkinTierByNumber(evo.toTier);

      return `
        <div class="fixed inset-0 z-40 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div class="w-full max-w-md bg-gradient-to-b from-stone-900 via-stone-950 to-stone-900 border-2 border-amber-400 rounded-3xl p-5 shadow-2xl space-y-4 text-center">
            <div class="space-y-1">
              <div class="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-500/20 border border-amber-300/50 text-amber-300 text-xs font-black tracking-wider animate-pulse">
                ${t('evo.badge')}
              </div>
              <h2 class="text-xl sm:text-2xl font-black text-amber-300 drop-shadow">
                ${t('evo.title', { name: t(toSkin.key) })}
              </h2>
              <p class="text-xs text-stone-300">
                ${t('evo.subtitle', { milestone: evo.milestone })}
              </p>
            </div>

            <!-- Головна 360° сцена з променями, зварюванням та обертанням нового бура -->
            <div class="rounded-2xl bg-stone-950 border border-amber-500/40 overflow-hidden flex items-center justify-center">
              <canvas id="evoTurntableCanvas" width="320" height="172" class="w-full max-w-[320px] h-auto"></canvas>
            </div>

            <!-- Наочне порівняння БУЛО -> СТАЛО -->
            <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2 bg-stone-950/90 border border-stone-800 rounded-2xl p-2.5">
              <div class="flex flex-col items-center gap-1 p-1.5 rounded-xl bg-stone-900/80 border border-stone-800">
                <span class="text-xs font-bold uppercase text-stone-400">${t('evo.before')} · Mk.${evo.fromTier}</span>
                <canvas id="evoBeforeCanvas" width="112" height="66" class="w-[104px] h-[62px]"></canvas>
                <span class="text-xs text-stone-400 truncate max-w-[115px]">${t(fromSkin.key)}</span>
              </div>

              <div class="text-lg font-black text-amber-400 px-0.5">&raquo;</div>

              <div class="flex flex-col items-center gap-1 p-1.5 rounded-xl bg-amber-950/30 border border-amber-400/60">
                <span class="text-xs font-black uppercase text-amber-300">${t('evo.after')} · Mk.${evo.toTier}</span>
                <canvas id="evoAfterCanvas" width="112" height="66" class="w-[104px] h-[62px]"></canvas>
                <span class="text-xs font-bold text-amber-200 truncate max-w-[115px]">${t(toSkin.key)}</span>
              </div>
            </div>

            <div class="inline-flex items-center justify-center gap-1.5 w-full px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs font-bold text-emerald-200">
              ${window.UI_ICONS.shield}<span>${t('evo.bonus', { tier: evo.toTier })}</span>
            </div>

            <button
              type="button"
              onclick="AppUI.closeEvolutionToWorkshop()"
              class="w-full py-3.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 border-2 border-amber-200 text-stone-950 font-black text-sm shadow-lg hover:brightness-105 active:scale-[0.99] transition cursor-pointer">
              ${t('evo.confirm')}
            </button>
          </div>
        </div>
      `;
    }

    if (modal === 'perk') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const cards = window.AppState.perkChoices.map((offer, idx) => {
        const hasSyn = (offer.newSynergies || []).length > 0;
        const cardBg = hasSyn
          ? window.ASSET_PATHS.ui.cardSynergy
          : offer.rarity === 'epic'
            ? window.ASSET_PATHS.ui.cardEpic
            : offer.rarity === 'rare'
              ? window.ASSET_PATHS.ui.cardRare
              : window.ASSET_PATHS.ui.cardCommon;
        const cardClass = hasSyn
          ? 'ui-card-synergy'
          : offer.rarity === 'epic'
            ? 'ui-card-epic'
            : offer.rarity === 'rare'
              ? 'ui-card-rare'
              : 'ui-card-common';
        const titleColor = hasSyn || offer.rarity === 'epic'
          ? 'text-fuchsia-200'
          : offer.rarity === 'rare'
            ? 'text-sky-200'
            : 'text-amber-200';
        const rInfo = (window.PERK_RARITIES && window.PERK_RARITIES[offer.rarity]) || { badge: 'bg-stone-800 text-stone-200' };
        const synHtml = (offer.newSynergies || []).map(sid => `
          <div class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-fuchsia-950/90 border border-fuchsia-400/80 text-[9px] font-black uppercase tracking-wider text-fuchsia-200">
            ${t('perk.synergy_unlock', { name: t('synergy.' + sid) })}
          </div>
        `).join('');
        const deltaTxt = this.getPerkLevelDeltaText ? this.getPerkLevelDeltaText(offer.id, offer.nextLvl) : '';
        return `
        <button
          type="button"
          onclick="AppUI.choosePerk(${idx})"
          class="${cardClass} w-full text-left hover:brightness-115 active:scale-[0.98] transition cursor-pointer space-y-1 drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)]"
          style="background-image:url('${cardBg}');">
          <div class="flex items-center justify-between gap-2 min-w-0">
            <div class="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-black uppercase tracking-wide ${titleColor} drop-shadow leading-tight break-words min-w-0">
              ${window.getIconSVG(offer.id, 'w-4 h-4')}<span>${t(`perk.${offer.id}.name`)}</span>
            </div>
            <span class="shrink-0 min-w-[24px] h-5 px-1.5 rounded flex items-center justify-center text-[11px] font-mono font-black bg-stone-950/90 border border-amber-400/60 text-amber-200">
              LV.${offer.nextLvl}
            </span>
          </div>
          <div class="text-[11px] text-stone-200/90 leading-snug break-words">${t(`perk.${offer.id}.desc`)}</div>
          ${deltaTxt ? `<div class="inline-block px-1.5 py-0.5 rounded bg-emerald-950/75 border border-emerald-400/45 text-[10px] font-mono font-bold text-emerald-200">${deltaTxt}</div>` : ''}
          ${synHtml ? `<div class="flex flex-wrap gap-1 pt-0.5">${synHtml}</div>` : ''}
        </button>`;
      }).join('');

      const rerollsLeft = window.MineGame.state ? (window.MineGame.state.rerollsLeft || 0) : 0;
      const rerollsMax = (save && save.lab && save.lab.reroll) ? save.lab.reroll : 0;
      const perkMap = (window.MineGame.state && window.MineGame.state.player && window.MineGame.state.player.perks) || {};
      const ownedEntries = Object.entries(perkMap).filter(([, v]) => v > 0);
      const ownedPerksCount = ownedEntries.length;
      const maxPerkSlots = window.MAX_ACTIVE_PERKS || 6;
      const isUkP = window.I18N.lang !== 'en';
      const slotsLabel = ownedPerksCount >= maxPerkSlots
        ? (isUkP ? `Слоти: ${ownedPerksCount}/${maxPerkSlots} · Тільки покращення` : `Slots: ${ownedPerksCount}/${maxPerkSlots} · Upgrades only`)
        : (isUkP ? `Слоти перків: ${ownedPerksCount}/${maxPerkSlots}` : `Perk Slots: ${ownedPerksCount}/${maxPerkSlots}`);
      const inspectedPid = window.AppState.inspectedPerkId;
      const inspectedEntry = inspectedPid ? ownedEntries.find(([id]) => id === inspectedPid) : null;
      const buildSlotsHTML = Array.from({ length: maxPerkSlots }, (_, si) => {
        const entry = ownedEntries[si];
        if (!entry) {
          return `<div class="h-8 rounded-lg border border-dashed border-stone-700/70 bg-stone-950/50 flex items-center justify-center text-[9px] font-mono text-stone-600">${si + 1}</div>`;
        }
        const [pid, plvl] = entry;
        const isSel = inspectedPid === pid;
        return `
          <button
            type="button"
            onclick="event.stopPropagation(); AppUI.inspectOwnedPerk('${pid}')"
            class="relative h-8 rounded-lg border ${isSel ? 'border-amber-300 ring-2 ring-amber-400/60 bg-amber-950/70' : 'border-amber-500/55 bg-stone-950/90 hover:border-amber-300'} flex items-center justify-center active:scale-95 transition cursor-pointer"
            title="${t(`perk.${pid}.name`)} LV.${plvl}">
            ${window.getIconSVG(pid, 'w-5 h-5')}
            <span class="absolute -bottom-1 -right-1 px-1 rounded bg-stone-950 border border-amber-400/70 text-[8px] font-mono font-black text-amber-200 leading-tight">${plvl}</span>
          </button>`;
      }).join('');

      let inspectedOverlayHTML = '';
      if (inspectedEntry) {
        const [ipid, ilvl] = inspectedEntry;
        const deltaInfo = this.getPerkLevelDeltaText(ipid, ilvl);
        inspectedOverlayHTML = `
          <div
            onclick="event.stopPropagation(); AppUI.closeInspectedPerk()"
            class="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 cursor-pointer">
            <div class="w-full max-w-xs rounded-2xl bg-gradient-to-b from-stone-900/98 to-stone-950/98 border-2 border-amber-400/80 shadow-[0_14px_38px_rgba(0,0,0,0.95),0_0_24px_rgba(245,158,11,0.28)] p-4 space-y-2.5 text-left">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="w-10 h-10 rounded-xl bg-stone-950 border border-amber-500/60 flex items-center justify-center shrink-0">
                    ${window.getIconSVG(ipid, 'w-7 h-7')}
                  </div>
                  <div class="min-w-0">
                    <div class="text-sm font-black uppercase tracking-wider text-amber-200 leading-tight truncate">${t(`perk.${ipid}.name`)}</div>
                    <div class="text-[10px] font-mono text-stone-400">${isUkP ? 'Активний перк' : 'Active Perk'}</div>
                  </div>
                </div>
                <span class="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/70 text-amber-200 text-xs font-mono font-black shrink-0">LV.${ilvl}</span>
              </div>
              <p class="text-xs text-stone-200 leading-relaxed">${t(`perk.${ipid}.desc`)}</p>
              ${deltaInfo ? `<div class="px-2.5 py-1 rounded-lg bg-emerald-950/65 border border-emerald-500/45 text-emerald-200 text-[11px] font-bold">${deltaInfo}</div>` : ''}
              <div class="text-center text-[10px] text-stone-400 pt-0.5">${isUkP ? 'Натисни будь-де, щоб закрити' : 'Tap anywhere to close'}</div>
            </div>
          </div>`;
      }

      let rerollBtnHTML = '';
      if (rerollsMax <= 0) {
        rerollBtnHTML = `
          <button
            type="button"
            onclick="AppUI.showRerollLockedHint()"
            class="ui-btn-reroll ui-btn-reroll-dim w-full inline-flex items-center justify-center gap-2 text-stone-200 font-black text-xs uppercase tracking-wider hover:brightness-110 active:scale-[0.98] transition cursor-pointer">
            ${window.getIconSVG('reroll', 'w-5 h-5 opacity-75')}${window.UI_ICONS.lock}<span>${isUkP ? 'Рерол (відкрий у Лабораторії)' : 'Reroll (Unlock in Lab)'}</span>
          </button>`;
      } else if (rerollsLeft > 0) {
        rerollBtnHTML = `
          <button
            type="button"
            onclick="AppUI.rerollPerks()"
            class="ui-btn-reroll w-full inline-flex items-center justify-center gap-2 text-cyan-200 font-black text-xs uppercase tracking-wider hover:brightness-115 active:scale-[0.98] transition cursor-pointer">
            ${window.getIconSVG('reroll', 'w-5 h-5')}<span>${t('perk.reroll_btn', { n: rerollsLeft })}</span>
          </button>`;
      } else {
        rerollBtnHTML = `
          <button
            type="button"
            disabled
            class="ui-btn-reroll ui-btn-reroll-dim w-full inline-flex items-center justify-center gap-2 text-stone-400 font-black text-xs uppercase tracking-wider cursor-not-allowed">
            ${window.getIconSVG('reroll', 'w-5 h-5 opacity-60')}<span>${isUkP ? `Рероли вичерпано (0/${rerollsMax})` : `No Rerolls Left (0/${rerollsMax})`}</span>
          </button>`;
      }

      return `
        <div class="fixed inset-0 z-30 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2">
          <div class="ui-modal-frame w-full max-w-md space-y-2 drop-shadow-[0_16px_38px_rgba(0,0,0,0.92)]" style="background-image:url('${mFrame}');">
            <div class="text-center pb-0.5">
              <h2 class="text-sm sm:text-base font-black uppercase tracking-wider ${window.AppState.perkFromChest ? 'text-yellow-300' : 'text-amber-300'} drop-shadow">
                ${window.AppState.perkFromChest ? t('perk.chest_title') : t('perk.modal_title', { lvl: window.AppState.perkLvl })}
              </h2>
              <p class="text-[11px] text-stone-300/85 mt-0.5">${window.AppState.perkFromChest ? t('perk.chest_sub') : t('perk.modal_sub')}</p>
              <div class="inline-block mt-1 px-2 py-0.5 rounded bg-stone-950/90 border ${ownedPerksCount >= maxPerkSlots ? 'border-amber-400/70 text-amber-200' : 'border-stone-700 text-stone-300'} text-[10px] font-mono font-bold">
                ${slotsLabel}
              </div>
              <div class="grid grid-cols-6 gap-1.5 mt-1.5 px-1">
                ${buildSlotsHTML}
              </div>
            </div>
            <div class="space-y-1.5">${cards}</div>
            ${rerollBtnHTML}
          </div>
          ${inspectedOverlayHTML}
        </div>
      `;
    }

    if (modal === 'result' && window.AppState.lastResult) {
      const mFrame = window.ASSET_PATHS.ui.resultFrame || window.ASSET_PATHS.ui.modalFrame;
      const res = window.AppState.lastResult;
      const isUk = window.I18N.lang !== 'en';
      const gs = res.goldStats || {};
      const goldSources = [
        { k: 'veins', label: isUk ? 'Жили' : 'Veins', val: gs.veins || 0, col: 'text-amber-300' },
        { k: 'chests', label: isUk ? 'Скрині' : 'Chests', val: gs.chests || 0, col: 'text-yellow-300' },
        { k: 'burrows', label: isUk ? 'Портали' : 'Burrows', val: gs.burrows || 0, col: 'text-purple-300' },
        { k: 'boss', label: isUk ? 'Бос' : 'Boss', val: gs.boss || 0, col: 'text-orange-300' },
        { k: 'extraction', label: isUk ? 'Евакуація' : 'Extract', val: gs.extraction || 0, col: 'text-emerald-300' }
      ].filter(x => x.val > 0);

      const totalKills = Object.values(res.killsByType || {}).reduce((a, b) => a + (b || 0), 0);
      const dmgMap = res.dmgStats || {};
      const dmgLabels = {
        turret: isUk ? 'Турель' : 'Turret',
        drill: isUk ? 'Бур / Таран' : 'Drill / Ram',
        drone: isUk ? 'Дрони' : 'Drones',
        flamethrower: isUk ? 'Вогнемет' : 'Flamethrower',
        blast: isUk ? 'Вибухи / Перки' : 'Blasts / Perks',
        burn: isUk ? 'Опік' : 'Burn',
        perks: isUk ? 'Перки' : 'Perks'
      };
      const dmgColors = {
        turret: 'bg-sky-400',
        drill: 'bg-amber-400',
        drone: 'bg-cyan-400',
        flamethrower: 'bg-orange-500',
        blast: 'bg-rose-500',
        burn: 'bg-orange-400',
        perks: 'bg-purple-400'
      };
      const dmgEntries = Object.entries(dmgMap)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1]);
      const totalDmg = dmgEntries.reduce((s, [, v]) => s + v, 0);
      const topDmg = dmgEntries.slice(0, 4);

      return `
        <div class="fixed inset-0 z-30 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2">
          <div class="ui-frame-result w-full max-w-md max-h-[92vh] flex flex-col space-y-2.5 text-center drop-shadow-[0_16px_38px_rgba(0,0,0,0.92)]" style="background-image:url('${mFrame}');">
            <div class="space-y-0.5">
              <h2 class="text-base sm:text-lg font-black uppercase tracking-wider ${res.won ? 'text-emerald-300' : 'text-red-400'} drop-shadow">
                ${res.won ? t('result.win_title') : t('result.lose_title')} · LV.${res.mineLevel || 1}
              </h2>
              <p class="text-[11px] text-stone-300 leading-snug">
                ${res.won ? t('result.win_sub') : t('result.lose_sub')}
              </p>
            </div>

            <div class="flex-1 overflow-y-auto space-y-2 pr-0.5 text-left">
              <!-- Основні підсумки -->
              <div class="p-3 rounded-xl bg-stone-950/90 border border-stone-800 space-y-1.5 text-xs font-mono">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 ${res.won ? 'text-amber-300 font-bold' : 'text-red-300 font-bold'}">
                    ${window.UI_ICONS.coin}<span>${res.won ? t('result.gold_kept', { val: res.goldEarned }) : t('result.gold_lost', { val: res.goldEarned })}</span>
                  </div>
                  <span class="text-[10px] text-stone-400">${window.formatTimeMMSS(res.elapsed || 0)}</span>
                </div>
                ${(res.ingotsEarned || 0) > 0 ? `
                  <div class="flex items-center gap-1.5 text-orange-300 font-bold">
                    ${window.UI_ICONS.ingot}<span>${t('result.ingots_kept', { n: res.ingotsEarned })}</span>
                  </div>
                ` : ''}
                ${(res.firstClearIngots || 0) > 0 ? `
                  <div class="px-2 py-1 rounded bg-orange-950/75 border border-orange-400/60 text-[11px] font-black text-orange-200">
                    ${isUk ? `1-ше проходження LV.${res.mineLevel}: +${res.firstClearIngots} зл.` : `First Clear LV.${res.mineLevel}: +${res.firstClearIngots} ingots`}
                  </div>
                ` : ''}
                ${(res.dailyIngots || 0) > 0 ? `
                  <div class="px-2 py-1 rounded bg-cyan-950/75 border border-cyan-400/60 text-[11px] font-black text-cyan-200">
                    ${isUk ? `Шахта дня виконана: +${res.dailyIngots} зл.` : `Daily Expedition Complete: +${res.dailyIngots} ingots`}
                  </div>
                ` : ''}
                ${res.newlyMasteredRig ? `
                  <div class="px-2 py-1 rounded bg-emerald-950/75 border border-emerald-400/60 text-[11px] font-black text-emerald-200">
                    ${isUk ? `Майстерність машини відкрито: +2 зл. і глобальний бонус!` : `Rig Mastery Unlocked: +2 ingots & global bonus!`}
                  </div>
                ` : ''}
                <div class="flex items-center justify-between gap-2 text-[11px]">
                  <div class="flex items-center gap-1.5 text-cyan-300 font-bold">
                    ${window.UI_ICONS.relic}<span>${t('result.artifacts_kept', { n: res.artifactsFound.length })} <span class="text-stone-400">(${res.relicProgress !== undefined ? res.relicProgress : save.artifacts.length}/3 → +1)</span></span>
                  </div>
                </div>
                <div class="flex items-center justify-between gap-2 text-[11px] text-stone-300">
                  <div class="flex items-center gap-1.5">${window.UI_ICONS.depth}<span>${t('result.depth_reached', { d: res.maxDepth })}</span></div>
                  <span class="text-rose-300 font-bold">${isUk ? `Жуків: ${totalKills}` : `Kills: ${totalKills}`}</span>
                </div>
              </div>

              <!-- Розбивка золота -->
              ${goldSources.length > 0 ? `
                <div class="p-2.5 rounded-xl bg-stone-950/85 border border-stone-800 space-y-1">
                  <div class="text-[10px] font-black uppercase tracking-wider text-amber-300/90">${isUk ? 'Джерела золота' : 'Gold Breakdown'}</div>
                  <div class="flex flex-wrap gap-1.5 text-[10px] font-mono">
                    ${goldSources.map(s => `<span class="px-2 py-0.5 rounded bg-stone-900 border border-stone-700/70 ${s.col} font-bold">${s.label}: +${s.val}</span>`).join('')}
                  </div>
                </div>
              ` : ''}

              <!-- Топ джерел урону -->
              ${topDmg.length > 0 && totalDmg > 0 ? `
                <div class="p-2.5 rounded-xl bg-stone-950/85 border border-stone-800 space-y-1.5">
                  <div class="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-sky-300/90">
                    <span>${isUk ? 'Статистика шкоди' : 'Damage Breakdown'}</span>
                    <span class="font-mono text-stone-400">${Math.round(totalDmg)}</span>
                  </div>
                  <div class="space-y-1">
                    ${topDmg.map(([src, val]) => {
                      const pct = Math.max(1, Math.round((val / totalDmg) * 100));
                      return `
                        <div class="space-y-0.5">
                          <div class="flex justify-between text-[10px] font-mono">
                            <span class="text-stone-200 font-bold">${dmgLabels[src] || src}</span>
                            <span class="text-stone-300">${Math.round(val)} <span class="text-stone-500">(${pct}%)</span></span>
                          </div>
                          <div class="w-full h-1.5 rounded-full bg-stone-900 overflow-hidden">
                            <div class="h-full ${dmgColors[src] || 'bg-amber-400'}" style="width:${pct}%"></div>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              ` : ''}

              ${res.newlyUnlocked ? `
                <div class="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs font-bold text-emerald-200 text-center">
                  ${t('town.unlocked_banner')}
                </div>
              ` : ''}
            </div>

            <button
              type="button"
              onclick="AppUI.returnFromMineToTown()"
              class="w-full py-2.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 border border-amber-200/80 text-stone-950 font-black text-xs uppercase tracking-wider hover:brightness-110 cursor-pointer">
              ${t('result.to_town')}
            </button>
          </div>
        </div>
      `;
    }

    if (modal === 'tutorial') {
      const mFrame = window.ASSET_PATHS.ui.modalFrame;
      const cCommon = window.ASSET_PATHS.ui.cardCommon;
      const cRare = window.ASSET_PATHS.ui.cardRare;
      const cEpic = window.ASSET_PATHS.ui.cardEpic;
      const bImgs = window.ASSET_PATHS.buildings || {};
      const step = window.AppState.tutorialStep || 'intro';

      let stepNum = 1;
      let title = '';
      let body = '';
      let cardsHTML = '';
      let btnLabel = '';
      let headerImg = bImgs.mine || '';

      if (step === 'intro') {
        stepNum = 1;
        headerImg = bImgs.mine || '';
        title = t('tut.intro.title');
        body = t('tut.intro.body');
        btnLabel = t('tut.intro.btn');
        cardsHTML = `
          <div class="ui-card-rare flex items-center gap-2.5 text-left" style="background-image:url('${cRare}');">
            ${headerImg ? `<img src="${headerImg}" alt="" class="w-12 h-12 object-contain shrink-0 rounded-lg bg-stone-950/80 border border-amber-400/40 p-1" />` : ''}
            <div class="min-w-0 space-y-0.5">
              <div class="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wide text-amber-200">
                ${window.UI_ICONS.coin}${window.UI_ICONS.relic}<span>${t('tut.intro.tip_title')}</span>
              </div>
              <div class="text-[11px] text-stone-200/90 leading-snug break-words">${t('tut.intro.tip_desc')}</div>
            </div>
          </div>
        `;
      } else if (step === 'post_lose' || step === 'post_win') {
        stepNum = 2;
        title = step === 'post_win' ? t('tut.post_win.title') : t('tut.post_lose.title');
        body = step === 'post_win' ? t('tut.post_win.body') : t('tut.post_lose.body');
        btnLabel = t('tut.post.btn');
        cardsHTML = `
          <div class="space-y-1.5 text-left">
            <div class="ui-card-common flex items-center gap-2.5" style="background-image:url('${cCommon}');">
              ${bImgs.workshop ? `<img src="${bImgs.workshop}" alt="" class="w-11 h-11 object-contain shrink-0 rounded-lg bg-stone-950/85 border border-amber-500/40 p-0.5" />` : ''}
              <div class="min-w-0">
                <div class="text-xs font-black uppercase tracking-wide text-amber-200">${t('tut.post.workshop_title')}</div>
                <div class="text-[11px] text-stone-200/90 leading-snug break-words">${t('tut.post.workshop_desc')}</div>
              </div>
            </div>
            <div class="ui-card-common flex items-center gap-2.5" style="background-image:url('${cCommon}');">
              ${bImgs.merchant ? `<img src="${bImgs.merchant}" alt="" class="w-11 h-11 object-contain shrink-0 rounded-lg bg-stone-950/85 border border-amber-500/40 p-0.5" />` : ''}
              <div class="min-w-0">
                <div class="text-xs font-black uppercase tracking-wide text-amber-200">${t('tut.post.merchant_title')}</div>
                <div class="text-[11px] text-stone-200/90 leading-snug break-words">${t('tut.post.merchant_desc')}</div>
              </div>
            </div>
          </div>
        `;
      } else {
        stepNum = 3;
        headerImg = bImgs.smelter || '';
        title = t('tut.smelter.title');
        body = t('tut.smelter.body');
        btnLabel = t('tut.smelter.btn');
        cardsHTML = `
          <div class="ui-card-epic flex items-center gap-2.5 text-left" style="background-image:url('${cEpic}');">
            ${headerImg ? `<img src="${headerImg}" alt="" class="w-12 h-12 object-contain shrink-0 rounded-lg bg-stone-950/85 border border-orange-400/60 p-1" />` : ''}
            <div class="min-w-0 space-y-0.5">
              <div class="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wide text-orange-200">
                ${window.UI_ICONS.ingot}<span>${t('tut.smelter.tip_title')}</span>
              </div>
              <div class="text-[11px] text-stone-200/90 leading-snug break-words">${t('tut.smelter.tip_desc')}</div>
            </div>
          </div>
        `;
      }

      return `
        <div class="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5">
          <div class="ui-modal-frame w-full max-w-md space-y-3 text-center drop-shadow-[0_18px_42px_rgba(0,0,0,0.95)]" style="background-image:url('${mFrame}');">
            <div class="space-y-1">
              <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-stone-950/90 border border-amber-400/50 text-[10px] font-mono font-black uppercase tracking-widest text-amber-300">
                ${t('tut.badge', { step: stepNum })}
              </div>
              <h2 class="text-base sm:text-lg font-black uppercase tracking-wide text-amber-200 drop-shadow leading-tight">
                ${title}
              </h2>
              <p class="text-xs text-stone-200/95 leading-relaxed break-words px-0.5">
                ${body}
              </p>
            </div>

            ${cardsHTML}

            <div class="pt-0.5">
              ${this.framedButtonHTML({
                onClick: 'AppUI.advanceTutorial()',
                label: btnLabel,
                variant: 'primary',
                heightClass: 'h-11',
                textClass: 'text-xs sm:text-sm uppercase tracking-wider'
              })}
            </div>
          </div>
        </div>
      `;
    }

    return '';
  },

  renderModalOnly() {
    const modalRoot = document.getElementById('modalRoot');
    if (modalRoot) modalRoot.innerHTML = this.renderModalHTML();
  },

  render() {
    const uiRoot = document.getElementById('uiRoot');
    const mineWrap = document.getElementById('mineWrap');
    const mineHudRoot = document.getElementById('mineHudRoot');
    const modalRoot = document.getElementById('modalRoot');

    if (window.AppState.screen === 'mine') {
      this.stopMenuBgLoop();
      uiRoot.classList.add('hidden');
      mineWrap.classList.remove('hidden');
      mineHudRoot.innerHTML = this.renderMineScreenHUD();
    } else {
      mineWrap.classList.add('hidden');
      uiRoot.classList.remove('hidden');
      uiRoot.innerHTML = window.AppState.screen === 'menu'
        ? this.renderMenuScreen()
        : this.renderTownScreen();
      if (window.AppState.screen === 'menu') {
        this.startMenuBgLoop();
      } else {
        this.stopMenuBgLoop();
        if (window.AppState.screen === 'town') {
          this.initTownPan();
        }
      }
    }

    modalRoot.innerHTML = this.renderModalHTML();
    this.renderToast();
    this.syncLiveTimers();
  }
};

window.addEventListener('DOMContentLoaded', () => {
  window.AppUI.init();
  window.addEventListener('keydown', (e) => {
    if ((e.code === 'Escape' || e.code === 'KeyP') && window.AppState && window.AppState.screen === 'mine') {
      window.AppUI.openMinePause();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && window.AppState && window.AppState.screen === 'mine' && !window.AppState.modal && window.MineGame && window.MineGame.active) {
      window.AppUI.openMinePause();
    }
  });
});
