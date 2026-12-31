# 微信点菜小程序 · 技术文档

| 项 | 内容 |
|---|---|
| 文档版本 | V1.2开发版（本地存储演示版） |
| 依据文档 | `AGENTS.md`（协作与架构约束）、`docs/DEVELOPMENT.md`（功能与数据规格）、`README.md`（使用说明） |
| 适用范围 | 架构设计、模块实现、数据契约、校验与演进 |
| 技术栈 | 微信小程序原生 WXML / WXSS / JavaScript，无后端、无云服务、无编译型框架、无第三方依赖 |
| 目标技术架构 | 顾客端：微信原生小程序 + Vant Weapp / WeUI；商家管理后台：Vue 3 + Element Plus（独立 Web 后台） |
| 数据方案 | 小程序本地缓存（`wx.setStorageSync`）+ 代码内置种子数据 |

## 1. 技术目标与边界

- **目标**：在同一设备内跑通「选桌 → 点菜 → 加购 → 下单 → 模拟支付 → 商家接单出餐」闭环，代码分层清晰、金额由服务层重算、写入可回滚、核心数据损坏可自愈。
- **硬约束**：数据仅存当前设备；清缓存/换设备即恢复种子数据；顾客端与商家端仅同设备联动，不支持跨设备同步；支付为模拟流程，不产生真实扣款。
- **升级约束**：后续上云时只替换 `repositories/` 数据源，页面与服务层尽量复用；一旦接入真实微信支付，登录必须改为微信登录以获取 `openid` 与 `session_key`。
- **目标架构约束**：顾客端只用微信原生小程序（不采用 uni-app 等跨端框架），配合 Vant Weapp / WeUI 组件库；商家端独立为 Vue 3 + Element Plus Web 后台。两端分离后必须共享服务端/云端数据层，本地缓存方案仅适用于 V1.2开发版同设备演示。

## 2. 总体架构

```
┌───────────────────────────────────────────────────────────┐
│ 视图层  pages/ (7 页)  +  components/ (5 组件)             │
│   只负责渲染、事件转发与提示，不写业务规则、不直接读写缓存    │
└───────────────────────────┬───────────────────────────────┘
                            │ 统一返回 { ok, data?, error? }
┌───────────────────────────▼───────────────────────────────┐
│ 服务层  services/  table · menu · cart · order · admin     │
│   业务规则、输入校验、价格重算、状态机、库存扣减、时间线      │
└───────────────────────────┬───────────────────────────────┘
                            │ 读写 key / commit(changes)
┌───────────────────────────▼───────────────────────────────┐
│ 数据层  repositories/storage.js                            │
│   种子初始化、快照提交与回滚、变更事件广播、健康校验与自愈    │
└───────────────────────────┬───────────────────────────────┘
                            │ wx.getStorageSync / setStorageSync
┌───────────────────────────▼───────────────────────────────┐
│ 微信本地缓存（8 个 snake_case key）                         │
└───────────────────────────────────────────────────────────┘
          config/ 常量·状态机·错误码·种子    utils/ 结果·校验·格式化·事件·日志
```

**状态管理**：当前桌号以 `cart.tableId` 为唯一事实来源；加菜临时上下文放 `app.globalData.appendOrderId`，仅在从订单详情「加菜」入口进入菜单时生效，并在放弃结算、订单状态变化或提交后清理；订单状态以本地存储为准，页面在 `onShow` 与 `storage:changed` 事件时刷新。

## 3. 技术选型与理由

### 3.1 当前 V1.2开发版选型

| 决策 | 方案 | 理由 |
|---|---|---|
| 框架 | 原生小程序 | 与本地静态演示路径一致，零编译依赖 |
| 持久化 | 本地缓存 + 内置种子 | 无需服务端与密钥，首次启动自动可用 |
| 模块通信 | 同步函数调用 + 事件总线 `utils/events.js` | 同设备页面联动，避免轮询与 WebSocket |
| 返回契约 | `{ ok, data?, error?: { code, message } }` | 页面统一按成功/失败分支处理，不暴露堆栈 |
| 金额表示 | 内部「分」整数，展示 `fenToYuan` 转元 | 规避浮点误差，订单总额服务层重算 |
| 组件与样式 | 5 个自定义组件 + `app.wxss` 全局主题变量 | 跨页复用，业务 WXSS 无 magic color |
| 日志 | 结构化 JSON（`ts/level/action/detail`） | 仅记录操作类型，不记录隐私数据 |

### 3.2 顾客端（确定选型）

| 项 | 确定方案 | 理由 |
|---|---|---|
| 开发框架 | **只用微信原生小程序（WXML / WXSS / JS）**，不采用 uni-app 等跨端编译框架 | 兼容性最好，扫码、支付、订阅消息等微信能力在原生上最稳定 |
| UI 组件库 | **Vant Weapp / WeUI** | 提供成熟的弹窗、步进器、表单、列表等基础组件，快速搭建界面 |

> 现状对照：V1.2开发版仍使用 5 个自研组件、未引入第三方组件库（遵守 `AGENTS.md`「不擅自引入第三方依赖」）；引入 Vant Weapp / WeUI 作为后续版本任务执行。

### 3.3 商家管理后台（确定选型）

| 项 | 确定方案 | 理由 |
|---|---|---|
| 技术栈 | **Vue 3 + Element Plus**（独立 Web 后台） | 主流组合，适合承载商品管理、订单管理、桌台管理与经营统计 |
| 职责范围 | 商品/菜品维护、订单接单与状态流转、桌台管理、经营统计 | 面向商家日常运营，不占用顾客端小程序界面 |

> 现状对照与前置依赖：V1.2开发版的 `pages/admin/admin` 小程序内角色页（订单/菜品/分类/桌号四 Tab）仅为本地存储阶段的过渡形态，不作为最终商家端形态。独立 Web 后台与顾客端小程序无法通过本地缓存共享数据，必须先接入服务端/云端数据层、统一订单状态机与商家端鉴权，才能实现跨设备接单。

## 4. 模块设计

### 4.1 config 层
- `version.js`：`VERSION = '1.2.0'`、`VERSION_LABEL = 'V1.2开发版'`。
- `storage-keys.js`：集中定义 `settings / tables / categories / dishes / cart / orders / order_items / users` 与 `SCHEMA_VERSION = 1`。
- `constants.js`：订单状态枚举、显示文案与颜色、`ALLOWED_TRANSITIONS`、`ERROR_CODES(E001~E007)`、`MAX_QTY_PER_ITEM=99`、`MAX_NOTE_LENGTH=60`。
- `seed.js`：`createSeedData()` 生成 8 张桌、5 个分类、20 道菜品（含份量/饮品规格、库存、emoji）、2 个演示用户身份。

### 4.2 repositories 层（`storage.js`）
- `read/write`：捕获 `wx` 异常，写失败返回 `false` 并记 warn；成功写入后广播 `storage:changed`。
- `commit(changes)`：写前读取全部涉及 key 形成内存快照，顺序写入；任一失败逐 key 回滚并广播一次事件。
- `isHealthySnapshot()`：校验 `tables / categories / dishes / orders / cart` 五类核心键的结构完整性。
- `ensureInitialized()`：`settings.version === SCHEMA_VERSION` 且快照健康时视为就绪，否则整体提交种子数据；版本匹配但核心键损坏时记录 `storage_data_repaired` 并置位修复标记，由 `app.onLaunch` 消费并提示 `E007`。
- `isDataHealthy()` / `consumeRepairFlag()`：对外提供健康查询与一次性修复标记消费。

### 4.3 utils 层
`result.js` 统一成功/失败构造与错误文案映射；`validate.js` 负责数量正整数上限、备注长度截断与字符串校验；`format.js` 负责分转元、时间格式化；`events.js` 提供 `on/off/emit` 与 `EVENT_STORAGE_CHANGED`；`logger.js` 输出结构化日志。

### 4.4 services 层接口契约

| 模块 | 接口 | 入参 | 业务规则 |
|---|---|---|---|
| `table` | `getTables / getCurrentTableId / getCurrentTable / selectTable` | `tableId` | 校验桌号存在；切换桌号时清空购物车并标记 `dining` |
| `menu` | `getMenu / getDishById` | `id` | 过滤 `enabled === false` 的分类与菜品，按 `sort` 排序聚合；结构异常返回 `E007` |
| `cart` | `getCart / addToCart / updateCartItem / clearCart` | `{dishId, specId, qty, note}` / `key, qty` | 按 `dishId|specId|note` 合并；校验上下架、售罄与库存；`qty<=0` 删除；总量上限 990 |
| `order` | `createOrder / simulatePay / getOrderList / getOrderDetail / updateOrderStatus / callWaiter` | `{remark, appendToOrderId}` 等 | 重算单价与总额、扣库存、清购物车、生成订单号 `YYYYMMDD+3位序号`、维护带 `key` 的 `timeline`；加菜仅允许 `paid` 且同桌号 |
| `admin` | `getOverview / upsertDish / toggleSoldOut / toggleDishEnabled / setStock / upsertCategory / toggleCategoryEnabled / upsertTable / resetDemoData` | 菜品/分类/桌号对象 | 编辑菜品保留原有 `specs / soldOut / enabled / image`；价格正整数分、库存非负；重置需二次确认 |

`updateOrderStatus(orderId, nextStatus, reason, operator)` 支持传入操作方，`operator` 缺省为「商家」，顾客取消时由页面传入「顾客」。

### 4.5 组件与页面

| 组件 | 属性 | 事件 |
|---|---|---|
| `dish-card` | `dish` | `add` |
| `spec-popup` | `show, dish`（observer 初始化规格、小计与扣除购物车后的可加购上限） | `close, confirm` |
| `stepper` | `value, min, max` | `change` |
| `order-status` | `text, color` | — |
| `empty-state` | `icon, title, desc` + slot | — |

7 个页面均在 `onLoad` 订阅 `storage:changed`、`onUnload` 退订、`onShow` 主动 `refresh()`；`order-detail` 通过 `?pay=1` 触发一次模拟支付确认弹窗（`askedPay` 防重复）；`menu` 通过 `?append=1` 判定加菜入口，其余入口清空 `appendOrderId`。

## 5. 本地数据模型

| Key | 结构 | 关键字段 |
|---|---|---|
| `settings` | Object | `version`、`appVersion`、`shopName`、`initializedAt`、`demoMode` |
| `tables` | Array | `id`、`no`、`area`、`seats`、`status`（idle/dining） |
| `categories` | Array | `id`、`name`、`sort`、`icon`、`enabled`（默认 true） |
| `dishes` | Array | `id`、`categoryId`、`name`、`desc`、`price`(分)、`image`、`emoji`、`specs[{id,name,priceDelta}]`、`soldOut`、`enabled`、`stock`、`sort` |
| `cart` | Object | `tableId`、`items[{key,dishId,specId,name,emoji,note,qty,unitPrice}]`、`updatedAt` |
| `orders` | Array | `id`、`orderNo`、`tableId`、`tableNo`、`status`、`totalAmount`、`remark`、`createdAt`、`paidAt`、`cancelReason`、`timeline[{status,at,operator,note}]` |
| `order_items` | Array | `id`、`orderId`、`dishId`、`specId`、`name`、`specName`、`emoji`、`qty`、`unitPrice`、`note` |
| `users` | Array | `id`、`nickname`、`role`（customer/staff，仅演示标识） |

## 6. 核心流程与状态机

**下单支付**：选桌 → 加购 → 确认下单 → `createOrder`（校验菜品/规格/库存、重算总额、扣库存、清购物车、写订单与明细，经 `commit` 一次性提交）→ `pending_pay` → 模拟支付弹窗（明确不扣款）→ `simulatePay` → `paid` → 广播变更 → 商家端可见。

**状态机**：`pending_pay → paid / cancelled`；`paid → cooking / cancelled`；`cooking → served`；`served → completed`；`completed / cancelled` 为终态。非法跃迁一律 `E004`，取消必须填写原因（否则 `E006`），每步写入 `timeline`。

**加菜与取消**：加菜仅允许 `paid` 状态且原订单 `tableId` 与当前 `cart.tableId` 一致，追加明细并合并总额，状态保持 `paid`（不绕过模拟支付）；待支付可顾客取消、待接单可商家取消并记原因，制作中不可取消；时间线 `operator` 按实际操作方记录。

## 7. 一致性与异常处理

- **原子性**：多步写入组装为 `changes` 对象后调用 `commit()`，写前快照、失败回滚；单键写入用 `write()` 捕获异常返回 `E001`。
- **金额可信**：页面传入的金额不被采信，单价由 `dish.price + spec.priceDelta` 计算，总额由明细求和。
- **输入边界**：数量 1~99、备注 60 字截断、价格正整数分、库存非负整数、桌号/分类归属与上下架校验。
- **自愈能力**：`ensureInitialized()` 每次读取前校验核心键健康度，检测到版本匹配但结构损坏时整体恢复种子数据，并通过 `consumeRepairFlag()` 提示「演示数据异常，已恢复初始数据」（`E007`）。
- **错误码**：`E001` 存储失败、`E002` 售罄/库存不足、`E003` 数量非法、`E004` 状态跃迁非法、`E005` 未选桌号、`E006` 参数非法、`E007` 数据损坏。

## 8. 安全与合规

- 不采集真实手机号、身份证、支付凭据；演示用户仅为本地标识。
- 模拟支付在弹窗与首页明确标注「不产生真实扣款」；恢复演示数据需二次确认。
- 商家端仅做角色提示与操作确认，不宣称服务端鉴权；`project.config.json` 使用 `touristappid` 测试号占位，无真实密钥入库；已移除不生效的统计依赖及占位 `applicationId`。

## 9. 构建、校验与交付

- **版本标识**：`config/version.js`（`1.2.0` / `V1.2开发版`）、`project.config.json` 描述、首页角标与免责声明、商家工作台重置提示、README 与四份文档一致；GitHub 仓库 `AECJ155/wechat-ordering-miniprogram` 当前保留 `V1.0(开发版)` 历史版本。
- **静态校验项**：JSON 严格解析、页面四件套存在性、`usingComponents` 路径、WXML 禁用语法与事件绑定、WXSS 变量与括号配对、全部 JS `node --check`。
- **逻辑校验**：静态校验 0 错误；Node 模拟 `wx` 存储运行业务主链路、异常用例与 V1.0 技术债回归断言，共 57 项断言全部通过。
- **预览与备份**：WorkBuddy 小程序应用卡预览；V1.0 源码已通过 GitHub 接口上传并打 `V1.0(开发版)` 标签。
- **本机限制**：未安装微信开发者工具，无法执行原生编译、模拟器与真机调试。

## 10. V1.0 技术债修复记录（V1.2开发版已处理）

| 级别 | 原问题 | V1.2 处理方式 |
|---|---|---|
| 高 | 待支付订单加菜直接置为 `paid` 绕过模拟支付；加菜不校验桌号归属 | `createOrder` 仅允许 `paid` 状态加菜，校验 `existing.tableId === cart.tableId`，状态保持 `paid` |
| 高 | `globalData.appendOrderId` 仅提交成功后清空，放弃加菜污染后续下单 | 菜单页仅 `?append=1` 入口保留上下文；`refresh()` 校验订单存在/状态 `paid`/桌号匹配；确认页无 append 参数时清空 |
| 高 | `ensureInitialized()` 仅校验 `settings.version`，核心键损坏不自愈 | 引入 `isHealthySnapshot()`，损坏时整体重置种子并通过 `consumeRepairFlag()` 给出 `E007` 提示 |
| 中 | 商家菜品编辑/上下架/库存入口缺失，编辑清空 `specs` 与 `soldOut` | 补齐菜品编辑、上下架、库存调整与分类管理四 Tab；`upsertDish` 编辑时沿用原有 `specs / soldOut / enabled / image` |
| 中 | 顾客取消订单时间线误记为「商家」 | `updateOrderStatus` 增加 `operator` 参数，顾客端取消传入「顾客」 |
| 中 | 统计依赖占位 `applicationId`、未构建 `miniprogram_npm`、异常静默吞掉 | 移除统计依赖与锁文件，保留纯本地实现 |
| 低 | `wx:key="index"`、WXSS 硬编码色值、规格弹窗显示单价、缺分类管理与订单历史 | 时间线增加 `key` 并用 `wx:key="key"`；色值收敛到 `app.wxss` 主题变量；规格弹窗显示小计与单价×数量并扣除购物车同菜品数量；新增分类管理与订单历史页；清理未使用组件声明 |

**后续版本待办（非缺陷）**：引入 Vant Weapp / WeUI 组件库、建设 Vue 3 + Element Plus 独立商家后台及配套服务端/云端数据层。

## 11. 演进路线

1. **云端化**：引入服务端/云端数据层与接口（事务、归属校验、索引、统一订单状态机与商家鉴权），随后仅替换 `repositories/` 数据源；页面与服务层复用。
2. **真实支付**：接入微信登录获取 `openid` 与 `session_key`，金额服务端重算、支付回调验签与幂等处理；登录方式不可与支付解耦。
3. **按确定选型扩展**：顾客端保持微信原生小程序并引入 Vant Weapp / WeUI 组件库；建设 Vue 3 + Element Plus 独立商家管理后台，承接商品、订单、桌台与经营统计，脱离本地缓存的单设备限制。
