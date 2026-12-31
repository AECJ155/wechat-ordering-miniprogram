# 微信点菜小程序 · 开发文档

| 项 | 内容 |
|---|---|
| 文档版本 | v1.2（对应工程版本 V1.2开发版，本地存储版） |
| 适用范围 | 开发、联调、测试与验收 |
| 配套规范 | 项目根目录 `AGENTS.md`（协作铁律与架构约束） |
| 数据方案 | 小程序本地缓存 + 代码内置种子数据，无后端、无云服务 |

## 1. 项目概述

面向堂食场景的微信小程序点菜服务，在同一设备内提供「顾客点餐 → 下单 → 模拟支付 → 商家接单出餐」的完整演示闭环。顾客端与商家端通过同一小程序入口切换，共享本地存储数据。

**明确边界**：不采集真实用户信息、不产生真实扣款、不支持跨设备同步、清缓存后数据恢复为种子数据。

## 2. 功能需求清单

| 编号 | 端 | 功能 | 优先级 | 说明 |
|---|---|---|---|---|
| F01 | 顾客 | 桌号选择 | P0 | 列表选择桌号，支持 URL 参数 `?tableId=T01` 直接进入 |
| F02 | 顾客 | 菜单浏览 | P0 | 分类锚点/切换、菜品图、价格、规格、售罄灰态 |
| F03 | 顾客 | 购物车 | P0 | 加购、增减数量、规格、备注、清空、按桌号隔离 |
| F04 | 顾客 | 提交订单 | P0 | 服务端（本地服务层）重算金额，生成订单号与明细 |
| F05 | 顾客 | 模拟支付 | P0 | 明确标注「演示，不产生扣款」，确认后进入待接单 |
| F06 | 顾客 | 订单跟踪 | P0 | 状态时间线、催单、呼叫服务员、订单历史 |
| F07 | 顾客 | 加菜 | P1 | 已支付订单追加菜品，合并金额并重新进入待接单 |
| F08 | 商家 | 订单管理 | P0 | 订单列表按状态筛选、状态推进、取消原因记录 |
| F09 | 商家 | 菜品管理 | P0 | 新增/编辑/上下架/售罄开关、库存调整；编辑保留原有规格与售罄态 |
| F10 | 商家 | 桌号管理 | P1 | 桌号与区域维护、就餐状态标记 |
| F11 | 通用 | 数据重置 | P1 | 商家端提供「恢复演示数据」，带二次确认；核心数据损坏时自动恢复并提示 |
| F12 | 商家 | 分类管理 | P1 | 分类新增/编辑/上下架、排序维护 |

## 3. 页面清单与交互说明

| 路由 | 页面 | 入口 | 核心元素 | 主要动作 |
|---|---|---|---|---|
| `pages/index/index` | 首页 | 启动 | 门店信息、桌号选择、商家端入口 | 选桌号 → 菜单；切换演示身份 |
| `pages/menu/menu` | 菜单 | 首页 / 桌号参数 | 分类栏、菜品列表、规格弹窗、底部购物车条 | 选规格、加购、跳购物车 |
| `pages/cart/cart` | 购物车 | 菜单底部条 | 明细列表、数量步进器、备注、合计 | 改数量、清空、去结算 |
| `pages/order-confirm/order-confirm` | 确认下单 | 购物车 | 桌号、明细、金额明细、备注 | 提交订单 → 模拟支付弹窗 |
| `pages/order-detail/order-detail` | 订单详情 | 下单后 / 订单历史 | 状态时间线、菜品明细、操作按钮 | 催单、呼叫服务员、加菜、取消 |
| `pages/order-history/order-history` | 订单历史 | 首页「全部订单」 | 状态筛选、订单卡片列表 | 按状态筛选、进入订单详情 |
| `pages/admin/admin` | 商家工作台 | 首页 | 订单/菜品/分类/桌号四个 Tab、数据重置 | 状态推进、菜品编辑/上下架/库存、分类维护、桌号维护 |

**路由约定**：桌面上下文以本地 `cart.tableId` 为准；加菜上下文临时存 `app.globalData.appendOrderId`，仅从订单详情「加菜」入口设置并随页面进入、提交或校验失效而清理；未选桌号禁止进入菜单与结算。

## 4. 数据结构与本地存储设计

存储键名集中定义在 `config/storage-keys.js`，全部读写经 `repositories/storage.js`。金额统一以**分**为单位存储，展示时格式化为元。

| Key | 类型 | 字段 |
|---|---|---|
| `settings` | Object | `version`、`shopName`、`initializedAt`、`demoMode: true` |
| `tables` | Array | `id`、`no`、`area`、`seats`、`status`（idle / dining） |
| `categories` | Array | `id`、`name`、`sort`、`icon`、`enabled`（上下架） |
| `dishes` | Array | `id`、`categoryId`、`name`、`desc`、`price`（分）、`image`、`specs: [{id, name, priceDelta}]`、`soldOut`、`enabled`（上下架）、`stock`、`sort` |
| `cart` | Object | `tableId`、`items: [{key, dishId, specId, name, qty, note, unitPrice}]`、`updatedAt` |
| `orders` | Array | `id`、`orderNo`、`tableId`、`tableNo`、`status`、`totalAmount`、`remark`、`createdAt`、`paidAt`、`cancelReason`、`timeline: [{status, at, operator}]` |
| `order_items` | Array | `id`、`orderId`、`dishId`、`specId`、`name`、`qty`、`unitPrice`、`note` |
| `users` | Array | `id`、`nickname`、`role`（customer / staff）— 仅演示标识 |

**种子数据**：内置 1 家门店、8 张桌、5 个分类、20 道菜品，首次启动检测 `settings.version` 与 5 类核心键健康度后写入；版本不匹配或核心数据损坏时执行整体重置并给出 `E007` 提示，避免旧数据导致字段缺失。

**一致性策略**：`createOrder` 等多步写入先在内存中构造完整快照（订单主表 + 明细 + 购物车清空 + 库存扣减），再一次性提交；任一步失败则回滚到变更前的快照并抛出 `E001`。写入后广播 `storage:changed` 事件，页面 `onShow` 同步刷新。

## 5. 业务服务层接口设计

统一位于 `services/`，返回 `{ ok: boolean, data?, error?: { code, message } }`，页面不直接操作 storage。

| 模块 | 函数 | 入参 | 出参 / 说明 |
|---|---|---|---|
| `table` | `getTables()` / `selectTable(tableId)` | `tableId` | 桌号列表 / 设置当前桌号并初始化该桌购物车 |
| `menu` | `getMenu()` / `getDishById(id)` | `id` | 分类 + 菜品树；按分类聚合 |
| `cart` | `addToCart({dishId, specId, qty, note})` | 商品项 | 合并同 `key`（dishId + specId + note），校验售罄与库存上限 |
| `cart` | `updateCartItem(key, qty)` / `clearCart()` | `key, qty` | `qty <= 0` 视为删除 |
| `order` | `createOrder({remark, appendToOrderId})` | 备注、加菜订单号 | 重算金额、生成订单号 `YYYYMMDD+序号`、写明细、扣库存、清购物车；加菜仅允许已支付待接单且同桌号 |
| `order` | `simulatePay(orderId)` | `orderId` | 仅允许「待支付」→「已支付待接单」，更新 `paidAt` 与时间线 |
| `order` | `getOrderList({status})` / `getOrderDetail(id)` | 筛选条件 | 按时间倒序；时间线项带 `key` 供 `wx:key` 使用 |
| `order` | `updateOrderStatus(orderId, nextStatus, reason?, operator?)` | 状态、原因、操作方 | 校验状态机合法性，记录时间线（顾客取消记「顾客」，商家操作记「商家」） |
| `order` | `callWaiter(orderId, type)` | `催单 / 服务` | 写入时间线并提示「演示已记录」 |
| `admin` | `upsertDish(dish)` / `toggleSoldOut(id)` / `toggleDishEnabled(id)` / `setStock(id, stock)` | 菜品对象、库存 | 校验价格、名称、分类归属；编辑保留原有规格与售罄态 |
| `admin` | `upsertCategory(category)` / `toggleCategoryEnabled(id)` | 分类对象 | 分类新增/编辑/上下架与排序 |
| `admin` | `upsertTable(table)` / `resetDemoData()` | 桌号对象 | 重置需二次确认 |

## 6. 核心业务流程

**下单与支付**
```
选桌号 → 浏览菜单 → 选规格加购 → 购物车确认 → createOrder（重算金额）
→ 订单状态「待支付」→ 模拟支付弹窗（明确不扣款）→ simulatePay
→ 「已支付待接单」→ 广播变更 → 商家端可见
```

**商家接单与出餐**：`已支付待接单 → 制作中 → 已出餐 → 已完成`，每步写入 `timeline`，顾客端通过本地变更事件刷新状态时间线。

**加菜**：顾客端从订单详情发起，复用菜单与购物车选择菜品，`createOrder` 支持 `appendToOrderId` 追加明细并重算总额；仅「已支付待接单」且原订单桌号与当前桌号一致时允许，订单状态保持「已支付待接单」，不绕过模拟支付。放弃结算或订单状态变化后加菜上下文自动失效。

**取消**：仅「待支付」可由顾客取消，「已支付待接单」可由商家取消并必填原因；已进入制作中不可取消；时间线 `operator` 按实际操作方记录。

## 7. 订单状态机与校验矩阵

| 当前状态 | 允许操作 | 目标状态 | 执行方 |
|---|---|---|---|
| 待支付 | 模拟支付 / 取消 | 已支付待接单 / 已取消 | 顾客 |
| 已支付待接单 | 接单 / 取消（填原因） | 制作中 / 已取消 | 商家 |
| 制作中 | 出餐 | 已出餐 | 商家 |
| 已出餐 | 完成 | 已完成 | 商家 |
| 已取消 / 已完成 | 无 | — | — |

非法跃迁一律返回 `E004`，不修改数据。

## 8. UI 与视觉规范

- **配色**：主色暖橙（点餐场景食欲感），背景浅灰、卡片白色，价格与关键金额用主色强调；色值统一定义在 `app.wxss` 全局主题变量中，业务 WXSS 禁止 magic color；售罄态灰度降低对比度。
- **字号**：页面标题 18px、正文 14px、辅助信息 12px；金额使用数字字体突出。
- **组件**：`dish-card`（菜品卡）、`spec-popup`（规格选择）、`stepper`（数量步进）、`order-status`（状态标签与时间线）、`empty-state`（空态）。
- **适配**：使用 `rpx` 布局，底部购物车条与操作栏需避让安全区 `env(safe-area-inset-bottom)`。
- **反馈**：所有写操作给出轻提示；模拟支付、清空购物车、恢复演示数据必须有明确确认。

## 9. 错误码与异常处理

| 码 | 场景 | 用户提示 |
|---|---|---|
| `E001` | 本地存储写入失败 / 容量超限 | 保存失败，请清理缓存后重试 |
| `E002` | 菜品已售罄或库存不足 | 该菜品暂不可点，请选择其他菜品 |
| `E003` | 数量非法或超出单品上限 | 数量需在 1~99 之间 |
| `E004` | 订单状态不允许该操作 | 当前订单状态不支持此操作 |
| `E005` | 未选择桌号或桌号无效 | 请先选择桌号 |
| `E006` | 参数校验失败 | 请检查填写内容 |
| `E007` | 本地数据损坏 | 演示数据异常，已恢复初始数据 |

## 10. 开发与验证步骤

1. 基于原生小程序基础模板初始化工程，仅增量生成业务差异；不引入云服务插件。
2. 按 `config → repositories → services → components → pages` 顺序实现，每层完成后做一次语法与编译检查。
3. 校验清单：原生编译无报错、无无效组件/路径引用、WXML 与 JS 数据字段一致。
4. 预览并走通主链路：选桌号 → 加购 → 下单 → 模拟支付 → 商家推进状态 → 顾客端同步。
5. 异常用例：售罄加购、数量越界、重复点击下单、非法状态跃迁、清缓存后种子数据恢复。
6. 交付小程序应用卡供预览；如需微信开发者工具编译/真机调试，作为应用卡之外的补充方式。

## 11. 已知限制与后续升级路线

- **限制**：数据仅存当前设备；清缓存、换设备即丢失；无真实登录与支付；不可用于生产收款。
- **升级路线**：已确定目标选型为「顾客端只用微信原生小程序 + Vant Weapp / WeUI」「商家管理后台 Vue 3 + Element Plus」。因两端分离，需先接入云端数据层与微信登录、统一订单状态机与商家鉴权，再仅替换 `repositories/` 数据源，页面与业务服务层尽量复用；若开启真实微信支付，登录必须使用微信登录以获取 openid 与 session_key，并接入支付回调验签与幂等处理。
