// Each date is the first verified international client sample, never a shop release.
globalThis.COCLegacyCatalog = (() => {
  const early = 'https://github.com/Enjoyop/coc-assets/blob/';
  const later = 'https://github.com/Enjoyop2/Clash-of-Clans-data-assets/blob/26587c9757d9535ce568b651de28e1196ff90b94/';
  const notes = 'https://github.com/Riordon666/COCWiki/blob/main/docs/2026-12-25-collection.md';
  const batches = {
    june: ['2023-06', '15.352.7', '15.292.8 未见。6 月的装饰表已收录，标记为不在商店展示。',
      early + 'f20551937174b446584911d519a7dc98eb40868b/v15.352.7/logic/decos.csv#L84-L98'],
    farm: ['2023-10', '15.547.4', '15.352.22 未见。10 月的装饰表已收录，当时这些物件共用一个通用名称。',
      early + 'bb68f32b0adfed26f4b8821350a5db72e89fa215/v15.547.4/logic/decos.csv#L107-L116'],
    chicken: ['2024-07', '16.386.14', '16.253.35 未见。最迟在 7 月的样本里已经有这个造型。',
      later + 'v16.386.14/logic/decos.csv#L159'],
    beach: ['2024-11', '16.517.24', '16.386.14 同一位置是海滩大炮。最迟到 11 月，资源已换成遮阳伞。',
      later + 'v16.517.24/logic/decos.csv#L156'],
    concert: ['2026-02', '18.200.0', '18.0.10 未见。2 月已有配置，4 月音乐活动公告没有列出这件装饰的名称。',
      'https://supercell.com/en/games/clashofclans/blog/news/sound-of-clash-medal-event-is-here/'],
    streak: ['2026-08', '18.600.1', '18.400.22 未见。8 月底已有多色版配置，10 月活动公告未说明能否领取多色版。',
      'https://supercell.com/en/games/clashofclans/blog/news/cosmic-curse-portal-panic-teleports-in/']
  };
  const groups = { props: '早期装饰', farm: '田园布景', past: '往期待核' };

  // IDs in the archive are the Chinese client IDs, independent of collection tracking.
  function entry(id, title, english, group, batch, summary) {
    const [month, version, evidence, sourceUrl] = batches[batch];
    const [year, m] = month.split('-');
    const date = year + ' 年 ' + Number(m) + ' 月';
    const pending = group === 'past';
    return {
      id: String(id), category: groups[group], title, english, month, version, summary,
      art: 'assets/wiki/res-deco-' + id + '.webp',
      status: pending ? '发放待核' : '未见开放', statusTone: pending ? 'datamine' : 'index',
      versionHint: '国际服最早查到 ' + date + ' · ' + version,
      facts: [
        ['国际服', evidence],
        ['国服', '19.100.1 有此配置，编号 ' + id + '。首次加入国服的时间待核。']
      ],
      sourceUrl, sourceLabel: pending ? '国际服活动公告' : '查看历史配置',
      moreSources: [[notes, '两服核查记录'], ...(pending ? [] : [['https://www.clashmetic.com/decorations', '未开放装饰图册']])]
    };
  }

  return {
    asOf: '2026-12-25', groups, categories: Object.values(groups),
    disclaimer: '日期取自已核实的国际服安卓版本，可能晚于实际加入时间。早期装饰和田园布景尚未查到开放记录。往期待核收录活动已过、领取情况仍未确认的物件。所有条目均不参与点亮和分享图统计。',
    items: [
      entry(18000081, "哥布林宝箱", "Goblin Chest", "props", "june", "装满金币的哥布林宝箱。与哥布林小车和飞桶出现在同一批装饰配置中。"),
      entry(18000082, "哥布林小车", "Goblin Cart", "props", "june", "哥布林运送金币的小车。与宝箱有各自独立的图像和编号。"),
      entry(18000091, "哥布林飞桶", "Goblin Barrel", "props", "june", "哥布林主题的木桶摆件。这里只记录家乡装饰，不能在战斗中使用。"),
      entry(18000092, "联赛战锤", "League Hammer", "props", "june", "联赛奖章主题的战锤。尚未查到可以在联赛商店兑换它的记录。"),
      entry(18000093, "联赛护盾", "League Shield", "props", "june", "与战锤配套的联赛护盾。尚未查到可以在联赛商店兑换它的记录。"),
      entry(18000094, "雷蛇装饰", "Razer Deco", "props", "june", "盘蛇造型的装饰，旧版资源名为 Razer Promo Deco。未核实有面向玩家的兑换活动。"),
      entry(18000095, "肌肉野蛮人", "Flexing Barbarian", "props", "june", "展示肌肉的野蛮人雕像，资源名中带有 2023。与商店中的其他野蛮人雕像分开记录。"),
      entry(18000155, "海岛假期", "Beach Break", "props", "beach", "沙滩遮阳伞、躺椅和头盔组成的海岛布景。核对进包时间时按具体造型区分了同位置的旧素材。"),
      entry(18000158, "英雄母鸡", "Heroic Chicken", "props", "chicken", "立在草捆上的母鸡，资源名和游戏文本都指向《卡通农场》。暂未查到兑换入口。"),
      entry(18000104, "农作物箱", "Crop Crates", "farm", "farm", "堆在木箱里的蔬菜，有胡萝卜和甜菜。与地里的两款作物分别建模。"),
      entry(18000105, "饱满甜菜", "Blooming Beetroots", "farm", "farm", "一块种着紫顶甜菜的菜地，与胡萝卜、玉米和番茄同属一批田园布景。"),
      entry(18000106, "香甜胡萝卜", "Sweet Carrots", "farm", "farm", "一块胡萝卜菜地。旧版名称为 Carrot，与装满蔬菜的农作物箱是两件装饰。"),
      entry(18000107, "美味玉米", "Tasty Corn", "farm", "farm", "成排的玉米植株。旧版装饰表里的占地为 2 × 2 格。"),
      entry(18000108, "丰收助手", "Harvest Helper", "farm", "farm", "两袋肥料和一把铁锹。旧表里的名字是 Fertilizer，属于装饰，没有加速效果。"),
      entry(18000110, "尖刺草堆", "Scratchy Stack", "farm", "farm", "顶上插着草叉的干草堆。与后来出现的英雄母鸡使用不同的素材。"),
      entry(18000111, "多汁番茄", "Juicy Tomatoes", "farm", "farm", "挂满红番茄的菜地。与甜菜、胡萝卜和玉米各有独立的图像。"),
      entry(18000112, "破旧推车", "Clumsy Wheelbarrow", "farm", "farm", "一辆翻倒在石块上的木推车。旧版资源名为 WheelbarrowRock。"),
      entry(18000113, "柴火堆", "Woodcutter’s Pile", "farm", "farm", "散落在草地上的木柴。与推车同批出现，旧版资源名为 WoodPile。"),
      entry(18000294, "黑暗王座", "Darkness Throne", "past", "concert", "音乐活动主题的黑暗王座。部分活动攻略曾提及它，暂未核实两服实际发放情况。"),
      entry(18000295, "野猪头骨", "Hog Skull", "past", "concert", "与黑暗王座同时出现的头骨摆件。两件都有独立的装饰编号，暂未核实两服实际发放情况。"),
      entry(18000342, "终极烈焰", "Ultimate Hot Streak", "past", "streak", "多色烈焰有单独的编号。已收录的琥珀烈焰、紫罗兰烈焰和荧光绿烈焰是三款不同的单色装饰。")
    ].sort((a, b) => a.month.localeCompare(b.month))
  };
})();
