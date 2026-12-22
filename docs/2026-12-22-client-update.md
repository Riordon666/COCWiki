# 12 月 22 日 · 国际服 19.32.21 版本对照

[本次调整](https://coc.riordon.xyz/#wiki/upcoming/intl-193221-update) · [小队技能速查](https://coc.riordon.xyz/#wiki/upcoming/intl-193221-squads) · [工人菜单原图](https://coc.riordon.xyz/#wiki/upcoming/intl-193221-art)

对照国际服 Android 19.32.18 与 19.32.21，再用国服 19.100.1 的表格复核。以下是客户端随包数据。游戏内另外下发的调整以相应区服公告和实测为准。

## 哪些数值变了

| 项目 | 国际服 19.32.21 | 国服图鉴如何显示 |
| --- | --- | --- |
| 尖刺塔 | 首次单列反击冷却 600 毫秒。旧版没有这个字段，无法判断频率变化。 | 仅作国际服对照。两服的反伤比例均为 1 级 6%、2 级 9%，按目标最大生命值计算。 |
| 电竞模式 | 普通、史诗、传奇装备分别降 3、6、9 级。只有传奇一栏从空白变为 9。 | 国服包未写明传奇装备降级数。普通对战与升级费用不套用电竞规则。 |
| 暴雪战斧 | 两段技能说明删去了提高蛮王生命值的字样。 | 两服 33 级数据逐行相同，满级仍加 5,400 生命值和 280 每秒伤害。 |
| 烟花炮手塔 | 1 级与 2 级秒伤仍为 300 和 310。 | [国服公告](https://community-cn.honor.com/cngm/game/topicdetail/topicid-3768553371467776)确认秒伤上调，未给具体值。图鉴原表 270 和 280 已标明是维护前的数值。 |

## 小队技能

两服的 10 支小队均在小队 2 级获得下表技能，3 级增强。此次国际服为四类技能补上了具体数值说明，技能表本身没有变化。溅射上限是一次爆炸能波及的人数，越少越有利。

| 小队 | 技能 | 小队 2 级 | 小队 3 级 |
| --- | --- | ---: | ---: |
| 炸弹人 | 部署后隐形 | 3 秒 | 4 秒 |
| 天使、飞龙 | 部署后无敌 | 2 秒 | 3 秒 |
| 气球兵 | 陷阱减伤 | 15% | 20% |
| 野猪骑士、掘地矿工 | 陷阱减伤 | 30% | 40% |
| 野蛮人弓箭手 | 溅射上限 | 6 人 | 5 人 |
| 巨人法师 | 溅射上限 | 5 人 | 4 人 |
| 亡灵、女巫戈仑 | 溅射上限 | 3 人 | 2 人 |

## 工人菜单里的睡眠图标

![工人菜单的十个图标](../assets/wiki/res-buildermenu-193221-icons.webp)

上排前三个是工人、建筑大师和实验室，下排对应三个闭眼版本。游戏资源分别命名为 `builder_sleep`、`bb_builder_sleeping`、`lab_sleeping`，可能用于表示空闲。具体显示时机还需实机确认。这里展示的是从图集还原朝向后排在一起的素材。[查看完整纹理图集](../assets/wiki/res-buildermenu-193221.webp)

独立的工人菜单覆盖包包含 8 个界面组件。此前胜利之星的金色和灰色按钮从补丁图集撤下，基础界面仍有两种状态。

## 未来前瞻

[第 5 期精工防御](https://coc.riordon.xyz/#wiki/upcoming/upcoming-crafted-defenses)与[狂角公羊](https://coc.riordon.xyz/#wiki/upcoming/upcoming-bash-buck)的配置此前已有。此次未发现新增英雄皮肤、场景原图或精工防御配置。[羊年大吉与磨损护盾](https://coc.riordon.xyz/#wiki/upcoming/upcoming-lny27-cosmetics)可查到名称，尚不能确认最终外观、售价和上线日期。[2027 年路线图](2027-roadmap.md)继续区分官方方向、海外爆料和玩家预测。

### 羊年原图

| 磨损护盾 | 部落营房外墙 | 部落营房地面 |
| --- | --- | --- |
| ![磨损护盾](../assets/wiki/res-lny27-shield.webp) | ![外墙](../assets/wiki/res-lny27-walls.webp) | ![地面](../assets/wiki/res-lny27-ground.webp) |

两服语言表都有场景名「羊年大吉」（TID_SCENERY_LNY27），尚未找到能核对的场景全景图。上面三件是障碍物和都城营房部件，国际服 19.32.4 的资源里已有相同素材。护盾取自 buildings.sc 的 2702_obstacle_lny27_shield_idle，营房部件取自 buildings_cc.sc 中的 walls_lny27 和 ground_lny27。

两服 obstacles.csv 中的护盾都占 2 × 2 格，移除需 27 秒，消耗 2,027 金币，配置奖励为 272,727 金币。预埋数值可能变化，实际获取方式及时间以各服公告为准。

## 核对范围

- [国际服 Android 客户端](https://play.google.com/store/apps/details?id=com.supercell.clashofclans)的[版本记录](https://apkpure.net/clash-of-clans-android-app/com.supercell.clashofclans/versions)可查到 19.32.21，版本码 190032022，随包资源版本 19.32.20。12 月 22 日为本站核对日期。
- 两版完整 APK 的 v2、v3 签名验证通过，证书相同。新版 SHA-256 为 `e6c57f1b88a34ecb6e331440cbdc62101e30f8f3c7958e89d7d293b91e1612ce`。
- 包内文件新增 6 个、移除 2 个、修改 20 个。144 份解码表中仅 `buildings.csv`、`battle_modifiers.csv` 和 `texts_patch.csv` 有变化。小队数值按 `squads.csv` 与 `special_abilities.csv` 的技能名称和技能等级关联，再核对国服原表。
