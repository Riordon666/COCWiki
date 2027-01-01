// 用户提供的商城快照。所有分数均由 engine.js 计算。
globalThis.COC_DEFAULT = {
  "schemaVersion": 1,
  "catalogRevision": 11,
  "dataAsOf": "2027-01-01",
  "settings": {
    "couponsPerYuan": 10,
    "normalWatchYuanPerDay": 0.5,
    "heroWatchYuanPerDay": 1,
    "goldRuneYuan": 1.2,
    "elixirRuneYuan": 1.2,
    "darkElixirRuneYuan": 2.5,
    "activeBuilders": 6,
    "builderPotion": {
      "speedMultiplier": 10,
      "durationMinutes": 60
    },
    "strongBuilderPotion": {
      "speedMultiplier": 24,
      "durationMinutes": 60
    },
    "speedBenchmark": {
      "priceYuan": 1,
      "normalWatchMinutes": 2880,
      "heroWatchMinutes": 1440
    },
    "combinedBenchmark": {
      "priceCoupons": 300,
      "normalWatchMinutes": 86400,
      "goldRune": 2,
      "elixirRune": 2,
      "darkElixirRune": 1
    }
  },
  "packages": [
    {
      "id": "monthly-60",
      "category": "月度尊享礼包",
      "priceCoupons": 60,
      "sharedItems": {
        "goldRune": 1,
        "elixirRune": 0,
        "darkElixirRune": 0
      },
      "options": [
        {
          "id": "fixed",
          "label": "工人药水＋时光怀表",
          "items": [
            {
              "type": "builderPotion",
              "quantity": 5
            },
            {
              "type": "timeWatch",
              "minutes": 1800
            },
            {
              "type": "resourcePotion",
              "quantity": 2
            }
          ]
        }
      ],
      "source": "用户商城截图",
      "notes": "蓝色药水沿用此前普通工人药水的识别与计算口径；紫色药水暂按资源药水记录，不计分。"
    },
    {
      "id": "monthly-300",
      "category": "月度尊享礼包",
      "priceCoupons": 300,
      "sharedItems": {
        "goldRune": 2,
        "elixirRune": 1,
        "darkElixirRune": 2
      },
      "options": [
        {
          "id": "time",
          "label": "60天时光怀表",
          "items": [
            {
              "type": "timeWatch",
              "minutes": 86400
            }
          ]
        },
        {
          "id": "hero",
          "label": "30天英雄怀表",
          "items": [
            {
              "type": "heroWatch",
              "minutes": 43200
            }
          ]
        }
      ],
      "source": "用户商城截图及用户说明",
      "notes": "实际符石为2金、1圣、2黑；不同于综合评分100分的虚拟基准。"
    },
    {
      "id": "package-e797e81f-52d6-44a1-b037-1b692e429dd9",
      "category": "双周狂欢礼包",
      "name": "双周狂欢礼包",
      "priceCoupons": 180,
      "sharedItems": {
        "goldRune": 2,
        "elixirRune": 2,
        "darkElixirRune": 0
      },
      "options": [
        {
          "id": "fixed",
          "label": "8天8小时时光怀表＋5瓶强力工人药水",
          "items": [
            {
              "type": "timeWatch",
              "minutes": 12000
            },
            {
              "type": "strongBuilderPotion",
              "quantity": 5
            }
          ]
        }
      ],
      "source": "玩家手动录入",
      "notes": ""
    },
    {
      "id": "biweekly-450",
      "category": "双周狂欢礼包",
      "priceCoupons": 450,
      "sharedItems": {
        "goldRune": 0,
        "elixirRune": 2,
        "darkElixirRune": 4
      },
      "options": [
        {
          "id": "hero",
          "label": "45天英雄怀表",
          "items": [
            {
              "type": "heroWatch",
              "minutes": 64800
            }
          ]
        },
        {
          "id": "hero-book",
          "label": "7本英雄之书（王书）",
          "items": [
            {
              "type": "heroBook",
              "quantity": 7,
              "savedMinutesPerBook": 9180
            }
          ]
        }
      ],
      "source": "用户商城截图及用户补充说明",
      "notes": "英雄之书默认按每本 6天9小时估算，可在编辑礼包中改为实际剩余时间。"
    },
    {
      "id": "biweekly-980",
      "category": "双周狂欢礼包",
      "priceCoupons": 980,
      "sharedItems": {
        "goldRune": 7,
        "elixirRune": 7,
        "darkElixirRune": 3
      },
      "options": [
        {
          "id": "time",
          "label": "192天时光怀表",
          "items": [
            {
              "type": "timeWatch",
              "minutes": 276480
            }
          ]
        },
        {
          "id": "unknown-book",
          "label": "15本建筑之书",
          "items": [
            {
              "type": "buildingBook",
              "quantity": 15,
              "savedMinutesPerBook": 17280
            }
          ]
        }
      ],
      "source": "用户文字提供及后续确认",
      "notes": "15本建筑之书按每本12天估算。可改为自己建筑升级的实际剩余时间。"
    },
    {
      "id": "package-62416644-c7cb-4fef-a923-7421c700cd59",
      "category": "黑商礼包",
      "name": "黑商礼包",
      "priceCoupons": 160,
      "sharedItems": {
        "goldRune": 1,
        "elixirRune": 1,
        "darkElixirRune": 0
      },
      "options": [
        {
          "id": "fixed",
          "label": "13瓶普通工人药水＋4080万金币＋1680万圣水",
          "items": [
            {
              "type": "builderPotion",
              "quantity": 13
            }
          ]
        }
      ],
      "source": "玩家手动录入",
      "notes": "实物为4080万金币、1680万圣水和13瓶普通工人药水。按录入者的19本估算，资源合计折为金币符石、圣水符石各1个，仅计入综合分。"
    },
    {
      "id": "merchant-187",
      "category": "黑商礼包",
      "priceCoupons": 187,
      "sharedItems": {
        "goldRune": 2,
        "elixirRune": 1,
        "darkElixirRune": 0
      },
      "options": [
        {
          "id": "time",
          "label": "33天时光怀表",
          "items": [
            {
              "type": "timeWatch",
              "minutes": 47520
            }
          ]
        }
      ],
      "source": "用户文字提供"
    },
    {
      "id": "merchant-220",
      "category": "黑商礼包",
      "priceCoupons": 220,
      "sharedItems": {
        "goldRune": 0,
        "elixirRune": 2,
        "darkElixirRune": 1
      },
      "options": [
        {
          "id": "hero",
          "label": "3本万能之书（用于英雄）",
          "items": [
            {
              "type": "universalBook",
              "quantity": 3,
              "target": "hero",
              "savedMinutesPerBook": 9180
            }
          ]
        },
        {
          "id": "normal",
          "label": "3本万能之书（用于普通）",
          "items": [
            {
              "type": "universalBook",
              "quantity": 3,
              "target": "normal",
              "savedMinutesPerBook": 17280
            }
          ]
        }
      ],
      "source": "用户文字提供",
      "notes": "3本万能之书分别按英雄用途（6天9小时/本）与普通用途（12天/本）估算，可在编辑礼包中改为实际剩余时间。"
    },
    {
      "id": "titan-1280",
      "name": "泰坦战神尊享礼包",
      "category": "主题礼包",
      "priceCoupons": 1280,
      "sharedItems": {
        "goldRune": 6,
        "elixirRune": 0,
        "darkElixirRune": 4
      },
      "options": [
        {
          "id": "time",
          "label": "192天时光怀表",
          "items": [
            {
              "type": "timeWatch",
              "minutes": 276480
            },
            {
              "type": "skin",
              "name": "泰坦战神皮肤（飞盾战神）",
              "quantity": 1
            }
          ]
        },
        {
          "id": "hero",
          "label": "96天英雄怀表",
          "items": [
            {
              "type": "heroWatch",
              "minutes": 138240
            },
            {
              "type": "skin",
              "name": "泰坦战神皮肤（飞盾战神）",
              "quantity": 1
            }
          ]
        }
      ],
      "source": "用户文字提供",
      "notes": "两种怀表任选其一。两种方案均附赠1件泰坦战神皮肤（飞盾战神）。每件皮肤按300点券计入综合分，纯加速分仅计算怀表。"
    },
    {
      "id": "daily-1680",
      "category": "每日特惠礼包",
      "priceCoupons": 1680,
      "sharedItems": {
        "goldRune": 10,
        "elixirRune": 5,
        "darkElixirRune": 6
      },
      "options": [
        {
          "id": "time",
          "label": "260天时光怀表",
          "items": [
            {
              "type": "timeWatch",
              "minutes": 374400
            }
          ]
        },
        {
          "id": "hero",
          "label": "130天英雄怀表",
          "items": [
            {
              "type": "heroWatch",
              "minutes": 187200
            }
          ]
        }
      ],
      "source": "用户两张商城截图"
    },
    {
      "id": "daily-680",
      "category": "每日特惠礼包",
      "priceCoupons": 680,
      "sharedItems": {
        "goldRune": 4,
        "elixirRune": 3,
        "darkElixirRune": 2
      },
      "options": [
        {
          "id": "time",
          "label": "102天时光怀表",
          "items": [
            {
              "type": "timeWatch",
              "minutes": 146880
            }
          ]
        },
        {
          "id": "hero",
          "label": "51天英雄怀表",
          "items": [
            {
              "type": "heroWatch",
              "minutes": 73440
            }
          ]
        }
      ],
      "source": "用户两张商城截图"
    },
    {
      "id": "daily-300",
      "category": "每日特惠礼包",
      "priceCoupons": 300,
      "sharedItems": {
        "goldRune": 2,
        "elixirRune": 2,
        "darkElixirRune": 1
      },
      "options": [
        {
          "id": "time",
          "label": "46天时光怀表",
          "items": [
            {
              "type": "timeWatch",
              "minutes": 66240
            }
          ]
        },
        {
          "id": "hero",
          "label": "22天英雄怀表",
          "items": [
            {
              "type": "heroWatch",
              "minutes": 31680
            }
          ]
        }
      ],
      "source": "用户两张商城截图",
      "notes": "两种怀表折算价值不同，必须分开显示。"
    },
    {
      "id": "daily-120",
      "category": "每日特惠礼包",
      "priceCoupons": 120,
      "sharedItems": {
        "goldRune": 1,
        "elixirRune": 1,
        "darkElixirRune": 0
      },
      "options": [
        {
          "id": "time",
          "label": "17天22小时时光怀表",
          "items": [
            {
              "type": "timeWatch",
              "minutes": 25800
            }
          ]
        },
        {
          "id": "hero",
          "label": "8天23小时英雄怀表",
          "items": [
            {
              "type": "heroWatch",
              "minutes": 12900
            }
          ]
        }
      ],
      "source": "用户两张商城截图"
    },
    {
      "id": "new-year-2027-300",
      "name": "元旦礼包",
      "category": "主题礼包",
      "priceCoupons": 300,
      "sharedItems": {
        "goldRune": 2,
        "elixirRune": 2,
        "darkElixirRune": 3
      },
      "options": [
        {
          "id": "time",
          "label": "53天时光怀表",
          "items": [
            {
              "type": "timeWatch",
              "minutes": 76320
            }
          ]
        },
        {
          "id": "hero",
          "label": "26天12小时英雄怀表",
          "items": [
            {
              "type": "heroWatch",
              "minutes": 38160
            }
          ]
        },
        {
          "id": "normal-book",
          "label": "4本万能之书（普通）",
          "items": [
            {
              "type": "universalBook",
              "quantity": 4,
              "target": "normal",
              "savedMinutesPerBook": 17280
            }
          ]
        },
        {
          "id": "hero-book",
          "label": "4本万能之书（英雄）",
          "items": [
            {
              "type": "universalBook",
              "quantity": 4,
              "target": "hero",
              "savedMinutesPerBook": 9180
            }
          ]
        }
      ],
      "source": "2027 年元旦国服商城截图",
      "notes": "三类符石固定赠送。时光怀表、英雄怀表、万能之书三选一。选书时按普通升级和英雄升级分别试算，每本节省时间可在编辑礼包中调整。"
    },
    {
      "id": "new-year-2027-680",
      "name": "元旦礼包",
      "category": "主题礼包",
      "priceCoupons": 680,
      "sharedItems": {
        "goldRune": 4,
        "elixirRune": 6,
        "darkElixirRune": 4
      },
      "options": [
        {
          "id": "time",
          "label": "126天时光怀表",
          "items": [
            {
              "type": "timeWatch",
              "minutes": 181440
            }
          ]
        },
        {
          "id": "hero",
          "label": "63天英雄怀表",
          "items": [
            {
              "type": "heroWatch",
              "minutes": 90720
            }
          ]
        },
        {
          "id": "normal-book",
          "label": "10本万能之书（普通）",
          "items": [
            {
              "type": "universalBook",
              "quantity": 10,
              "target": "normal",
              "savedMinutesPerBook": 17280
            }
          ]
        },
        {
          "id": "hero-book",
          "label": "10本万能之书（英雄）",
          "items": [
            {
              "type": "universalBook",
              "quantity": 10,
              "target": "hero",
              "savedMinutesPerBook": 9180
            }
          ]
        }
      ],
      "source": "2027 年元旦国服商城截图",
      "notes": "三类符石固定赠送。时光怀表、英雄怀表、万能之书三选一。选书时按普通升级和英雄升级分别试算，每本节省时间可在编辑礼包中调整。"
    }
  ]
};
