/* Client-side high-DPI Clash share card generator for Village Progress & Owned Cosmetics. */
(() => {
  'use strict';

  const DEFAULT_SITE_HOST = 'coc.riordon.xyz';
  const FONT_SANS = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, -apple-system, sans-serif';
  const FONT_MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace';
  const whole = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
  const fixed1 = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
  const assetUrl = path => globalThis.COCAssetUrl ? globalThis.COCAssetUrl(path) : path;

  function clientVersionPair() {
    return globalThis.document?.getElementById('client-version-pair')?.textContent.trim() || '';
  }

  function getSiteHost() {
    try {
      const { protocol, host, pathname } = globalThis.location || {};
      if ((protocol === 'https:' || protocol === 'http:') && host && !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)) {
        const cleanPath = String(pathname || '').replace(/\/index\.html$/i, '').replace(/\/+$/, '');
        return host + cleanPath;
      }
    } catch { /* Fallback to default production host. */ }
    return DEFAULT_SITE_HOST;
  }

  function formatDays(seconds) {
    return Number.isFinite(seconds) ? fixed1.format(seconds / 86400) + ' 天' : '—';
  }

  function formatDateShort(ts) {
    const d = ts ? new Date(ts * 1000) : new Date();
    if (Number.isNaN(d.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function loadImage(src) {
    return new Promise(resolve => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function fitText(ctx, text, maxWidth) {
    const str = String(text ?? '');
    if (ctx.measureText(str).width <= maxWidth) return str;
    let out = str;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
      out = out.slice(0, -1);
    }
    return out + '…';
  }

  function drawContain(ctx, img, x, y, w, h) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function drawShieldVector(ctx, x, y, w, h) {
    const cx = x + w / 2;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, y + 1);
    ctx.lineTo(x + w - 2, y + h * 0.22);
    ctx.lineTo(x + w - 3, y + h * 0.58);
    ctx.quadraticCurveTo(x + w - 5, y + h * 0.84, cx, y + h - 1);
    ctx.quadraticCurveTo(x + 5, y + h * 0.84, x + 3, y + h * 0.58);
    ctx.lineTo(x + 2, y + h * 0.22);
    ctx.closePath();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#ffe37d');
    g.addColorStop(0.55, '#dfa025');
    g.addColorStop(1, '#9a5b08');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Inner crossed sword/star emblem
    ctx.fillStyle = '#2d1802';
    ctx.beginPath();
    ctx.moveTo(cx, y + h * 0.26);
    ctx.lineTo(cx + w * 0.14, y + h * 0.5);
    ctx.lineTo(cx, y + h * 0.74);
    ctx.lineTo(cx - w * 0.14, y + h * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawTownHallVector(ctx, x, y, w, h, thLevel) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.save();
    // Subtle battlement roof silhouette
    const roofGrad = ctx.createLinearGradient(x, y + 8, x, y + h - 8);
    roofGrad.addColorStop(0, '#fde68a');
    roofGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.moveTo(cx, y + 9);
    ctx.lineTo(x + w - 11, y + 25);
    ctx.lineTo(x + w - 16, y + 25);
    ctx.lineTo(x + w - 16, y + 32);
    ctx.lineTo(x + 16, y + 32);
    ctx.lineTo(x + 16, y + 25);
    ctx.lineTo(x + 11, y + 25);
    ctx.closePath();
    ctx.fill();

    // Bold TH level badge
    ctx.fillStyle = '#fffbeb';
    ctx.font = '800 22px ' + FONT_MONO;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(thLevel || '?'), cx, cy + 12);
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 10px ' + FONT_SANS;
    ctx.fillText('大本营', cx, y + h - 11);
    ctx.restore();
  }

  function drawCosmeticsVector(ctx, x, y, w, h) {
    const cx = x + w / 2;
    ctx.save();
    const g = ctx.createLinearGradient(x, y + 12, x, y + h - 12);
    g.addColorStop(0, '#a7f3d0');
    g.addColorStop(1, '#10b981');
    ctx.fillStyle = g;
    // Crown silhouette
    ctx.beginPath();
    ctx.moveTo(x + 16, y + h - 22);
    ctx.lineTo(x + 13, y + 26);
    ctx.lineTo(x + 26, y + 36);
    ctx.lineTo(cx, y + 18);
    ctx.lineTo(x + w - 26, y + 36);
    ctx.lineTo(x + w - 13, y + 26);
    ctx.lineTo(x + w - 16, y + h - 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ecfdf5';
    ctx.font = '700 11px ' + FONT_SANS;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('外观图鉴', cx, y + h - 11);
    ctx.restore();
  }

  function drawOreGemVector(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.86, cy - r * 0.25);
    ctx.lineTo(cx + r * 0.56, cy + r * 0.92);
    ctx.lineTo(cx - r * 0.56, cy + r * 0.92);
    ctx.lineTo(cx - r * 0.86, cy - r * 0.25);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Inner specular facet
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.65);
    ctx.lineTo(cx + r * 0.42, cy - r * 0.15);
    ctx.lineTo(cx, cy + r * 0.35);
    ctx.lineTo(cx - r * 0.42, cy - r * 0.15);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fill();
    ctx.restore();
  }

  function drawFrameAndFooter(ctx, W, H, { subtitle, siteHost, shieldImg, accent }) {
    // Base obsidian-parchment card backdrop
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#131d2c');
    bg.addColorStop(0.55, '#192638');
    bg.addColorStop(1, accent === 'emerald' ? '#132a27' : '#162c32');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle radial gold glow top-right
    const glow = ctx.createRadialGradient(W * 0.86, 60, 10, W * 0.86, 60, 420);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Subtle diagonal watermark pattern
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 226, 150, 0.032)';
    ctx.lineWidth = 1;
    for (let x = -H; x < W + H; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + H, H);
      ctx.stroke();
    }
    ctx.restore();

    // Outer molten-gold frame
    roundRect(ctx, 14, 14, W - 28, H - 28, 22);
    ctx.strokeStyle = accent === 'emerald' ? '#34d399' : '#dfa025';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    roundRect(ctx, 20, 20, W - 40, H - 40, 17);
    ctx.strokeStyle = 'rgba(255, 232, 170, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Footer bar
    const fy = H - 84;
    roundRect(ctx, 36, fy, W - 72, 52, 13);
    ctx.fillStyle = 'rgba(8, 14, 24, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();

    let textX = 90;
    if (shieldImg) {
      drawContain(ctx, shieldImg, 48, fy + 9, 32, 34);
    } else {
      drawShieldVector(ctx, 50, fy + 10, 28, 32);
    }
    ctx.fillStyle = '#fffbeb';
    ctx.font = '700 16px ' + FONT_SANS;
    ctx.textBaseline = 'middle';
    ctx.fillText('部落冲突国服工具站', textX, fy + 19);

    ctx.fillStyle = '#9fb3c8';
    ctx.font = '500 12.5px ' + FONT_SANS;
    ctx.fillText(subtitle, textX, fy + 38);

    // Site URL golden badge on right
    const urlLabel = siteHost;
    ctx.font = '800 15px ' + FONT_MONO;
    const uw = ctx.measureText(urlLabel).width + 30;
    const ux = W - 48 - uw;
    roundRect(ctx, ux, fy + 10, uw, 32, 999);
    const pillGrad = ctx.createLinearGradient(ux, fy + 10, ux, fy + 42);
    pillGrad.addColorStop(0, '#ffe37d');
    pillGrad.addColorStop(1, '#d99518');
    ctx.fillStyle = pillGrad;
    ctx.fill();

    ctx.fillStyle = '#2d1802';
    ctx.textAlign = 'center';
    ctx.fillText(urlLabel, ux + uw / 2, fy + 26.5);
    ctx.textAlign = 'left';
  }

  function pickShowcaseCosmetics(items, ownedIds) {
    const owned = items.filter(it => ownedIds.has(it.id) && it.image);
    const score = it => {
      let s = 0;
      if (it.note === '传奇档') s += 40;
      else if (it.note === '黄金档') s += 20;
      if (it.region === '国服专属') s += 30;
      if (it.category === '英雄皮肤') s += 16;
      else if (it.section === '场景') s += 14;
      else if (it.category === '战宠皮肤' || it.category === '兵种皮肤') s += 10;
      return s;
    };
    return owned.sort((a, b) => score(b) - score(a) || String(b.dateKey || '').localeCompare(String(a.dateKey || ''))).slice(0, 12);
  }

  async function renderProgressCanvas(payload, { hideTag = true, allowImages = true } = {}) {
    const { snapshot, report, isLive, builders = 6, target = 'current', discount = 0 } = payload;
    const W = 960;
    const homePermGroups = (report.groups || []).filter(g => g.village === 'home' && g.permanent);
    const equipGroup = (report.groups || []).find(g => g.village === 'home' && g.category === 'equipment');
    const hasOres = Boolean(equipGroup?.totalCosts?.CommonOre || equipGroup?.totalCosts?.RareOre || equipGroup?.totalCosts?.EpicOre);
    const groupRows = Math.ceil(homePermGroups.length / 2);
    const rowStep = 64;
    const H = 304 + groupRows * rowStep + (hasOres ? 116 : 0) + 96;

    const canvas = document.createElement('canvas');
    const scale = 2;
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    const thAssetPath = globalThis.COCWikiLevelIcons?.get?.(1000001, report.townHall) || 'assets/wiki/1000001.webp';
    const [shieldImg, thImg, commonOreImg, rareOreImg, epicOreImg] = allowImages
      ? await Promise.all([
          loadImage(assetUrl('assets/icons/clash-shield.png')),
          loadImage(assetUrl(thAssetPath)),
          loadImage(assetUrl('assets/wiki/res-CommonOre.webp')),
          loadImage(assetUrl('assets/wiki/res-RareOre.webp')),
          loadImage(assetUrl('assets/wiki/res-EpicOre.webp'))
        ])
      : [null, null, null, null, null];

    const siteHost = getSiteHost();
    drawFrameAndFooter(ctx, W, H, {
      subtitle: '礼包性价比 · 国服Wiki · 村庄进度 · 外观图鉴一键点亮（纯本机零上传）',
      siteHost,
      shieldImg,
      accent: 'gold'
    });

    // Header
    roundRect(ctx, 36, 36, 74, 74, 16);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (thImg) drawContain(ctx, thImg, 44, 44, 58, 58);
    else drawTownHallVector(ctx, 36, 36, 74, 74, report.townHall);

    const title = '家乡 ' + (report.townHall ?? '—') + ' 本' + (report.builderHall ? ' · 夜世界 ' + report.builderHall + ' 本' : '');
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px ' + FONT_SANS;
    ctx.textBaseline = 'top';
    ctx.fillText(title, 126, 40);

    // Header pills
    const pills = [];
    if (!hideTag && snapshot?.tag) pills.push({ text: snapshot.tag, bg: 'rgba(245,158,11,0.22)', bd: 'rgba(251,191,36,0.48)', fg: '#fde68a' });
    pills.push({ text: target === 'max' ? '目标：满 19 本' : '目标：满当前大本', bg: 'rgba(59,130,246,0.22)', bd: 'rgba(96,165,250,0.45)', fg: '#bfdbfe' });
    pills.push({ text: isLive ? '● 实时推演' : '导出快照', bg: isLive ? 'rgba(22,163,74,0.24)' : 'rgba(148,163,184,0.2)', bd: isLive ? 'rgba(74,222,128,0.5)' : 'rgba(148,163,184,0.4)', fg: isLive ? '#bbf7d0' : '#e2e8f0' });
    if (discount > 0) pills.push({ text: '黄金令牌 -' + discount + '%', bg: 'rgba(234,179,8,0.22)', bd: 'rgba(250,204,21,0.48)', fg: '#fef08a' });

    let px = 126;
    ctx.font = '700 13px ' + FONT_SANS;
    for (const p of pills) {
      const pw = ctx.measureText(p.text).width + 20;
      roundRect(ctx, px, 79, pw, 26, 999);
      ctx.fillStyle = p.bg;
      ctx.fill();
      ctx.strokeStyle = p.bd;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = p.fg;
      ctx.textBaseline = 'middle';
      ctx.fillText(p.text, px + 10, 92.5);
      px += pw + 8;
    }

    // Version & date right-aligned
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 14px ' + FONT_MONO;
    ctx.fillText(clientVersionPair(), W - 40, 44);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 12.5px ' + FONT_MONO;
    ctx.fillText('生成于 ' + formatDateShort(), W - 40, 68);
    ctx.textAlign = 'left';

    // 4 KPI Cards
    const petGroup = (report.groups || []).find(g => g.village === 'home' && g.category === 'pet');
    const labReady = ['units', 'siege_machines', 'spells'].some(k => Array.isArray(snapshot?.[k]));
    const kpis = [
      { label: '家乡工人总工时', val: formatDays(report.builderSeconds), sub: '建筑、陷阱与英雄剩余', color: '#22c55e' },
      { label: '理论并行工期', val: fixed1.format(report.builderDays || 0) + ' 天', sub: builders + ' 工人并行估算', color: '#3b82f6' },
      { label: '实验室剩余工期', val: labReady ? fixed1.format(report.researchDays || 0) + ' 天' : '未提供', sub: '兵种、小队、攻城与法术', color: '#a855f7' },
      { label: '战宠剩余时间', val: Array.isArray(snapshot?.pets) ? formatDays(petGroup?.seconds ?? 0) : '未提供', sub: '战宠小屋独立队列', color: '#06b6d4' }
    ];
    const kpiW = (W - 72 - 36) / 4;
    const kpiY = 132;
    kpis.forEach((k, idx) => {
      const kx = 36 + idx * (kpiW + 12);
      roundRect(ctx, kx, kpiY, kpiW, 102, 14);
      ctx.fillStyle = 'rgba(255, 253, 248, 0.96)';
      ctx.fill();
      // Top accent bar
      roundRect(ctx, kx, kpiY, kpiW, 6, 4);
      ctx.fillStyle = k.color;
      ctx.fill();

      ctx.fillStyle = '#475569';
      ctx.font = '700 13px ' + FONT_SANS;
      ctx.textBaseline = 'top';
      ctx.fillText(k.label, kx + 14, kpiY + 18);

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 24px ' + FONT_MONO;
      ctx.fillText(fitText(ctx, k.val, kpiW - 26), kx + 14, kpiY + 42);

      ctx.fillStyle = '#64748b';
      ctx.font = '500 12px ' + FONT_SANS;
      ctx.fillText(fitText(ctx, k.sub, kpiW - 26), kx + 14, kpiY + 76);
    });

    // Section title: Category Progress
    let curY = 256;
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 15px ' + FONT_SANS;
    ctx.textBaseline = 'top';
    ctx.fillText('◆ 家乡常驻分类进度', 38, curY);
    curY += 28;

    const colW = (W - 72 - 14) / 2;
    homePermGroups.forEach((g, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const gx = 36 + col * (colW + 14);
      const gy = curY + row * rowStep;
      const pct = Number.isFinite(g.progress) ? Math.max(0, Math.min(100, g.progress)) : 0;
      const barColor = pct >= 99.95 ? '#22c55e' : pct >= 75 ? '#3b82f6' : pct >= 45 ? '#f59e0b' : '#f97316';
      let detail = '剩余 ' + formatDays(g.seconds);
      if (g.category === 'wall') detail = '已满 ' + whole.format(g.completeCount) + ' / ' + whole.format(g.count) + ' 块';
      else if (!g.totalSeconds) detail = '已满 ' + whole.format(g.completeCount) + ' / ' + whole.format(g.count) + ' 项';

      roundRect(ctx, gx, gy, colW, 54, 12);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.065)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 232, 170, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 15px ' + FONT_SANS;
      ctx.textBaseline = 'top';
      ctx.fillText(g.name, gx + 14, gy + 9);
      const nameW = ctx.measureText(g.name).width;

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 12px ' + FONT_SANS;
      ctx.fillText(detail, Math.max(gx + 104, gx + 14 + nameW + 12), gy + 11);

      ctx.textAlign = 'right';
      ctx.fillStyle = pct >= 99.95 ? '#4ade80' : '#fde68a';
      ctx.font = '800 15px ' + FONT_MONO;
      ctx.fillText(fixed1.format(pct) + '%', gx + colW - 14, gy + 9);
      ctx.textAlign = 'left';

      // Progress track
      const bx = gx + 14, by = gy + 36, bw = colW - 28, bh = 8;
      roundRect(ctx, bx, by, bw, bh, 999);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
      ctx.fill();
      if (pct > 0) {
        roundRect(ctx, bx, by, Math.max(8, bw * pct / 100), bh, 999);
        ctx.fillStyle = barColor;
        ctx.fill();
      }
    });

    curY += groupRows * rowStep + 12;

    // Equipment Ore Summary Row
    if (hasOres) {
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 15px ' + FONT_SANS;
      ctx.fillText('◆ 英雄装备三色矿石进度' + (discount > 0 ? ' · 不计黄金令牌减免' : ''), 38, curY);
      curY += 26;

      const ores = [
        { key: 'CommonOre', name: '闪亮矿石', color: '#38bdf8', img: commonOreImg },
        { key: 'RareOre', name: '璀璨矿石', color: '#c084fc', img: rareOreImg },
        { key: 'EpicOre', name: '星辉矿石', color: '#fbbf24', img: epicOreImg }
      ];
      const oreW = (W - 72 - 24) / 3;
      ores.forEach((o, i) => {
        const ox = 36 + i * (oreW + 12);
        const total = equipGroup.totalCosts?.[o.key] || 0;
        const rem = equipGroup.costs?.[o.key] || 0;
        const spent = Math.max(0, total - rem);
        const pct = total ? Math.max(0, Math.min(100, spent / total * 100)) : 100;

        roundRect(ctx, ox, curY, oreW, 76, 12);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.065)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const tx = ox + 40;
        if (o.img) drawContain(ctx, o.img, ox + 12, curY + 12, 22, 22);
        else drawOreGemVector(ctx, ox + 23, curY + 23, 9.5, o.color);
        ctx.fillStyle = '#f1f5f9';
        ctx.font = '700 14px ' + FONT_SANS;
        ctx.fillText(o.name, tx, curY + 15);

        ctx.textAlign = 'right';
        ctx.fillStyle = o.color;
        ctx.font = '800 14px ' + FONT_MONO;
        ctx.fillText(fixed1.format(pct) + '%', ox + oreW - 14, curY + 15);
        ctx.textAlign = 'left';

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 12px ' + FONT_MONO;
        ctx.fillText('还差 ' + whole.format(rem), ox + 14, curY + 40);

        roundRect(ctx, ox + 14, curY + 59, oreW - 28, 7, 999);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
        ctx.fill();
        if (pct > 0) {
          roundRect(ctx, ox + 14, curY + 59, Math.max(6, (oreW - 28) * pct / 100), 7, 999);
          ctx.fillStyle = o.color;
          ctx.fill();
        }
      });
    }

    return canvas;
  }

  async function renderCosmeticsCanvas(payload, { hideTag = true, allowImages = true } = {}) {
    const { items, ownedIds, tag, counts } = payload;
    const showcase = pickShowcaseCosmetics(items, ownedIds);
    const hasGrid = showcase.length > 0;
    const rows = hasGrid ? Math.ceil(showcase.length / 6) : 0;
    const W = 960;
    const H = 266 + (hasGrid ? 34 + rows * 168 : 0) + 96;

    const canvas = document.createElement('canvas');
    const scale = 2;
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    const [shieldImg, queenImg, ...thumbs] = allowImages
      ? await Promise.all([
          loadImage(assetUrl('assets/icons/clash-shield.png')),
          loadImage(assetUrl('assets/wiki/28000001.webp')),
          ...showcase.map(it => loadImage(it.image))
        ])
      : [null, null];

    const siteHost = getSiteHost();
    drawFrameAndFooter(ctx, W, H, {
      subtitle: items.length + ' 款外观图鉴 · 导入村庄 JSON 一键点亮 · 免费无广',
      siteHost,
      shieldImg,
      accent: 'emerald'
    });

    // Header
    roundRect(ctx, 36, 36, 74, 74, 16);
    ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (queenImg) drawContain(ctx, queenImg, 44, 44, 58, 58);
    else drawCosmeticsVector(ctx, 36, 36, 74, 74);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 27px ' + FONT_SANS;
    ctx.textBaseline = 'top';
    ctx.fillText('我的部落冲突外观藏品', 126, 40);

    let px = 126;
    const subPills = [];
    if (!hideTag && tag) subPills.push({ text: tag, bg: 'rgba(245,158,11,0.22)', bd: 'rgba(251,191,36,0.48)', fg: '#fde68a' });
    if (counts.legend > 0) subPills.push({ text: '传奇档 ' + counts.legend + ' 款', bg: 'rgba(139,92,246,0.26)', bd: 'rgba(196,181,253,0.48)', fg: '#ede9fe' });
    if (counts.cn > 0) subPills.push({ text: '国服专属 ' + counts.cn + ' 款', bg: 'rgba(220,38,38,0.26)', bd: 'rgba(252,165,165,0.48)', fg: '#fee2e2' });
    if (!subPills.length) subPills.push({ text: clientVersionPair() || '外观图鉴', bg: 'rgba(52,211,153,0.2)', bd: 'rgba(110,231,183,0.4)', fg: '#d1fae5' });

    ctx.font = '700 13px ' + FONT_SANS;
    for (const p of subPills) {
      const pw = ctx.measureText(p.text).width + 20;
      roundRect(ctx, px, 79, pw, 26, 999);
      ctx.fillStyle = p.bg;
      ctx.fill();
      ctx.strokeStyle = p.bd;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = p.fg;
      ctx.textBaseline = 'middle';
      ctx.fillText(p.text, px + 10, 92.5);
      px += pw + 8;
    }

    // Total lit counter top-right
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '800 32px ' + FONT_MONO;
    ctx.fillText(String(counts.total) + ' 款', W - 40, 36);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px ' + FONT_SANS;
    ctx.fillText('已点亮藏品 · ' + formatDateShort().slice(0, 10), W - 40, 76);
    ctx.textAlign = 'left';

    // Keep the same five categories and counts as the collection view.
    const statCards = [
      { label: '英雄、战宠等皮肤', val: counts.skins, color: '#fbbf24' },
      { label: '村庄与对战场景', val: counts.scenes, color: '#38bdf8' },
      { label: '村庄装饰', val: counts.decos, color: '#4ade80' },
      { label: '障碍物', val: counts.obstacleCount ?? 0, color: '#f99354' },
      { label: '聊天表情', val: counts.emotes, color: '#c084fc' }
    ];
    const cw = (W - 72 - 12 * (statCards.length - 1)) / statCards.length;
    statCards.forEach((c, i) => {
      const x = 36 + i * (cw + 12);
      const y = 132;
      roundRect(ctx, x, y, cw, 92, 14);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.075)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      roundRect(ctx, x, y, cw, 5, 4);
      ctx.fillStyle = c.color;
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 13px ' + FONT_SANS;
      ctx.textBaseline = 'top';
      ctx.fillText(c.label, x + 14, y + 16);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 28px ' + FONT_MONO;
      ctx.fillText(String(c.val) + ' 款', x + 14, y + 44);
    });

    // Showcase Grid (up to 12 owned items)
    if (hasGrid) {
      let sy = 248;
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 15px ' + FONT_SANS;
      ctx.textBaseline = 'top';
      ctx.fillText('◆ 精选已点亮外观展柜（展示前 ' + showcase.length + ' 款高档位 / 热门藏品）', 38, sy);
      sy += 30;

      const tileW = (W - 72 - 50) / 6;
      const tileH = 156;
      showcase.forEach((it, idx) => {
        const col = idx % 6;
        const row = Math.floor(idx / 6);
        const tx = 36 + col * (tileW + 10);
        const ty = sy + row * (tileH + 12);
        const isLegend = it.note === '传奇档';
        const isCn = it.region === '国服专属';

        roundRect(ctx, tx, ty, tileW, tileH, 12);
        ctx.fillStyle = 'rgba(255, 253, 248, 0.96)';
        ctx.fill();
        ctx.strokeStyle = isLegend ? '#a855f7' : isCn ? '#dc2626' : '#22c55e';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Thumbnail frame
        roundRect(ctx, tx + 7, ty + 7, tileW - 14, 108, 9);
        ctx.fillStyle = '#f6eedc';
        ctx.fill();
        if (thumbs[idx]) {
          drawContain(ctx, thumbs[idx], tx + 11, ty + 11, tileW - 22, 100);
        } else {
          ctx.fillStyle = '#9c8a6e';
          ctx.font = '700 12px ' + FONT_SANS;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.category || '外观', tx + tileW / 2, ty + 61);
          ctx.textAlign = 'left';
        }

        // Corner tag
        if (isLegend || isCn) {
          const tagText = isCn ? '国服' : '传奇';
          roundRect(ctx, tx + 11, ty + 11, 34, 18, 5);
          ctx.fillStyle = isCn ? '#b91c1c' : '#6d28d9';
          ctx.fill();
          ctx.fillStyle = '#fffbeb';
          ctx.font = '700 10.5px ' + FONT_SANS;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tagText, tx + 28, ty + 20.5);
          ctx.textAlign = 'left';
        }

        // Item name
        ctx.fillStyle = '#1c1917';
        ctx.font = '700 12.5px ' + FONT_SANS;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fitText(ctx, it.name, tileW - 14), tx + tileW / 2, ty + 134);
        ctx.textAlign = 'left';
      });
    }

    return canvas;
  }

  let dialogEl = null;
  let currentUrl = '';
  let currentBlob = null;
  let renderTicket = 0;

  function clearExport(dlg) {
    const img = dlg.querySelector('[data-share-img]');
    const download = dlg.querySelector('[data-share-download]');
    dlg.querySelector('[data-share-copy]').disabled = true;
    download.removeAttribute('href');
    download.setAttribute('aria-disabled', 'true');
    img.hidden = true;
    img.removeAttribute('src');
    currentBlob = null;
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = '';
  }

  function ensureDialog() {
    if (dialogEl && dialogEl.isConnected) return dialogEl;
    dialogEl = document.createElement('dialog');
    dialogEl.className = 'cc-share-modal';
    dialogEl.setAttribute('aria-labelledby', 'cc-share-title');
    dialogEl.innerHTML =
      '<div class="cc-share-dialog">' +
        '<div class="cc-share-top">' +
          '<strong id="cc-share-title">生成分享图</strong>' +
          '<button type="button" class="cc-share-close" data-share-close aria-label="关闭">✕</button>' +
        '</div>' +
        '<div class="cc-share-stage">' +
          '<img class="cc-share-preview" data-share-img alt="分享战绩预览图">' +
          '<p class="cc-share-loading" data-share-loading>正在生成高清图片…</p>' +
        '</div>' +
        '<div class="cc-share-foot">' +
          '<label class="cc-share-privacy"><input type="checkbox" data-share-hide-tag checked><span>隐藏村庄标签（发群防泄露）</span></label>' +
          '<div class="cc-share-btns">' +
            '<button type="button" class="cc-share-btn is-copy" data-share-copy disabled>复制图片</button>' +
            '<a class="cc-share-btn is-save" data-share-download role="link" aria-disabled="true" download="coc-share.png">保存 PNG 图片</a>' +
          '</div>' +
        '</div>' +
        '<p class="cc-share-status" data-share-status role="status" aria-live="polite" hidden></p>' +
      '</div>';
    document.body.append(dialogEl);

    dialogEl.addEventListener('click', e => {
      if (e.target === dialogEl || e.target.closest('[data-share-close]')) {
        dialogEl.close();
      }
    });
    dialogEl.addEventListener('close', () => {
      // A queued close event can arrive after the same dialog has reopened.
      if (dialogEl.open) return;
      ++renderTicket;
      clearExport(dialogEl);
    });
    return dialogEl;
  }

  function canvasToBlobSafe(canvas) {
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob(blob => {
          if (blob) resolve(blob);
          else reject(new Error('无法导出图片'));
        }, 'image/png');
      } catch (err) {
        reject(err);
      }
    });
  }

  async function openModal({ title, filename, renderFn }) {
    const dlg = ensureDialog();
    const imgEl = dlg.querySelector('[data-share-img]');
    const loadingEl = dlg.querySelector('[data-share-loading]');
    const hideTagBox = dlg.querySelector('[data-share-hide-tag]');
    const dlLink = dlg.querySelector('[data-share-download]');
    const copyBtn = dlg.querySelector('[data-share-copy]');
    const statusEl = dlg.querySelector('[data-share-status]');
    dlg.querySelector('#cc-share-title').textContent = title;
    dlLink.download = filename;
    hideTagBox.checked = true;

    const setStatus = (msg, err = false) => {
      statusEl.hidden = !msg;
      statusEl.textContent = msg;
      statusEl.classList.toggle('is-err', err);
    };

    const paint = async () => {
      const ticket = ++renderTicket;
      const hideTag = hideTagBox.checked;
      const isCurrent = () => dlg.open && ticket === renderTicket;
      clearExport(dlg);
      loadingEl.hidden = false;
      setStatus('');

      const renderBlob = async allowImages => {
        const canvas = await renderFn({ hideTag, allowImages });
        if (isCurrent()) return canvasToBlobSafe(canvas);
      };

      try {
        let blob;
        let fellBack = false;
        try {
          blob = await renderBlob(true);
        } catch {
          if (!isCurrent()) return;
          // Local images can taint the canvas on file://. Keep the same privacy setting on retry.
          fellBack = true;
          blob = await renderBlob(false);
        }
        if (!isCurrent()) return;
        currentUrl = URL.createObjectURL(blob);
        imgEl.src = currentUrl;
        if (imgEl.decode) await imgEl.decode();
        if (!isCurrent()) return;

        imgEl.hidden = false;
        loadingEl.hidden = true;
        currentBlob = blob;
        dlLink.href = currentUrl;
        dlLink.removeAttribute('aria-disabled');
        copyBtn.disabled = false;
        if (fellBack) {
          setStatus('当前为本地离线打开，已自动生成纯矢量排版图；在线访问 ' + DEFAULT_SITE_HOST + ' 可带完整游戏原图。');
        }
      } catch {
        if (!isCurrent()) return;
        clearExport(dlg);
        loadingEl.hidden = true;
        setStatus('分享图生成失败，请关闭后重试。', true);
      }
    };

    hideTagBox.onchange = paint;
    copyBtn.onclick = async () => {
      const blob = currentBlob;
      if (!dlg.open || !blob) return;
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
        setStatus('当前浏览器不支持直接复制图片，请点右侧「保存 PNG 图片」。', true);
        return;
      }
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        if (!dlg.open || blob !== currentBlob) return;
        setStatus('已复制高清图片到剪贴板，去群里或贴吧直接粘贴（Ctrl+V）即可 ✓');
      } catch {
        if (!dlg.open || blob !== currentBlob) return;
        setStatus('浏览器未授予剪贴板写入权限，请点右侧「保存 PNG 图片」。', true);
      }
    };

    if (!dlg.open) dlg.showModal();
    await paint();
  }

  function openProgressCard(payload) {
    const th = payload?.report?.townHall || 'village';
    return openModal({
      title: '村庄进度战绩分享图',
      filename: 'coc-progress-th' + th + '.png',
      renderFn: opts => renderProgressCanvas(payload, opts)
    });
  }

  function openCosmeticsCard(payload) {
    const total = payload?.counts?.total || 0;
    return openModal({
      title: '外观藏品点亮分享图',
      filename: 'coc-cosmetics-' + total + '.png',
      renderFn: opts => renderCosmeticsCanvas(payload, opts)
    });
  }

  const api = Object.freeze({
    getSiteHost,
    openProgressCard,
    openCosmeticsCard,
    renderProgressCanvas,
    renderCosmeticsCanvas
  });
  globalThis.COCShareCard = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
