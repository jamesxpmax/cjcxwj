# 业务组件文档

本文档包含用户选择、部门选择、群组选择、用户展示等业务组件的使用说明。

---

## 目录

- [类型统一规范](#类型统一规范)
- [UserSelect 用户选择组件](#userselect-用户选择组件)
- [DepartmentSelect 部门选择组件](#departmentselect-部门选择组件)
- [ChatSelect 群组选择组件](#chatselect-群组选择组件)
- [UserDisplay 用户展示组件](#userdisplay-用户展示组件)
- [UserProfile 用户详情组件](#userprofile-用户详情组件)

---

## 类型统一规范

### 部门类型

从 `@/components/business-ui/department-select` 导入 `DepartmentValue` 作为选择器的值。必填 `id`（取 `departmentID`）和 `name`（展示名称），均为 `string`；可选 `avatar?`、`raw?`。部门名称按应用的地区语言显示，缺少对应译名时先尝试英文。

原始结构 `DepartmentInfo` 的识别字段为 `departmentID`、`larkDepartmentID`、`name: I18nText`。

同一入口的 `Department` 是原始结构，**不是值类型**，不能标注或承载 `{ id, name }` 值。

### 群组类型

```typescript
/** 群组数据结构 */
interface Chat {
  /** 唯一标识：对应 chatID */
  id: string;
  /** 群组名称按应用的地区语言显示，缺少对应译名时先尝试英文。 */
  name: string;
  /** 头像：URL 或 16 进制 RGB 颜色 */
  avatar: string;
}
```

---

## UserSelect 用户选择组件

**组件路径**：`@/components/business-ui/user-select`

### 功能概述

- 用户字段选择组件，用于表单中录入"人员"字段
- 通过触发器打开弹层，弹层内置搜索功能（始终可用）
- 仅支持 **ID 模式**：`value/onChange` 只使用用户 `user_id`（string）
- 组件在 UI 上可展示用户信息（头像/名称），但对外值仅返回/接收 `id`
- 组件自带用户检索能力，无需额外传搜索接口/数据源

### 类型定义

```typescript

/** 触发器类型 */
type TriggerType = 'button' | 'search' | 'custom';

/** 单选模式 Props */
interface UserSelectSingleProps {
  /** 当前选中的用户 ID，空值为 null */
  value: string | null;
  /** 选中变化回调 */
  onChange: (value: string | null) => void;
  /** 是否多选，单选时为 false 或不传 */
  multiple?: false;
  /** 触发器类型，仅影响样式，不影响搜索功能 */
  triggerType?: TriggerType;
  /** 是否禁用 */
  disabled?: boolean;
  /** 占位文本 */
  placeholder?: string;
}

/** 多选模式 Props */
interface UserSelectMultipleProps {
  /** 当前选中的用户 ID 列表，空值为 [] */
  value: string[];
  /** 选中变化回调 */
  onChange: (value: string[]) => void;
  /** 是否多选，多选时为 true */
  multiple: true;
  /** 触发器类型 */
  triggerType?: TriggerType;
  /** 是否禁用 */
  disabled?: boolean;
  /** 占位文本 */
  placeholder?: string;
}

type UserSelectProps = UserSelectSingleProps | UserSelectMultipleProps;
```

### Props 说明

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `value` | `string \| null` / `string[]` | - | **必填**。单选传 `string \| null`（用户 ID），多选传 `string[]` |
| `onChange` | `function` | - | **必填**。值变化回调，返回值形态与 `value` 匹配 |
| `multiple` | `boolean` | `false` | 是否多选 |
| `triggerType` | `'button' \| 'search' \| 'custom'` | `'button'` | 触发器类型，仅影响样式 |
| `disabled` | `boolean` | `false` | 是否禁用 |
| `placeholder` | `string` | 跟随应用的地区语言 | 传入自定义文本可覆盖默认提示 |

### 受控规范

> ⚠️ **强约束**

1. **必须受控**：始终传 `value` + `onChange`
2. **禁止传**：`undefined` / `User` 对象 / 其他类型
3. **空值规则**：
   - 单选清空：`null`
   - 多选清空：`[]`

### 使用示例

```tsx
import { useState } from 'react';
import { UserSelect } from '@/components/business-ui/user-select';

// 单选
function SingleSelectExample() {
  const [userId, setUserId] = useState<string | null>(null);

  return (
    <UserSelect
      value={userId}
      onChange={setUserId}
    />
  );
}

// 多选
function MultipleSelectExample() {
  const [userIds, setUserIds] = useState<string[]>([]);

  return (
    <UserSelect
      multiple
      value={userIds}
      onChange={setUserIds}
      getOptionDisabled={(user) => user.id === 'disabled-id'}
    />
  );
}
```

---

## DepartmentSelect 部门选择组件

**组件路径**：`@/components/business-ui/department-select`

### 功能概述

- 部门字段选择组件，用于表单中录入"部门/组织"字段
- 通过触发器打开弹层，弹层内置搜索功能（始终可用）
- 仅支持**对象模式**（不支持传 ID/string）
- 选择后自动回显已选部门信息：部门名称（多选以 tag 形式展示）
- 组件自带部门检索能力，无需额外传搜索接口/数据源

### 类型定义

单选与多选共用 `DepartmentSelectProps`。TypeScript 不会根据 `multiple` 自动收窄 `onChange` 的参数类型，回调中用 `Array.isArray` 区分。

### Props 说明

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `value` | `DepartmentValue \| DepartmentValue[] \| null` | - | 受控值，可选；单选传单值，多选传数组 |
| `defaultValue` | `DepartmentValue \| DepartmentValue[] \| null` | - | 非受控初始值，可选 |
| `onChange` | `(value: DepartmentValue \| DepartmentValue[] \| null) => void` | - | 值变化回调，可选 |
| `multiple` | `boolean` | `false` | 是否多选 |
| `triggerType` | `'button' \| 'search' \| 'custom'` | `'button'` | 触发器类型，仅影响样式 |
| `disabled` | `boolean` | `false` | 是否禁用 |
| `placeholder` | `string` | 跟随应用的地区语言 | 传入自定义文本可覆盖默认提示 |
| `emptyText` | `string` | 跟随应用的地区语言 | 无匹配结果时的提示 |
| `getOptionDisabled` | `(value: DepartmentValue) => boolean` | - | 判断选项是否禁用，被禁用的已选项 tag 不显示删除按钮 |

### 受控规范

受控时传 `value` 和 `onChange`，非受控时可传 `defaultValue`。使用部门对象，单选清空为 `null`，多选清空为 `[]`。

### 使用示例

```tsx
import { useState } from 'react';
import { DepartmentSelect, type DepartmentValue } from '@/components/business-ui/department-select';

// 单选
function Single() {
  const [department, setDepartment] = useState<DepartmentValue | null>(null);
  return <DepartmentSelect value={department} onChange={(value) => setDepartment(Array.isArray(value) ? (value[0] ?? null) : value)} />;
}

// 多选
function Multiple() {
  const [departments, setDepartments] = useState<DepartmentValue[]>([]);
  return <DepartmentSelect multiple value={departments} onChange={(value) => setDepartments(Array.isArray(value) ? value : value == null ? [] : [value])} />;
}
```

---

## ChatSelect 群组选择组件

**组件路径**：`@/components/business-ui/chat-select`

### 功能概述

- 群组字段选择组件，用于表单中录入"群组"字段
- 通过触发器打开弹层，弹层内置搜索功能（始终可用）
- **仅支持 ID 模式**：`value/onChange` 只使用群组 `chatID`（string），该 ID 为飞书群聊 ID
- 组件在 UI 上可展示群组信息（头像/名称），但对外值仅返回/接收 `chatID`
- 选择后自动回显已选群组信息：群头像 + 群名称（多选以 tag 形式展示）
- 组件自带群组检索能力，无需额外传搜索接口/数据源

### 类型定义

```typescript
/** 触发器类型 */
type TriggerType = 'button' | 'search' | 'custom';

/** 单选模式 Props */
interface ChatSelectSingleProps {
  /** 当前选中的群组 ID，空值为 null */
  value: string | null;
  /** 选中变化回调 */
  onChange: (value: string | null) => void;
  /** 是否多选，单选时为 false 或不传 */
  multiple?: false;
  /** 触发器类型，仅影响样式，不影响搜索功能 */
  triggerType?: TriggerType;
  /** 是否禁用 */
  disabled?: boolean;
  /** 占位文本 */
  placeholder?: string;
}

/** 多选模式 Props */
interface ChatSelectMultipleProps {
  /** 当前选中的群组 ID 列表，空值为 [] */
  value: string[];
  /** 选中变化回调 */
  onChange: (value: string[]) => void;
  /** 是否多选，多选时为 true */
  multiple: true;
  /** 触发器类型 */
  triggerType?: TriggerType;
  /** 是否禁用 */
  disabled?: boolean;
  /** 占位文本 */
  placeholder?: string;
}

type ChatSelectProps = ChatSelectSingleProps | ChatSelectMultipleProps;
```

### Props 说明

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `value` | `string \| null` / `string[]` | - | **必填**。单选传 `string \| null`（群组 ID），多选传 `string[]` |
| `onChange` | `function` | - | **必填**。值变化回调，返回值形态与 `value` 匹配 |
| `multiple` | `boolean` | `false` | 是否多选 |
| `triggerType` | `'button' \| 'search' \| 'custom'` | `'button'` | 触发器类型，仅影响样式 |
| `disabled` | `boolean` | `false` | 是否禁用 |
| `placeholder` | `string` | 跟随应用的地区语言 | 传入自定义文本可覆盖默认提示 |
| `getOptionDisabled` | `(chat) => boolean` | - | 判断选项是否禁用 |

### 受控规范

> ⚠️ **强约束**

1. **必须受控**：始终传 `value` + `onChange`
2. **禁止传**：`undefined` / 群组对象 / 其他类型
3. **空值规则**：
   - 单选清空：`null`
   - 多选清空：`[]`

### 使用示例

```tsx
import { useState } from 'react';
import { ChatSelect } from '@/components/business-ui/chat-select';

// 单选
function SingleSelectExample() {
  const [chatId, setChatId] = useState<string | null>(null);

  return (
    <ChatSelect
      value={chatId}
      onChange={setChatId}
    />
  );
}

// 多选
function MultipleSelectExample() {
  const [chatIds, setChatIds] = useState<string[]>([]);

  return (
    <ChatSelect
      multiple
      value={chatIds}
      onChange={setChatIds}
      getOptionDisabled={(chat) => chat.id === 'disabled-id'}
    />
  );
}
```

---

## UserDisplay 用户展示组件

**组件路径**：`@/components/business-ui/user-display`

### 功能概述

- 用于所有用户信息的展示场景
- 显示用户**头像**和**姓名**
- 支持单用户和多用户展示
- 点击用户会弹出 `UserProfile` 卡片
- 当没有用户的 name 和 avatar 时，只要确保传递了 `value` 即可，组件会自动查询用户信息
- 传字符串 `id` 时必须是**妙搭数字 userId**：Base 人员列读出的 id、`req.userContext.userId`、`window.userId` 都属于这一套
- `ou_…` 这类非数字 id 会被查询层 `listUsersByIds` 过滤，查不到姓名、显示为未知用户
- 不要为此先做 open_id→userId 换算再传

> ⚠️ **注意**：当不传递 `showLabel` 时，组件会同时展示用户头像和姓名。如果只需要头像，需要传递 `showLabel={false}`

### 类型定义

```typescript

/** 头像尺寸 */
type AvatarSize = 'small' | 'medium' | 'large';

/** UserDisplay Props */
interface IUserDisplayProps {
  /** 用户 ID */
  value?: string[];
  /** 头像尺寸 */
  size?: AvatarSize;
  /** 自定义样式类名 */
  className?: string;
  /** 自定义内联样式 */
  style?: React.CSSProperties;
  /** 是否显示用户姓名，默认 true。设为 false 则只展示头像 */
  showLabel?: boolean;
}
```

### Props 说明

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `value` |  `string[]` | - | 用户 ID 数组 |
| `size` | `'small' \| 'medium' \| 'large'` | `'medium'` | 头像尺寸 |
| `className` | `string` | - | 自定义样式类名 |
| `style` | `React.CSSProperties` | - | 自定义内联样式 |
| `showLabel` | `boolean` | `true` | 是否显示用户姓名，设为 `false` 只展示头像 |

### 使用示例

```tsx
import { UserDisplay } from '@/components/business-ui/user-display';

// 单用户展示 - 使用妙搭数字 userId
function SingleUserExample() {
  return (
    <UserDisplay
      value={["1234567890123456"]}
      size="small"
    />
  );
}

// 多用户展示 - 使用 ID 数组
function MultipleUsersExample() {
  const userIds: string[] = ['1', '2', '3'];

  return (
    <UserDisplay
      value={userIds}
      size="medium"
      className="project-members"
    />
  );
}

// 仅展示头像（value 同样传妙搭数字 userId）
function AvatarOnlyExample() {
  return (
    <UserDisplay
      value={["1234567890123456"]}
      showLabel={false}
    />
  );
}
```

### 最佳实践

- 根据展示场景选择合适的组件尺寸
- 对于用户信息`user_id`，**禁止直接展示文本**，总是使用 `UserDisplay` 组件展示
- 对于需要显示完整用户详情的场景，使用 `UserProfile` 组件

---

## UserProfile 用户详情组件

**组件路径**：`@/components/business-ui/user-profile/user-profile`

业务代码统一使用 `UserDisplay` 或 `UserProfile`，无需自行判断品牌或直接引入底层名片 SDK。

### 功能概述

- 用于显示用户详细信息卡片
- 组件根据应用品牌自动选择名片。`feishu` 使用飞书官方名片，`lark` 使用妙搭人员名片。接口返回简版资料时，两者都展示简单信息卡片。
- 自动处理用户状态和类型标识
- 提供邮箱链接功能
- 支持错误重试机制

### 类型定义

```typescript
/** UserProfile Props */
interface UserProfileProps {
  /** 用户 ID*/
  value?: string;
}
```

### Props 说明

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `value` | `string` | - | 用户 ID |

### 使用示例

```tsx
import { UserProfile } from '@/components/business-ui/user-profile/user-profile';

// 基础用法 - 使用字符串 ID
function BasicExample() {
  return <UserProfile value="user-123" />;
}
```
