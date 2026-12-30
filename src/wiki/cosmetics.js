(() => {
  "use strict";

  const indexHash = "#wiki/appearance";
  const all = "全部外观";
  const hero = "英雄皮肤";
  const scenery = "场景";
  const obstacles = "障碍物";
  const obstacleGroups = ["圣诞树", "万圣节", "周年庆", "春节"];
  const obstacleHash = indexHash + "/obstacles";
  // 只有节日年份的条目按季节排序，不把排序用的月份当作发布日期。
  const festivalOrder = { "圣诞树": "12", "万圣节": "10", "周年庆": "08", "春节": "01" };
  const sceneGroups = ["家乡场景", "夜世界场景", "对战场景"];
  const heroGroups = ["蛮王", "弓箭女皇", "大守护者", "飞盾战神", "亡灵王子", "飞龙公爵", "战争机器", "战斗直升机"];
  const categoryOrder = [hero, "战宠皮肤", "兵种皮肤", "法术皮肤", "建筑工人皮肤", scenery,
    "建筑装扮", "场景特效", "村庄装饰", obstacles, "聊天气泡", "个人主页背景", "称号", "表情"];
  const wideCategories = new Set(["聊天气泡", "称号", "个人主页背景"]);
  const tierMeta = new Map([
    ["传奇档", { short: "传奇", cls: "is-legend", rank: 3 }],
    ["黄金档", { short: "黄金", cls: "is-gold", rank: 2 }],
    ["普通档", { short: "普通", cls: "is-standard", rank: 1 }]
  ]);
  const tierSectionOrder = ["传奇档", "黄金档", "普通档", "未分档"];
  const sortOptions = [
    ["time-desc", "推出时间 · 新→旧"],
    ["time-asc", "推出时间 · 旧→新"],
    ["tier-desc", "品质档位 · 高→低"],
    ["category", "按分类分组"],
    ["name-asc", "名称首字母 · A→Z"],
    ["owned-first", "已拥有优先"]
  ];
  const regionalLabels = new Map([
    ["cn", "国服专属"], ["exclusive", "国服专属"], ["cn-only", "国服专属"],
    ["shared", "两服共有"], ["global", "两服共有"],
    ["两服均有记录", "两服共有"], ["国服与国际服共有", "两服共有"],
    ["国服专属·活动佐证", "国服专属"], ["国服专属候选", "国服已收录"],
    ["跨服版本待核", "跨服待核"], ["仅核到国际服", "国际服"]
  ]);
  const genericTokens = new Set([
    "hero", "scenery", "pet", "building", "deco", "decoration", "superdeco", "obstacle", "tid",
    "king", "queen", "warden", "champion", "prince", "minion", "dragon", "duke", "archer", "barbarian",
    "bk", "aq", "gw", "rc", "mh", "hs", "ds", "thskin", "traderbuildingskin", "darkelixirpump",
    "goldmine", "elixirpump", "home", "builder", "war", "base", "chat", "paopao", "title", "profile",
    "bg", "emoji", "emote", "effect", "default", "standard", "skin", "skins", "set", "cn", "us",
    "new", "old", "v1", "v2", "level", "icon", "custom", "special", "event", "season", "gold",
    "dark", "grand", "royal", "battle", "machine", "copter", "troop", "spell", "clan", "village",
    "statue", "flag", "tree", "bush", "stone", "rock", "flower", "lantern", "banner", "portal",
    "monument", "trophy", "cake", "gift", "box", "pack", "bundle", "pass", "offer", "shop", "store",
    "free", "reward", "bonus", "promo", "ocean", "sea", "sky", "fire", "water", "earth", "wind",
    "red", "blue", "green", "black", "white", "silver", "bronze", "iron", "wood", "star", "sun", "moon",
    "arch", "super", "mini", "mega", "ultra", "pro", "plus", "max", "lite", "part", "type", "item"
  ]);
  const searchIconSVG = '<svg class="cc-search-ico" viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">'
    + '<circle cx="8.8" cy="8.8" r="5.6" stroke="currentColor" stroke-width="2"/>'
    + '<path d="m13.2 13.2 3.8 3.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const closeIconSVG = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">'
    + '<path d="M4 4 12 12M12 4 4 12" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>';
  const prevIconSVG = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">'
    + '<path d="M12.25 4.75 7 10l5.25 5.25" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const nextIconSVG = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">'
    + '<path d="M7.75 4.75 13 10l-5.25 5.25" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const clipIconSVG = '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">'
    + '<rect x="5" y="4" width="10" height="13" rx="2" stroke="currentColor" stroke-width="1.8"/>'
    + '<path d="M7.5 4V3a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1" stroke="currentColor" stroke-width="1.8"/>'
    + '<path d="M8 9.5h4M8 12.5h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const skinSectionSet = new Set([hero, "战宠皮肤", "兵种皮肤", "建筑工人皮肤"]);
  const collator = new Intl.Collator("zh-CN", { numeric: true });
  const mounted = new WeakMap();
  let current;
  let globalListenersBound = false;

  function escape(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
  }

  function normalize(value) {
    return String(value ?? "").normalize("NFKC").toLowerCase().replace(/[\s\u200b-\u200d\ufeff·_-]+/g, "");
  }

  function ordered(values, preferred) {
    const unique = Array.from(new Set(values.filter(Boolean)));
    return unique.sort((a, b) => {
      const ai = preferred.indexOf(a);
      const bi = preferred.indexOf(b);
      if (ai === -1 && bi === -1) return collator.compare(a, b);
      return (ai === -1 ? preferred.length : ai) - (bi === -1 ? preferred.length : bi);
    });
  }

  function assetPath(value) {
    if (typeof value !== "string" || !/^(?:\.\/)?assets\/[^\\?#%:\x00-\x1f]+$/u.test(value)) return "";
    const normalized = value.replace(/^\.\//, "");
    if (normalized.split("/").some(part => !part || part === "." || part === "..")) return "";
    return globalThis.COCAssetUrl?.(normalized) ?? normalized;
  }

  function itemHash(id) {
    return indexHash + "/" + encodeURIComponent(id);
  }

  function hasUsableImage(item, state) {
    return Boolean(item.image && !state.brokenImages.has(item.image));
  }

  function extractThemeTokens(item) {
    const set = new Set();
    const parts = String(item.id || "").toLowerCase().split(/[-_]+/);
    for (let i = 0; i < parts.length - 1; i++) {
      let token = parts[i];
      if (!token || token.length < 3 || genericTokens.has(token) || /^[0-9a-f]{8,}$/.test(token)) continue;
      token = token
        .replace(/^shanhaijing$/, "shanhai")
        .replace(/^ouzhoubei.*$/, "ouzhoubei")
        .replace(/^taikong.*$/, "taikong")
        .replace(/^wuzetian\d*$/, "wuzetian");
      if (token.length >= 3 && !genericTokens.has(token)) set.add(token);
    }
    const cnPrefix = String(item.name || "").split(/[·・]/)[0].trim();
    if (cnPrefix.length >= 2 && cnPrefix.length <= 5 && cnPrefix !== item.name) {
      set.add("cn:" + cnPrefix);
    }
    return Array.from(set);
  }

  function tierRank(item) {
    return tierMeta.get(item.note)?.rank || 0;
  }

  function tierBucket(item) {
    return tierMeta.has(item.note) ? item.note : "未分档";
  }

  function groupRank(item) {
    if (item.section === obstacles) return obstacleGroups.indexOf(item.sectionGroup);
    if (item.section === hero) {
      const idx = heroGroups.indexOf(item.sectionGroup);
      return idx === -1 ? heroGroups.length : idx;
    }
    if (item.section === scenery) {
      const idx = sceneGroups.indexOf(item.sectionGroup);
      return idx === -1 ? sceneGroups.length : idx;
    }
    return 0;
  }

  function compareItems(a, b, state, mode = state.sort) {
    const imgDiff = Number(hasUsableImage(b, state)) - Number(hasUsableImage(a, state));
    if (mode === "owned-first") {
      const oDiff = Number(state.owned.ids.has(b.id)) - Number(state.owned.ids.has(a.id));
      if (oDiff) return oDiff;
      return compareItems(a, b, state, "time-desc");
    }
    if (mode === "name-asc") {
      return collator.compare(a.name, b.name) || imgDiff;
    }
    if (mode === "time-desc" || mode === "time-asc") {
      const da = a.sortDate;
      const db = b.sortDate;
      if (da !== db) {
        if (!da) return 1;
        if (!db) return -1;
        return mode === "time-desc" ? db.localeCompare(da) : da.localeCompare(db);
      }
      if (imgDiff) return imgDiff;
      return groupRank(a) - groupRank(b) || collator.compare(a.name, b.name);
    }
    if (mode === "tier-desc") {
      const tDiff = tierRank(b) - tierRank(a);
      if (tDiff) return tDiff;
      if (imgDiff) return imgDiff;
      if (a.sortDate !== b.sortDate) {
        if (!a.sortDate) return 1;
        if (!b.sortDate) return -1;
        return b.sortDate.localeCompare(a.sortDate);
      }
      return groupRank(a) - groupRank(b) || collator.compare(a.name, b.name);
    }
    // category / fallback: real image first -> hero/scene priority -> newest date -> Chinese collator
    if (imgDiff) return imgDiff;
    const rankDiff = groupRank(a) - groupRank(b);
    if (rankDiff) return rankDiff;
    if (a.sortDate !== b.sortDate) {
      if (!a.sortDate) return 1;
      if (!b.sortDate) return -1;
      return b.sortDate.localeCompare(a.sortDate);
    }
    return collator.compare(a.name, b.name);
  }

  function isCnExclusive(region) {
    return region === "国服专属";
  }

  function regionBadgeClass(region) {
    if (isCnExclusive(region)) return "is-cn";
    if (region === "两服共有") return "is-shared";
    return "is-other";
  }

  function mediaKind(item) {
    if (item.section === scenery) return "scenery";
    if (wideCategories.has(item.category)) return "wide";
    return "portrait";
  }

  function prepare(items) {
    const list = [];
    const byId = new Map();
    for (const row of items) {
      if (typeof row?.id !== "string" || !row.id || byId.has(row.id)) continue;
      const category = row.category || "其他外观";
      const region = regionalLabels.get(row.region) || row.region || "";
      const item = {
        ...row,
        name: row.name || row.english || row.id,
        category,
        section: sceneGroups.includes(category) ? scenery : category,
        sectionGroup: sceneGroups.includes(category) ? category : row.group || "",
        region,
        image: assetPath(row.image),
        art: assetPath(row.art)
      };
      item.releaseDate = String(item.released || "").match(/\d{4}-\d{2}(?:-\d{2})?/)?.[0] || "";
      item.dateKey = item.releaseDate || item.obstacle?.year?.toString() || item.recorded || "";
      item.sortDate = item.obstacle && item.dateKey.length === 4
        ? item.dateKey + "-" + festivalOrder[item.group] : item.dateKey;
      item.themeTokens = extractThemeTokens(item);
      // 说明会提及另一年份和另一村庄，障碍物只检索自身属性。
      const details = item.obstacle
        ? [item.obstacle.year, item.obstacle.village, item.obstacle.cnId, item.released]
        : [item.note, item.recorded, item.released];
      item.searchKey = normalize([item.name, item.english, item.id, item.internationalId,
        item.category, item.group, item.region, ...details].join(" "));
      byId.set(item.id, item);
      list.push(item);
    }
    return { list, byId };
  }

  function findRelatedItems(item, state) {
    if (item.obstacle) {
      const related = state.list.filter(other => other.obstacle && other.group === item.group && other.id !== item.id)
        .sort((a, b) => Math.abs(a.obstacle.year - item.obstacle.year) - Math.abs(b.obstacle.year - item.obstacle.year)
          || b.obstacle.year - a.obstacle.year);
      return related.length ? { title: "历年" + item.group + (item.group === "圣诞树" ? "" : "障碍物"),
        total: related.length, items: related.slice(0, 8) } : null;
    }
    const tokens = item.themeTokens;
    const itemMonth = item.dateKey.length >= 7 ? item.dateKey.slice(0, 7) : "";
    const scored = [];
    for (const other of state.list) {
      if (other.id === item.id) continue;
      let score = 0;
      let sharedTheme = false;
      let sharedMonth = false;
      if (tokens.length && other.themeTokens.length) {
        for (const t of tokens) {
          if (other.themeTokens.includes(t)) {
            score += t.startsWith("cn:") ? 4 : 3;
            sharedTheme = true;
          }
        }
      }
      if (itemMonth && other.dateKey.slice(0, 7) === itemMonth) {
        score += 2;
        sharedMonth = true;
      }
      if (score > 0) {
        scored.push({ item: other, score, sharedTheme, sharedMonth, hasImg: hasUsableImage(other, state) });
      }
    }
    if (scored.length) {
      scored.sort((a, b) =>
        (b.score - a.score)
        || (Number(b.hasImg) - Number(a.hasImg))
        || (categoryOrder.indexOf(a.item.section) - categoryOrder.indexOf(b.item.section))
        || collator.compare(a.item.name, b.item.name)
      );
      const hasThemeMatch = scored.some(x => x.sharedTheme);
      const hasMonthMatch = scored.some(x => x.sharedMonth);
      const label = hasThemeMatch && hasMonthMatch
        ? "同系列 / 同期外观"
        : hasThemeMatch
          ? "同系列套装外观"
          : "同期上线外观（" + itemMonth + "）";
      return { title: label, total: scored.length, items: scored.slice(0, 8).map(x => x.item) };
    }
    // Clean fallback: peer items in the same hero/scenery/category
    const peers = state.list.filter(other =>
      other.id !== item.id
      && (item.sectionGroup ? other.sectionGroup === item.sectionGroup : other.section === item.section)
    ).sort((a, b) => compareItems(a, b, state, "category"));
    if (!peers.length) return null;
    const scopeName = item.sectionGroup || item.section;
    return { title: "更多" + scopeName, total: peers.length, items: peers.slice(0, 8) };
  }

  function cardBadgesMarkup(item) {
    const badges = [];
    if (isCnExclusive(item.region)) {
      badges.push('<span class="cc-card-flag is-cn">国服</span>');
    }
    const tier = tierMeta.get(item.note);
    if (tier && tier.cls !== "is-standard") {
      badges.push('<span class="cc-card-flag ' + tier.cls + '">' + tier.short + "</span>");
    }
    return badges.length ? '<div class="cc-card-flags" aria-hidden="true">' + badges.join("") + "</div>" : "";
  }

  function readOwnedState() {
    const store = globalThis.COCVillageStore;
    const gameIds = globalThis.COCCosmeticGameIds;
    const trackable = new Set(gameIds?.trackableCategories || []);
    const village = store?.get?.() || null;
    if (!village) {
      return { active: false, ids: new Set(), unowned: new Set(), tag: "", timestamp: null, trackable };
    }
    const extracted = store.extractOwnedCosmetics(village, gameIds);
    return {
      active: true,
      ids: extracted.ownedIds,
      unowned: extracted.unownedIds,
      tag: extracted.tag,
      timestamp: extracted.timestamp,
      trackable: extracted.trackableCategories.size ? extracted.trackableCategories : trackable
    };
  }

  function collectionCounts(state) {
    let skins = 0, scenes = 0, decos = 0, obstacleCount = 0, emotes = 0, legend = 0, cn = 0;
    for (const item of state.list) {
      if (!state.owned.ids.has(item.id)) continue;
      if (skinSectionSet.has(item.category)) skins++;
      else if (item.section === scenery) scenes++;
      else if (item.category === "村庄装饰") decos++;
      else if (item.category === obstacles) obstacleCount++;
      else if (item.category === "表情") emotes++;
      if (item.note === "传奇档") legend++;
      if (isCnExclusive(item.region)) cn++;
    }
    return { skins, scenes, decos, obstacleCount, emotes, legend, cn,
      total: skins + scenes + decos + obstacleCount + emotes };
  }

  function renderOwnedBar(state) {
    if (!state.ownBar) return;
    const draft = state.pasteOpen ? (state.ownBar.querySelector?.("[data-own-textarea]")?.value || "") : "";
    if (!state.owned.active) {
      if (state.ownBar.dataset) state.ownBar.dataset.active = "false";
      const expanded = state.importExpanded || state.pasteOpen || state.ownStatusError;
      state.ownBar.innerHTML =
        '<button class="cc-own-expand" type="button" data-own-expand aria-controls="cc-own-import" aria-expanded="' + Boolean(expanded) + '">'
        + clipIconSVG + '<strong>点亮我的外观</strong><span>导入村庄</span></button>'
        + '<div id="cc-own-import"><div class="cc-own-bar-inner">'
        + '<div class="cc-own-copy">'
        + '<strong>点亮我的外观</strong>'
        + '<span>导入村庄 JSON，在本机标记已拥有的外观。</span>'
        + '</div>'
        + '<div class="cc-own-actions">'
        + '<button type="button" class="cc-own-btn is-primary" data-own-clipboard>' + clipIconSVG + '<span>从剪贴板导入</span></button>'
        + '<button type="button" class="cc-own-btn" data-own-paste-toggle>手动粘贴</button>'
        + '</div></div>'
        + '<div class="cc-own-paste-box" data-own-paste-box' + (state.pasteOpen ? "" : " hidden") + '>'
        + '<textarea rows="3" spellcheck="false" data-own-textarea placeholder="在此粘贴游戏「设置 → 更多设置 → 数据导出」复制的村庄 JSON…">' + escape(draft) + '</textarea>'
        + '<div class="cc-own-paste-actions">'
        + '<button type="button" class="cc-own-btn is-primary" data-own-paste-apply>立即点亮</button>'
        + '<button type="button" class="cc-own-btn" data-own-paste-cancel>收起</button>'
        + '</div></div>'
        + (state.ownStatus ? '<p role="status" class="cc-own-status' + (state.ownStatusError ? ' is-err' : '') + '">' + escape(state.ownStatus) + '</p>' : "")
        + '</div>';
      return;
    }

    const { skins, scenes, decos, obstacleCount, emotes, total: litTotal } = collectionCounts(state);
    const pills = [
      ["all", "全部"],
      ["owned", "仅看已拥有 (" + litTotal + ")"],
      ["unowned", "仅看未拥有"]
    ].map(([val, label]) =>
      '<button type="button" class="cc-own-pill" data-own-filter="' + val + '" aria-pressed="' + (state.ownFilter === val) + '">' + escape(label) + "</button>"
    ).join("");

    if (state.ownBar.dataset) state.ownBar.dataset.active = "true";
    state.ownBar.innerHTML =
      '<div class="cc-own-bar-inner is-lit">'
      + '<div class="cc-own-summary">'
      + '<div class="cc-own-title-row">'
      + (state.owned.tag ? '<span class="cc-own-tag">' + escape(state.owned.tag) + '</span>' : "")
      + '<strong>已点亮 ' + litTotal + ' 款外观</strong>'
      + '</div>'
      + '<div class="cc-own-chips">'
      + '<span>皮肤 <b>' + skins + '</b></span>'
      + '<span>场景 <b>' + scenes + '</b></span>'
      + '<span>装饰 <b>' + decos + '</b></span>'
      + '<span>障碍物 <b>' + obstacleCount + '</b></span>'
      + '<span>表情 <b>' + emotes + '</b></span>'
      + '</div>'
      + '</div>'
      + '<div class="cc-own-filter-group" role="group" aria-label="按拥有状态筛选">' + pills + '</div>'
      + '<div class="cc-own-actions">'
      + '<button type="button" class="cc-own-btn is-gold" data-own-share>📸 生成藏品图</button>'
      + '<button type="button" class="cc-own-btn is-gold" data-own-clipboard>' + clipIconSVG + '<span>剪贴板更新</span></button>'
      + '<button type="button" class="cc-own-btn" data-own-paste-toggle>手动粘贴</button>'
      + '<button type="button" class="cc-own-btn is-ghost" data-own-clear>清除点亮</button>'
      + '</div></div>'
      + '<div class="cc-own-paste-box" data-own-paste-box' + (state.pasteOpen ? "" : " hidden") + '>'
      + '<textarea rows="3" spellcheck="false" data-own-textarea placeholder="在此粘贴新的游戏导出村庄 JSON…">' + escape(draft) + '</textarea>'
      + '<div class="cc-own-paste-actions">'
      + '<button type="button" class="cc-own-btn is-primary" data-own-paste-apply>立即更新</button>'
      + '<button type="button" class="cc-own-btn" data-own-paste-cancel>收起</button>'
      + '</div></div>'
      + (state.ownStatus ? '<p role="status" class="cc-own-status' + (state.ownStatusError ? ' is-err' : '') + '">' + escape(state.ownStatus) + '</p>' : "");
  }

  function renderMedia(item, state, large = false) {
    const icon = state.brokenImages.has(item.image) ? "" : item.image;
    const art = state.brokenImages.has(item.art) ? "" : item.art;
    const image = large ? art || icon : icon;
    const alternate = large && image !== icon ? icon : "";
    const source = image || state.placeholder;
    // 部分客户端原图单侧有较长的半透明投影。列表小图已居中，仅在展示原图时平移。
    const shift = large && art && Number.isFinite(item.artShiftX)
      ? ' style="translate:' + Math.max(-20, Math.min(20, item.artShiftX)) + '% 0"' : "";
    const className = "cc-look-media" + (large ? " cc-look-media-large" : "");
    const kindAttr = large ? ' data-kind="' + mediaKind(item) + '"' : "";
    const tier = tierMeta.get(item.note);
    const aura = large && image
      ? (tier?.cls === "is-legend" ? "legend" : isCnExclusive(item.region) ? "cn" : tier?.cls === "is-gold" ? "gold" : "")
      : "";
    const auraAttr = aura ? ' data-aura="' + aura + '"' : "";
    const isOwned = !large && state.owned.active && state.owned.ids.has(item.id);
    const img = source ? '<img src="' + escape(source) + '" alt="' + (large && image ? escape(item.name) : "") + '"'
      + (large ? ' decoding="async"' : ' loading="lazy" decoding="async"')
      + shift + ' data-alternate="' + escape(alternate) + '"' + (image ? "" : ' data-placeholder="true"') + ">" : "";
    return '<div class="' + className + '"' + kindAttr + auraAttr + (image ? "" : ' data-missing="true"') + ">"
      + (large ? "" : cardBadgesMarkup(item))
      + img
      + (isOwned ? '<span class="cc-owned-pill" aria-label="当前村庄已拥有">已拥有 ✓</span>' : "")
      + '<span class="cc-look-missing"' + (image ? " hidden" : "") + ">暂时缺图</span></div>";
  }

  function cardMetaText(item) {
    if (item.obstacle) {
      const region = item.region === "两服共有" ? "两服" : item.region === "国际服" ? "国际服" : "国服";
      return item.obstacle.year + " · " + (item.obstacle.village === "夜世界" ? "夜世界" : region);
    }
    if (item.dateKey) return item.dateKey;
    if (item.internationalId) return "ID " + item.internationalId;
    return "";
  }

  function renderCard(item, state) {
    const missing = !hasUsableImage(item, state);
    const meta = cardMetaText(item);
    const cardName = item.obstacle ? item.name.replace(/ Clash圣诞树$/, " 圣诞树") : item.name;
    const isOwned = state.owned.active && state.owned.ids.has(item.id);
    const isUnowned = state.owned.active && state.owned.unowned.has(item.id);
    return '<a class="cc-look-card" href="' + escape(itemHash(item.id)) + '" data-item="' + escape(item.id)
      + '"' + (missing ? ' data-missing-card="true"' : "")
      + (isOwned ? ' data-owned="true"' : isUnowned ? ' data-unowned="true"' : "")
      + ' title="' + escape(item.name) + '">'
      + renderMedia(item, state)
      + '<span class="cc-look-name">' + escape(cardName) + "</span>"
      + (meta ? '<small class="cc-look-record">' + escape(meta) + "</small>" : "")
      + "</a>";
  }

  function renderSection(title, items, state) {
    return '<section class="cc-look-section"><h4>' + escape(title) + " <span>" + items.length + "</span></h4>"
      + '<div class="cc-look-grid">' + items.map(item => renderCard(item, state)).join("") + "</div></section>";
  }

  function filtersMatch(item, state) {
    if (state.owned.active) {
      if (state.ownFilter === "owned" && !state.owned.ids.has(item.id)) return false;
      if (state.ownFilter === "unowned" && !state.owned.unowned.has(item.id)) return false;
    }
    return (!state.region || item.region === state.region)
      && (!state.withImage || hasUsableImage(item, state))
      && state.queryTokens.every(token => item.searchKey.includes(token));
  }

  function navButton(category, group, title, count, state) {
    const active = state.category === category && state.group === group;
    const branch = !group && title === category && state.category === category && state.group;
    return '<button type="button" class="cc-look-nav-button"' + (branch ? ' data-current-branch' : '') + ' data-category="' + escape(category)
      + '" data-group="' + escape(group) + '" aria-pressed="' + active + '"><span>'
      + escape(title) + '</span><span class="cc-look-count">' + count + "</span></button>";
  }

  function updateNavigation(state, matched) {
    const counts = new Map();
    const groupCounts = new Map();
    for (const item of matched) {
      counts.set(item.section, (counts.get(item.section) || 0) + 1);
      groupCounts.set(item.sectionGroup, (groupCounts.get(item.sectionGroup) || 0) + 1);
    }

    let html = navButton(all, "", all, matched.length, state);
    for (const category of state.categories) {
      html += navButton(category, "", category, counts.get(category) || 0, state);
      if (state.category !== category || !state.groups.has(category)) continue;
      const rows = state.groups.get(category);
      html += '<div class="cc-look-nav-groups">'
        + rows.map(group => navButton(category, group, group, groupCounts.get(group) || 0, state)).join("")
        + "</div>";
    }
    const scroll = state.nav.scrollTop;
    const scrollLeft = state.nav.scrollLeft;
    state.nav.innerHTML = html;
    state.nav.scrollTop = scroll;
    state.nav.scrollLeft = scrollLeft;

    if (state.groups.has(state.category)) {
      const rows = state.groups.get(state.category);
      const totalInCat = counts.get(state.category) || 0;
      const subScrollLeft = state.subnav.scrollLeft;
      state.subnav.innerHTML = navButton(state.category, "", "全部", totalInCat, state)
        + rows.map(group => navButton(state.category, group, group, groupCounts.get(group) || 0, state)).join("");
      state.subnav.hidden = false;
      state.subnav.scrollLeft = subScrollLeft;
    } else {
      state.subnav.hidden = true;
      state.subnav.replaceChildren();
    }
  }

  function updateGallery(state) {
    const matched = state.list.filter(item => filtersMatch(item, state));
    const visible = matched.filter(item => (state.category === all || item.section === state.category)
      && (!state.group || item.sectionGroup === state.group));
    updateNavigation(state, matched);
    const title = state.group || state.category;
    const withImgCount = visible.reduce((sum, item) => sum + (hasUsableImage(item, state) ? 1 : 0), 0);
    const ownedCount = state.owned.active
      ? visible.reduce((sum, item) => sum + (state.owned.ids.has(item.id) ? 1 : 0), 0)
      : 0;
    const anyTrackable = state.owned.active && visible.some(item => state.owned.ids.has(item.id) || state.owned.unowned.has(item.id));
    state.galleryTitle.textContent = title;
    state.summary.textContent = "共 " + visible.length + " 款"
      + (state.owned.active && state.ownFilter === "all" && anyTrackable ? " · 已拥有 " + ownedCount : "")
      + (withImgCount < visible.length ? " · 有图 " + withImgCount : "");
    state.clear.hidden = !state.search.value;
    const hasFilter = Boolean(state.queryTokens.length || state.region || state.withImage || state.category !== all || state.group || state.ownFilter !== "all" || state.sort !== "time-desc");
    if (state.resetInline) state.resetInline.hidden = !hasFilter;

    if (!visible.length) {
      state.visibleOrdered = [];
      state.results.innerHTML = '<div class="cc-look-empty"><p>没有符合筛选条件的外观</p>'
        + '<button type="button" data-reset>清除筛选</button></div>';
      return;
    }

    // Time, alphabetical, or owned-first sort: unified flat order so sequence is crystal clear
    if (state.sort === "time-desc" || state.sort === "time-asc" || state.sort === "name-asc" || state.sort === "owned-first") {
      const sorted = visible.slice().sort((a, b) => compareItems(a, b, state));
      state.visibleOrdered = sorted;
      state.results.innerHTML = '<div class="cc-look-grid">' + sorted.map(item => renderCard(item, state)).join("") + "</div>";
      return;
    }

    // Tier sort: group into 传奇档 / 黄金档 / 普通档 / 未分档 when multiple tiers exist
    if (state.sort === "tier-desc") {
      const buckets = new Map(tierSectionOrder.map(name => [name, []]));
      for (const item of visible) buckets.get(tierBucket(item)).push(item);
      const activeBuckets = Array.from(buckets.entries()).filter(([, list]) => list.length > 0);
      if (activeBuckets.length > 1) {
        const flat = [];
        const sectionsHtml = activeBuckets.map(([bucketName, list]) => {
          list.sort((a, b) => compareItems(a, b, state));
          flat.push(...list);
          return renderSection(bucketName, list, state);
        }).join("");
        state.visibleOrdered = flat;
        state.results.innerHTML = sectionsHtml;
        return;
      }
      const sorted = visible.slice().sort((a, b) => compareItems(a, b, state));
      state.visibleOrdered = sorted;
      state.results.innerHTML = '<div class="cc-look-grid">' + sorted.map(item => renderCard(item, state)).join("") + "</div>";
      return;
    }

    // Category sort: section by category (in 全部外观) or sub-group (in 英雄皮肤 / 场景)
    const by = state.category === all ? "section" : state.groups.has(state.category) && !state.group ? "sectionGroup" : "";
    if (!by) {
      const sorted = visible.slice().sort((a, b) => compareItems(a, b, state));
      state.visibleOrdered = sorted;
      state.results.innerHTML = '<div class="cc-look-grid">' + sorted.map(item => renderCard(item, state)).join("") + "</div>";
      return;
    }
    const preferred = by === "section" ? state.categories : state.groups.get(state.category);
    const pieces = new Map(preferred.map(group => [group, []]));
    for (const item of visible) {
      const group = item[by] || "其他";
      if (!pieces.has(group)) pieces.set(group, []);
      pieces.get(group).push(item);
    }
    const flat = [];
    const sectionsHtml = Array.from(pieces, ([group, items]) => {
      if (!items.length) return "";
      items.sort((a, b) => compareItems(a, b, state));
      flat.push(...items);
      return renderSection(group, items, state);
    }).join("");
    state.visibleOrdered = flat;
    state.results.innerHTML = sectionsHtml;
  }

  function syncCategoryHash(category) {
    const hash = globalThis.location?.hash;
    if (hash !== indexHash && hash !== obstacleHash) return;
    const next = category === obstacles ? obstacleHash : indexHash;
    if (hash !== next) history.replaceState(history.state, "", next);
  }

  function resetFilters(state) {
    syncCategoryHash(all);
    state.category = all;
    state.group = "";
    state.region = "";
    state.sort = "time-desc";
    state.withImage = false;
    state.ownFilter = "all";
    state.queryTokens = [];
    state.search.value = "";
    state.regionControl.value = "";
    state.sortControl.value = "time-desc";
    globalThis.COCSelect?.sync?.(state.regionControl);
    globalThis.COCSelect?.sync?.(state.sortControl);
    state.hasImage.checked = false;
    renderOwnedBar(state);
    updateGallery(state);
    state.search.focus();
  }

  function getNeighbors(item, state) {
    const pool = state.visibleOrdered.length ? state.visibleOrdered : state.list;
    const idx = pool.findIndex(x => x.id === item.id);
    if (idx === -1 || pool.length <= 1) return { prev: null, next: null, index: -1, total: pool.length };
    return {
      prev: pool[(idx - 1 + pool.length) % pool.length],
      next: pool[(idx + 1) % pool.length],
      index: idx,
      total: pool.length
    };
  }

  function renderRelatedStrip(item, state) {
    const related = findRelatedItems(item, state);
    if (!related || !related.items.length) return "";
    const cards = related.items.map(other => {
      const hasImg = hasUsableImage(other, state);
      const src = hasImg ? other.image : state.placeholder;
      const sub = other.obstacle ? cardMetaText(other)
        : other.group && other.group !== item.group ? other.group : other.category;
      return '<button type="button" class="cc-rel-item" data-modal-jump="' + escape(other.id) + '" title="' + escape(other.name) + '">'
        + '<span class="cc-rel-thumb"' + (hasImg ? "" : ' data-missing="true"') + '>'
        + (src ? '<img src="' + escape(src) + '" alt="" decoding="async"' + (hasImg ? '' : ' data-placeholder="true"') + '>' : "")
        + "</span>"
        + '<span class="cc-rel-name">' + escape(other.name) + "</span>"
        + '<small class="cc-rel-sub">' + escape(sub) + "</small>"
        + "</button>";
    }).join("");
    return '<section class="cc-look-related" aria-label="' + escape(related.title) + '">'
      + '<div class="cc-look-related-head"><h4>' + escape(related.title) + '</h4><span>' + related.total + " 款关联</span></div>"
      + '<div class="cc-look-related-grid">' + cards + "</div></section>";
  }

  function detailMarkup(item, state) {
    if (!item) {
      return '<div class="cc-modal-dialog is-empty">'
        + '<div class="cc-modal-topbar"><span class="cc-modal-pos">未找到条目</span>'
        + '<button type="button" class="cc-modal-close" data-modal-close aria-label="关闭展台">' + closeIconSVG + '</button></div>'
        + '<div class="cc-look-empty"><h3 id="cc-modal-title" tabindex="-1">找不到此外观</h3><p>该条目可能不存在，可关闭返回图鉴浏览。</p>'
        + '<button type="button" data-modal-close>返回外观图鉴</button></div></div>';
    }

    const nav = getNeighbors(item, state);
    const tier = tierMeta.get(item.note);
    const badges = [];
    if (state.owned.active) {
      if (state.owned.ids.has(item.id)) {
        badges.push('<span class="cc-look-badge is-owned">✓ 当前村庄已拥有</span>');
      } else if (state.owned.unowned.has(item.id)) {
        badges.push('<span class="cc-look-badge is-unowned">当前村庄未拥有</span>');
      } else if (state.owned.trackable.has(item.category)) {
        badges.push('<span class="cc-look-badge">本次导出无法确认此项</span>');
      } else {
        badges.push('<span class="cc-look-badge is-untrackable">导出 JSON 未包含此类</span>');
      }
    }
    badges.push('<span class="cc-look-badge is-cat">' + escape(item.category) + "</span>");
    if (item.group && item.group !== item.category) {
      badges.push('<span class="cc-look-badge is-group">' + escape(item.group) + "</span>");
    }
    if (tier) {
      badges.push('<span class="cc-look-badge is-tier ' + tier.cls + '">' + escape(item.note) + "</span>");
    }
    if (item.region) {
      badges.push('<span class="cc-look-badge ' + regionBadgeClass(item.region) + '">' + escape(item.region) + "</span>");
    }

    const obs = item.obstacle;
    const resources = { Gold: "金币", Elixir: "圣水", Gold2: "夜金", Elixir2: "夜水" };
    const resourceText = (amount, key) => amount.toLocaleString("zh-CN") + " " + resources[key];
    const populatedFacts = [
      ...(obs ? [
        ["村庄与占地", obs.village + " · " + obs.width + " × " + obs.height + " 格"],
        ["移除费用", resourceText(obs.cost, obs.currency) + " · " + obs.seconds + " 秒"],
        ["移除奖励", resourceText(obs.loot, obs.reward)],
        ["国服编号", obs.cnId]
      ] : []),
      [obs ? "国际服编号" : "国际目录 ID", item.internationalId],
      item.released ? ["上线时间", item.released] : ["客户端记录月份", item.recorded],
      ["获取方式", item.availability],
      ["参考价格", item.price]
    ].filter(([, value]) => value);

    const details = populatedFacts.map(([label, value]) =>
      "<div><dt>" + label + "</dt><dd>" + escape(value) + "</dd></div>").join("");

    const proseNote = item.note && !tier ? item.note : "";

    const posLabel = nav.index >= 0
      ? "第 " + (nav.index + 1) + " / " + nav.total + " 款 · " + escape(state.group || state.category)
      : escape(item.group || item.category);

    const stageNav = nav.prev && nav.next
      ? '<button type="button" class="cc-modal-arrow is-prev" data-modal-jump="' + escape(nav.prev.id)
        + '" aria-label="上一款：' + escape(nav.prev.name) + '" title="上一款：' + escape(nav.prev.name) + ' (←)">' + prevIconSVG + '</button>'
        + '<button type="button" class="cc-modal-arrow is-next" data-modal-jump="' + escape(nav.next.id)
        + '" aria-label="下一款：' + escape(nav.next.name) + '" title="下一款：' + escape(nav.next.name) + ' (→)">' + nextIconSVG + '</button>'
      : "";

    const footerNav = nav.prev && nav.next
      ? '<div class="cc-modal-stepbar">'
        + '<button type="button" class="cc-modal-step" data-modal-jump="' + escape(nav.prev.id) + '">'
        + '<span class="cc-step-ico" aria-hidden="true">' + prevIconSVG + '</span><span><small>上一款</small><b>' + escape(nav.prev.name) + "</b></span></button>"
        + '<button type="button" class="cc-modal-step is-next" data-modal-jump="' + escape(nav.next.id) + '">'
        + '<span><small>下一款</small><b>' + escape(nav.next.name) + '</b></span><span class="cc-step-ico" aria-hidden="true">' + nextIconSVG + '</span></button>'
        + "</div>"
      : "";

    return '<div class="cc-modal-dialog">'
      + '<div class="cc-modal-topbar">'
      + '<span class="cc-modal-pos">' + posLabel + "</span>"
      + '<div class="cc-modal-actions">'
      + '<span class="cc-modal-kbd-hint" aria-hidden="true">← / → 切换 · Esc 关闭</span>'
      + '<button type="button" class="cc-modal-copy" data-copy-link>复制链接</button>'
      + '<button type="button" class="cc-modal-close" data-modal-close aria-label="关闭展台">' + closeIconSVG + '</button>'
      + "</div></div>"
      + '<div class="cc-modal-body">'
      + '<article class="cc-look-detail-card">'
      + '<div class="cc-look-stage-wrap">' + renderMedia(item, state, true) + stageNav + "</div>"
      + '<div class="cc-look-details">'
      + '<div class="cc-look-detail-head"><h3 id="cc-modal-title" tabindex="-1">' + escape(item.name) + "</h3>"
      + (item.english && item.english !== item.name ? '<p class="cc-look-english" lang="en">' + escape(item.english) + "</p>" : "")
      + '<div class="cc-look-badges">' + badges.join("") + "</div></div>"
      + (details ? '<dl class="cc-look-facts">' + details + "</dl>" : "")
      + (proseNote ? '<p class="cc-look-note">' + escape(proseNote) + "</p>" : "")
      + "</div></article>"
      + renderRelatedStrip(item, state)
      + footerNav
      + "</div></div>";
  }

  function syncBodyModalLock(open) {
    document.body.classList.toggle("cc-modal-open", Boolean(open));
  }

  function closeModal(state) {
    if (!state.activeId) return;
    if (history.state?.wikiAppearanceModal) {
      history.back();
    } else {
      location.replace(indexHash);
    }
  }

  function jumpToItemInModal(state, targetId) {
    if (!targetId || targetId === state.activeId) return;
    history.replaceState(history.state, "", itemHash(targetId));
    moveView(state, targetId);
  }

  function moveView(state, id) {
    if (id === "obstacles") {
      if (state.category !== obstacles) {
        state.category = obstacles;
        state.group = "";
        updateGallery(state);
      }
      id = "";
    } else if (!id && state.category === obstacles && globalThis.location?.hash === indexHash) {
      state.category = all;
      state.group = "";
      updateGallery(state);
    }
    if (state.pendingCard === id && id) {
      history.replaceState({ ...history.state, wikiAppearanceModal: true }, "");
    }
    state.pendingCard = "";
    if (id === state.activeId) return;
    const wasDetail = Boolean(state.activeId);
    state.activeId = id;
    if (id) {
      state.gallery.hidden = false;
      state.detail.innerHTML = detailMarkup(state.byId.get(id), state);
      if (!state.detail.open) state.detail.showModal();
      syncBodyModalLock(true);
      requestAnimationFrame(() => {
        if (state.activeId !== id || !state.root.getClientRects().length) return;
        const body = state.detail.querySelector(".cc-modal-body");
        if (body) body.scrollTop = 0;
        state.detail.querySelector("#cc-modal-title, h3")?.focus({ preventScroll: true });
      });
      return;
    }
    if (state.detail.open) state.detail.close();
    state.detail.replaceChildren();
    syncBodyModalLock(false);
    if (!wasDetail) return;
    const previousId = state.clicked;
    state.clicked = "";
    requestAnimationFrame(() => {
      if (state.activeId || !state.root.getClientRects().length) return;
      const previousCard = previousId
        ? Array.from(state.results.querySelectorAll("[data-item]")).find(card => card.dataset.item === previousId)
        : null;
      (previousCard || state.galleryTitle).focus({ preventScroll: true });
    });
  }

  function recoverImage(event, state) {
    const img = event.target;
    const media = img.closest?.(".cc-look-media, .cc-rel-thumb");
    if (!media || img.hidden) return;
    const source = img.getAttribute("src");
    if (source && !img.dataset.placeholder && !state.brokenImages.has(source)) {
      state.brokenImages.add(source);
      if (state.withImage && !state.imageRefresh) {
        state.imageRefresh = requestAnimationFrame(() => {
          state.imageRefresh = 0;
          updateGallery(state);
        });
      }
    }
    const alternate = img.dataset.alternate;
    img.style?.removeProperty("translate");
    if (alternate && !state.brokenImages.has(alternate)) {
      delete img.dataset.alternate;
      img.src = alternate;
      return;
    }
    media.dataset.missing = "true";
    media.closest(".cc-look-card")?.setAttribute("data-missing-card", "true");
    const missingBadge = media.querySelector(".cc-look-missing");
    if (missingBadge) missingBadge.hidden = false;
    img.alt = "";
    if (state.placeholder && img.dataset.placeholder !== "true") {
      img.dataset.placeholder = "true";
      img.src = state.placeholder;
    } else {
      img.hidden = true;
    }
  }

  function bindGlobalListeners() {
    if (globalListenersBound) return;
    globalListenersBound = true;
    document.addEventListener("keydown", event => {
      if (!current?.detail.open || !current.activeId) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = event.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal(current);
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const item = current.byId.get(current.activeId);
        if (!item) return;
        const nav = getNeighbors(item, current);
        const target = event.key === "ArrowLeft" ? nav.prev : nav.next;
        if (target) {
          event.preventDefault();
          jumpToItemInModal(current, target.id);
        }
      }
    });
    window.addEventListener("hashchange", () => {
      if (current?.activeId && !location.hash.startsWith(indexHash + "/")) moveView(current, "");
    });
    window.addEventListener("coc:village-change", () => {
      if (!current) return;
      current.ownStatus = "";
      current.ownStatusError = false;
      current.owned = readOwnedState();
      if (!current.owned.active) current.ownFilter = "all";
      renderOwnedBar(current);
      updateGallery(current);
      if (current.activeId && current.detail.open) {
        current.detail.innerHTML = detailMarkup(current.byId.get(current.activeId), current);
      }
    });
  }

  function mount(root, id = "") {
    if (!root) return;
    bindGlobalListeners();
    if (mounted.has(root)) {
      current = mounted.get(root);
      moveView(current, id);
      return;
    }

    const catalog = globalThis.COCCosmeticCatalog || {};
    const data = prepare(Array.isArray(catalog.items) ? catalog.items : []);
    const categories = ordered(data.list.map(item => item.section), categoryOrder);
    const groups = new Map([
      [hero, ordered(data.list.filter(item => item.section === hero).map(item => item.sectionGroup), heroGroups)],
      [scenery, ordered(data.list.filter(item => item.section === scenery).map(item => item.sectionGroup), sceneGroups)],
      [obstacles, ordered(data.list.filter(item => item.section === obstacles).map(item => item.sectionGroup), obstacleGroups)]
    ]);
    const regions = ordered(data.list.map(item => item.region), ["两服共有", "国服专属", "国服已收录", "国际服", "跨服待核", "国服隐藏配置"]);
    const withImageTotal = data.list.filter(item => Boolean(item.image)).length;
    const regionOptions = regions.map(region => '<option value="' + escape(region) + '">' + escape(region) + "</option>").join("");
    const sortOptionsHtml = sortOptions.map(([val, label]) => '<option value="' + val + '">' + label + "</option>").join("");
    root.innerHTML = '<section class="cc-look"><div class="cc-look-index" data-gallery>'
      + '<header class="cc-look-header"><h2>外观图鉴</h2><p>' + data.list.length + " 款外观"
      + ' <span aria-hidden="true">·</span> 已收录图 ' + withImageTotal + " 款"
      + (catalog.asOf ? ' <span aria-hidden="true">·</span> 更新于 ' + escape(catalog.asOf) : "") + '</p><a class="cc-sneak" href="#wiki/upcoming/cn-hangar-heroes">极械狂潮原图 →</a></header>'
      + '<div class="cc-look-controls"><div class="cc-look-searcher" role="search">' + searchIconSVG
      + '<input type="search" aria-label="搜索外观" placeholder="搜外观、英雄或年份" data-search>'
      + '<kbd class="cc-search-kbd" aria-hidden="true">/</kbd>'
      + '<button type="button" aria-label="清空搜索" data-clear hidden>' + closeIconSVG + '</button></div>'
      + '<select id="appearance-sort" class="cc-look-sort" aria-label="外观排序方式" data-sort>' + sortOptionsHtml + "</select>"
      + (regions.length > 1 ? '<select id="appearance-region" class="cc-look-region" aria-label="外观适用版本" data-region><option value="">全部版本</option>'
        + regionOptions + "</select>" : '<select data-region data-native-select="true" hidden aria-label="外观适用版本"><option value="">全部版本</option></select>')
      + '<label class="cc-look-toggle"><input type="checkbox" data-has-image><span>仅有图</span></label></div>'
      + '<div class="cc-own-bar" data-own-bar></div>'
      + '<div class="cc-look-layout"><nav class="cc-look-nav" aria-label="外观分类" data-nav></nav>'
      + '<div class="cc-look-content"><nav class="cc-look-subbar" aria-label="外观子分类" data-subnav hidden></nav>'
      + '<header class="cc-look-results-header"><h3 tabindex="-1" data-title></h3>'
      + '<div class="cc-look-results-meta"><button type="button" class="cc-look-reset-chip" data-reset-inline hidden>重置筛选</button>'
      + '<p aria-live="polite" data-count></p></div></header><div data-results></div></div></div></div>'
      + '<dialog class="cc-look-modal" data-detail aria-labelledby="cc-modal-title"></dialog></section>';

    const search = root.querySelector("[data-search]");
    const state = {
      ...data, root, categories, groups, placeholder: assetPath(catalog.placeholder), activeId: null, pendingCard: "",
      category: id === "obstacles" ? obstacles : all, group: "", region: "", sort: "time-desc", withImage: false, ownFilter: "all", queryTokens: [], clicked: "",
      visibleOrdered: [], brokenImages: new Set(), search,
      owned: readOwnedState(), pasteOpen: false, ownStatus: "", ownStatusError: false,
      ownBar: root.querySelector("[data-own-bar]"),
      gallery: root.querySelector("[data-gallery]"), nav: root.querySelector("[data-nav]"),
      subnav: root.querySelector("[data-subnav]"),
      galleryTitle: root.querySelector("[data-title]"), summary: root.querySelector("[data-count]"),
      resetInline: root.querySelector("[data-reset-inline]"),
      detail: root.querySelector("[data-detail]"), results: root.querySelector("[data-results]"),
      sortControl: root.querySelector("[data-sort]"),
      regionControl: root.querySelector("[data-region]"), hasImage: root.querySelector("[data-has-image]"),
      clear: root.querySelector("[data-clear]")
    };
    mounted.set(root, state);
    current = state;

    const updateSearch = () => {
      state.queryTokens = state.search.value.trim().split(/\s+/).map(normalize).filter(Boolean);
      updateGallery(state);
    };
    search.addEventListener("input", updateSearch);
    state.clear.addEventListener("click", () => {
      search.value = "";
      updateSearch();
      search.focus();
    });
    state.resetInline?.addEventListener("click", () => resetFilters(state));
    state.sortControl.addEventListener("change", () => {
      state.sort = state.sortControl.value || "time-desc";
      updateGallery(state);
    });
    state.regionControl.addEventListener("change", () => {
      state.region = state.regionControl.value;
      updateGallery(state);
    });
    state.hasImage.addEventListener("change", () => {
      state.withImage = state.hasImage.checked;
      updateGallery(state);
    });
    function applyVillageText(raw) {
      const store = globalThis.COCVillageStore;
      if (!store?.set) return;
      try {
        store.set(raw, { source: "appearance" });
        state.owned = readOwnedState();
        state.pasteOpen = false;
        state.ownStatusError = false;
        state.ownStatus = "已点亮 " + state.owned.ids.size + " 款外观，并同步到「村庄进度」。";
        renderOwnedBar(state);
        updateGallery(state);
      } catch (err) {
        state.pasteOpen = true;
        state.ownStatusError = true;
        state.ownStatus = err.message || "村庄 JSON 格式无效。";
        renderOwnedBar(state);
        state.ownBar.querySelector?.("[data-own-textarea]")?.focus?.();
      }
    }
    state.ownBar?.addEventListener("click", async event => {
      const target = event.target;
      if (!target || typeof target.closest !== "function") return;
      const toggle = target.closest("[data-own-expand]");
      if (toggle) {
        state.importExpanded = toggle.getAttribute("aria-expanded") !== "true";
        toggle.setAttribute("aria-expanded", String(state.importExpanded));
        return;
      }
      const filterBtn = target.closest("[data-own-filter]");
      if (filterBtn) {
        state.ownFilter = filterBtn.dataset.ownFilter || "all";
        state.ownStatus = "";
        renderOwnedBar(state);
        updateGallery(state);
        state.ownBar.querySelector?.('[data-own-filter][aria-pressed="true"]')?.focus?.({ preventScroll: true });
        return;
      }
      if (target.closest("[data-own-clipboard]")) {
        const store = globalThis.COCVillageStore;
        if (!store?.readClipboardText) {
          state.pasteOpen = true;
          state.ownStatusError = true;
          state.ownStatus = "请直接粘贴游戏导出的村庄 JSON。";
          renderOwnedBar(state);
          return;
        }
        const res = await store.readClipboardText();
        if (!res.ok) {
          state.pasteOpen = true;
          state.ownStatusError = true;
          state.ownStatus = res.message;
          renderOwnedBar(state);
          state.ownBar.querySelector?.("[data-own-textarea]")?.focus?.();
          return;
        }
        applyVillageText(res.text);
        return;
      }
      if (target.closest("[data-own-paste-toggle]")) {
        state.pasteOpen = !state.pasteOpen;
        state.ownStatus = "";
        renderOwnedBar(state);
        if (state.pasteOpen) state.ownBar.querySelector?.("[data-own-textarea]")?.focus?.();
        return;
      }
      if (target.closest("[data-own-paste-cancel]")) {
        state.pasteOpen = false;
        state.ownStatus = "";
        renderOwnedBar(state);
        return;
      }
      if (target.closest("[data-own-paste-apply]")) {
        const area = state.ownBar.querySelector?.("[data-own-textarea]");
        applyVillageText(area?.value || "");
        return;
      }
      if (target.closest("[data-own-share]")) {
        if (state.owned.active && globalThis.COCShareCard?.openCosmeticsCard) {
          globalThis.COCShareCard.openCosmeticsCard({
            items: state.list,
            ownedIds: state.owned.ids,
            tag: state.owned.tag,
            counts: collectionCounts(state)
          });
        }
        return;
      }
      if (target.closest("[data-own-clear]")) {
        globalThis.COCVillageStore?.clear?.({ source: "appearance" });
        state.owned = readOwnedState();
        state.ownFilter = "all";
        state.pasteOpen = false;
        state.ownStatusError = false;
        state.ownStatus = "已清除当前点亮状态。";
        renderOwnedBar(state);
        updateGallery(state);
      }
    });
    const onNavClick = event => {
      const button = event.target.closest("[data-category]");
      if (!button) return;
      state.category = button.dataset.category;
      state.group = button.dataset.group;
      syncCategoryHash(state.category);
      updateGallery(state);
      const host = event.currentTarget;
      host.querySelector("[aria-pressed='true']")?.focus({ preventScroll: true });
    };
    state.nav.addEventListener("click", onNavClick);
    state.subnav.addEventListener("click", onNavClick);

    // Lightbox modal interactions: backdrop close, × close, prev/next/related jump, copy link
    state.detail.addEventListener("cancel", event => {
      event.preventDefault();
      closeModal(state);
    });
    state.detail.addEventListener("click", event => {
      if (event.target === state.detail || event.target.closest("[data-modal-close]")) {
        event.preventDefault();
        closeModal(state);
        return;
      }
      const jump = event.target.closest("[data-modal-jump]");
      if (jump) {
        event.preventDefault();
        jumpToItemInModal(state, jump.dataset.modalJump);
        return;
      }
      const copyBtn = event.target.closest("[data-copy-link]");
      if (copyBtn) {
        if (!navigator.clipboard?.writeText) {
          copyBtn.textContent = "请从地址栏复制";
          return;
        }
        navigator.clipboard.writeText(location.href).then(() => {
          copyBtn.textContent = "已复制 ✓";
          copyBtn.classList.add("is-copied");
          setTimeout(() => {
            if (!copyBtn.isConnected) return;
            copyBtn.textContent = "复制链接";
            copyBtn.classList.remove("is-copied");
          }, 1600);
        }).catch(() => {
          copyBtn.textContent = "请从地址栏复制";
        });
      }
    });

    state.results.addEventListener("click", event => {
      if (event.target.closest("[data-reset]")) {
        resetFilters(state);
        return;
      }
      const card = event.target.closest("[data-item]");
      if (!card || event.button !== 0 || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      state.clicked = card.dataset.item;
      state.pendingCard = card.dataset.item;
    });
    root.addEventListener("error", event => recoverImage(event, state), true);
    renderOwnedBar(state);
    updateGallery(state);
    moveView(state, id);
  }

  function navigate(id = "") {
    if (current) moveView(current, id);
  }

  globalThis.COCCosmetics = Object.freeze({ mount, navigate });
})();
