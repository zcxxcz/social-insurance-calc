# Mini 五险一金计算器（Next.js + Tailwind + Supabase）— requirement.md

> 这是本项目的“上下文管理中枢”。后续所有开发都以本文档为准：目标、范围、数据结构、核心逻辑、前端功能、以及详细的 todolist（从环境搭建到最终验收）。

## 1. 项目目标

构建一个迷你的“五险一金”计算器 Web 应用：
- 从 Excel 导入“城市社保标准”和“员工工资数据”到 Supabase。
- 根据城市标准（以佛山为例）计算每位员工的公司缴纳金额。
- 将结果写入 Supabase，并在网页端以表格展示。

## 2. 技术栈（确定）

- 前端框架：Next.js（从零初始化；当前工作区无现成项目骨架）
- UI/样式：Tailwind CSS
- 数据库/后端：Supabase（Postgres + API）

## 3. 范围与护栏（防止跑偏）

### IN（本期必须做）
- 3 个页面：`/`、`/upload`、`/results`
- Excel 上传导入到 Supabase：写入 `cities`、`salaries`
- 执行一次“按年计算 + 写入 results”流程
- `/results` 自动加载 `results` 全量数据并表格展示

### OUT（本期明确不做）
- 真实五险一金分项（养老/医疗/失业/工伤/生育/公积金）拆分：本项目只用 `rate` 作为“简化综合比例”
- 员工/城市 CRUD 管理后台（只通过 Excel 导入/覆盖）
- 结果导出（Excel/CSV）、打印、分享
- 多城市/多年份对比分析（MVP 只跑“佛山 + 指定 year”）
- 复杂权限系统（默认单人内部工具；安全策略见第 8 节）

## 4. Supabase 数据库设计（按需求）

> 注：以下为逻辑字段定义；真实建表时需补充索引/唯一约束以支持 upsert。

### 4.1 `cities`（城市标准表）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | int (PK) | 主键 |
| city_name | text | 城市名 |
| year | text | 年份（建议存 `"2024"`） |
| base_min | int | 社保基数下限 |
| base_max | int | 社保基数上限 |
| rate | float | 简化综合比例（如 `0.15`） |

建议约束（用于 upsert）：
- 唯一键：`(city_name, year)`

### 4.2 `salaries`（员工工资表）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | int (PK) | 主键 |
| employee_id | text | 员工工号 |
| employee_name | text | 员工姓名 |
| month | text | 年份月份 `YYYYMM`（建议存 `"202401"`） |
| salary_amount | int | 该月工资金额 |

建议约束（用于 upsert）：
- 唯一键：`(employee_id, month)`

### 4.3 `results`（计算结果表）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | int (PK) | 主键 |
| employee_name | text | 员工姓名 |
| avg_salary | float | 年度月平均工资 |
| contribution_base | float | 最终缴费基数 |
| company_fee | float | 公司缴纳金额 |

约定：每次“执行计算”会先清空 `results`，再写入本次计算结果（latest-only）。

## 5. Excel 导入约定（基于当前工作区样例）

当前工作区存在样例文件：
- `cities.xlsx`
- `salaries.xlsx`

解析到的 header（来自 Python/openpyxl 读取）：
- `cities.xlsx`/sheet `cities`：`('id', 'city_namte ', 'year', 'rate', 'base_min', 'base_max')`
  - 注意：`city_namte ` 似乎是 `city_name` 的拼写错误且带尾随空格
- `salaries.xlsx`/sheet `salaries`：`('id', 'employee_id', 'employee_name', 'month', 'salary_amount')`

导入规则（MVP）：
- 允许 Excel 多余列：忽略
- 必填列缺失：拒绝导入并返回可读错误
- 自动字段名归一化：trim 空格；并将 `city_namte` 映射为 `city_name`
- `year`、`month`：无论 Excel 为数字/文本，导入时统一转为 text（`"2024"` / `"202401"`）

## 6. 核心业务逻辑（计算函数）

> 计算以“佛山”为例，并按 `cities.year` 过滤工资月份。

城市与年份选择（MVP 默认）：
- 目标城市固定为 `city_name = "佛山"`
- 若 `cities` 中存在多条佛山记录（多年份）：默认选择 `year` 最大的一条作为本次计算的 year
- 该 year 将用于过滤 `salaries.month`（取 YYYY）

输入数据源：
- `salaries` 全量行
- `cities` 中的目标城市（佛山）+ 目标年份（`cities.year`）

步骤：
1) 从 `salaries` 读取所有数据。
2) 过滤出 `month` 年份 = `cities.year` 的工资记录。
3) 按员工分组（以 `employee_id` 为唯一键），计算“年度月平均工资” `avg_salary`：
   - 同一 `employee_id` 下，对该 year 存在的月份求简单平均（缺失月份不补 0）。
4) 从 `cities` 读取佛山对应 year 的 `base_min`、`base_max`、`rate`。
5) 计算“最终缴费基数” `contribution_base`：
   - 若 `avg_salary < base_min`：取 `base_min`
   - 若 `avg_salary > base_max`：取 `base_max`
   - 否则：取 `avg_salary`
6) 计算 `company_fee = contribution_base * rate`。
7) 清空 `results`。
8) 将每位员工结果（姓名、平均工资、缴费基数、公司缴纳金额）写入 `results`。

补充说明：
- 计算分组使用 `employee_id`，避免同名合并误算；写入 `results` 时仅保存展示用的 `employee_name`（与需求表结构保持一致）。

错误/边界处理（MVP）：
- 找不到佛山对应 year 的城市标准：直接失败并提示“缺少城市标准数据”
- 某员工在该 year 无任何工资记录：跳过该员工（不写入 results）
- `base_min/base_max/rate` 为空：视为数据错误并失败（避免计算出不可控结果）

## 7. 前端页面功能（3 页）

### 7.1 `/`（主页）

- 作为入口与导航中枢
- 两张 Card（并排/竖排自适应）：
  - Card 1：`数据上传` → `/upload`
  - Card 2：`结果查询` → `/results`

### 7.2 `/upload`（数据上传与操作页）

两个按钮：
- `上传数据`：选择 Excel，导入到 Supabase 的 `cities` 与 `salaries`
- `执行计算并存储结果`：触发第 6 节的计算流程并写入 `results`

按钮行为补充（MVP 默认）：
- 计算时不让用户手动选 year；直接按第 6 节规则自动选取佛山最新 year

最小交互反馈（MVP）：
- 成功/失败 toast 或 alert（含错误信息）
- 显示导入行数、写入行数

### 7.3 `/results`（结果展示页）

- 页面加载自动从 Supabase 的 `results` 拉取全量数据
- 使用 Tailwind 的表格展示
  - 表头字段与 `results` 一一对应：`employee_name`、`avg_salary`、`contribution_base`、`company_fee`

## 8. 安全与密钥策略（MVP 默认）

这是一个“内部单人工具”的 MVP：
- 客户端仅使用 `anon/public` key 进行只读查询（如 /results）
- 所有写操作（Excel 导入、执行计算、truncate results、批量写入）都放在 Next.js 服务端（Route Handlers / Server Actions）中，使用服务端环境变量；禁止将 `service_role` 暴露到浏览器

参考（官方）：
- Supabase + Next.js 服务端指南（SSR/Server-Side）
  - https://supabase.com/docs/guides/auth/server-side/nextjs
- Next.js Route Handlers
  - https://nextjs.org/docs/app/getting-started/route-handlers
- Supabase RLS（若后续要多用户/公网部署再启用并完善策略）
  - https://supabase.com/docs/guides/database/postgres/row-level-security

## 9. 关键默认值与待确认（Review 时请重点看）

### 默认值（已采用）
- 只生成一个需求+计划文档（本文件）
- 平均工资口径：按 `cities.year` 过滤工资记录，按“存在月份”简单平均
- 导入：cities 按 `(city_name, year)` upsert；salaries 按 `(employee_id, month)` upsert；results 计算前 truncate
- 只做“佛山”计算（MVP 固定城市）

### 待确认（会影响实现）
- （已确认）员工分组键：按 `employee_id` 分组（显示仍用 `employee_name`）。

## 10. todolist（详细步骤，从 0 到可用）

> 说明：当前工作区没有 Next.js 项目代码，todolist 从“初始化项目”开始。

### A. 环境与项目初始化
1) 初始化 Next.js 项目（TypeScript）
2) 安装并配置 Tailwind CSS
3) 约定目录结构（App Router 优先；统一 `app/` 结构）
4) 配置基础样式（全局字体、容器、Card、Button、Table 的 Tailwind 组件样式约定）

### B. Supabase 初始化与数据表
5) 创建 Supabase 项目（本地记录 URL、keys）
6) 在 Supabase 建表：`cities`、`salaries`、`results`
7) 添加唯一约束/索引：`cities(city_name, year)`；`salaries(employee_id, month)`
8) 在 Next.js 中配置环境变量（区分 server-only 与 NEXT_PUBLIC）
9) 封装 Supabase client（浏览器只读 client；服务端写入 client）

### C. Excel 导入（/upload 的“上传数据”按钮）
10) 选型并集成 Excel 解析库（建议 SheetJS/xlsx）
11) 定义 Excel → DB 的字段映射与归一化规则
    - trim header；`city_namte` → `city_name`
    - `year`/`month` 转 text（补齐 6 位 month）
12) 服务端导入 API（写入 `cities`、`salaries`）
13) 批量 upsert 策略
    - 分批提交（避免单次 payload 过大）
    - 错误聚合与可读错误返回
14) `/upload` 页面接入：选择文件、上传、展示导入统计信息

### D. 计算与写入结果（/upload 的“执行计算并存储结果”按钮）
15) 实现纯计算模块（输入：该 year 的工资集合 + 城市标准；输出：results 行）
16) 服务端计算 API：
    - 读取 `cities`（佛山 + year）
    - 读取 `salaries` 并按 year 过滤
    - 分组 → 平均 → clamp → fee
    - truncate `results` → 批量写入
17) `/upload` 页面接入：点击后展示执行进度与结果统计

### E. 结果展示（/results）
18) 服务端/客户端读取 `results` 全量数据
19) Tailwind 表格组件实现（列与字段一致）
20) 空状态、加载态、错误态（最小实现）

### F. 端到端验收
21) 使用样例 Excel：导入 → 计算 → /results 展示全流程跑通
22) 边界场景验收（见第 11 节）

## 11. 验收与验证（可执行的检查清单）

### 11.1 数据库层验证
- `cities` 能通过 `(city_name, year)` upsert 覆盖
- `salaries` 能通过 `(employee_id, month)` upsert 覆盖
- `results` 在计算前被清空，计算后写入 N 行（N=员工数）

### 11.2 功能流验证（建议顺序）
1) `/upload` 上传样例 Excel → Supabase 中 `cities/salaries` 行数正确
2) 点击“执行计算并存储结果” → `results` 表有数据
3) 打开 `/results` → 表格展示字段与数值正确

### 11.3 关键边界场景
- Excel 缺少必填列 → 前端显示错误原因
- 佛山 + year 的城市标准缺失 → 计算失败并提示
- 某员工 year 内无工资 → 该员工不出现在 results
