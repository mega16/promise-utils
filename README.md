# Promise Utils

一个实用的JavaScript/TypeScript Promise工具库，提供各种Promise操作的便捷方法。

## 安装

```bash
npm install promise-utils
# 或
yarn add promise-utils
# 或
pnpm add promise-utils
```

## 功能特性

- 🚀 并发控制 - 限制同时执行的Promise数量
- ⏰ 超时控制 - 为Promise添加超时机制
- ❌ 可取消Promise - 支持取消正在执行的Promise
- 📋 顺序执行 - 按顺序执行Promise数组
- 🔄 重试机制 - 自动重试失败的Promise
- 🔒 异步锁 - 实现简单的异步锁机制
- 🎯 单次解析 - 确保Promise只解析一次
- 🔄 回调转Promise - 将回调函数转换为Promise

## API 文档

### concurrentPromises(promises, limit)

并发控制Promise执行，限制同时执行的Promise数量。

```typescript
import { concurrentPromises } from 'promise-utils';

// 示例：限制同时最多执行3个请求
const urls = [
  'https://api.example.com/data1',
  'https://api.example.com/data2',
  'https://api.example.com/data3',
  'https://api.example.com/data4',
  'https://api.example.com/data5'
];

const promises = urls.map(url => fetch(url));

concurrentPromises(promises, 3)
  .then(results => {
    console.log('所有请求完成:', results);
  })
  .catch(error => {
    console.error('请求失败:', error);
  });
```

### promiseWithTimeout(promise, ms)

为Promise添加超时控制。

```typescript
import { promiseWithTimeout } from 'promise-utils';

// 示例：为API请求添加5秒超时
const apiRequest = fetch('https://api.example.com/slow-endpoint');

promiseWithTimeout(apiRequest, 5000)
  .then(response => {
    console.log('请求成功:', response);
  })
  .catch(error => {
    if (error.message.includes('Timeout')) {
      console.error('请求超时');
    } else {
      console.error('请求失败:', error);
    }
  });
```

### cancellablePromise(promise)

创建可取消的Promise。

```typescript
import { cancellablePromise } from 'promise-utils';

// 示例：可取消的长时间运行任务
const longRunningTask = new Promise(resolve => {
  setTimeout(() => resolve('任务完成'), 10000);
});

const { promise, cancel } = cancellablePromise(longRunningTask);

promise
  .then(result => console.log('任务结果:', result))
  .catch(error => {
    if (error.isCanceled) {
      console.log('任务被取消');
    } else {
      console.error('任务失败:', error);
    }
  });

// 5秒后取消任务
setTimeout(() => {
  cancel();
}, 5000);
```

### sequencePromises(promiseFactories)

按顺序执行Promise数组。

```typescript
import { sequencePromises } from 'promise-utils';

// 示例：按顺序执行数据库操作
const operations = [
  () => createUser({ name: 'Alice' }),
  () => createUser({ name: 'Bob' }),
  () => createUser({ name: 'Charlie' })
];

sequencePromises(operations)
  .then(() => {
    console.log('所有用户创建完成');
  })
  .catch(error => {
    console.error('创建用户失败:', error);
  });
```

### retryPromise(promiseFn, maxAttempts, interval)

为Promise添加重试机制。

```typescript
import { retryPromise } from 'promise-utils';

// 示例：重试API请求，最多重试3次，间隔1秒
const fetchData = () => fetch('https://api.example.com/unreliable-endpoint');

retryPromise(fetchData, 3, 1000)
  .then(response => {
    console.log('请求成功:', response);
  })
  .catch(error => {
    console.error('重试次数用尽:', error);
  });
```

### onceResolvedPromise(executor)

确保Promise只解析一次。

```typescript
import { onceResolvedPromise } from 'promise-utils';

// 示例：防止多次解析的Promise
let resolveCount = 0;

const promise = onceResolvedPromise((resolve, reject) => {
  // 模拟异步操作
  setTimeout(() => {
    resolveCount++;
    console.log('解析次数:', resolveCount);
    resolve('只解析一次');
  }, 1000);
});

promise.then(result => {
  console.log('结果:', result); // 只会输出一次
});
```

### callbackToPromise(fn, ...args)

将回调函数转换为Promise。

```typescript
import { callbackToPromise } from 'promise-utils';

// 示例：将Node.js的fs.readFile转换为Promise
import * as fs from 'fs';

const readFilePromise = callbackToPromise(fs.readFile, 'package.json', 'utf8');

readFilePromise
  .then(data => {
    console.log('文件内容:', data);
  })
  .catch(error => {
    console.error('读取文件失败:', error);
  });
```

### promiseChain(taskFactories)

动态生成Promise链。

```typescript
import { promiseChain } from 'promise-utils';

// 示例：创建动态的Promise链
const tasks = [
  () => Promise.resolve('步骤1完成'),
  () => Promise.resolve('步骤2完成'),
  () => Promise.resolve('步骤3完成')
];

promiseChain(tasks)
  .then(() => {
    console.log('所有步骤完成');
  })
  .catch(error => {
    console.error('步骤执行失败:', error);
  });
```

### acquireLock()

获取异步锁，确保同一时间只有一个操作执行。

```typescript
import { acquireLock } from 'promise-utils';

// 示例：使用异步锁保护共享资源
async function updateSharedResource() {
  await acquireLock();
  
  try {
    console.log('开始更新共享资源');
    // 模拟异步操作
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log('共享资源更新完成');
  } finally {
    // 锁会自动释放
  }
}

// 同时调用多次，但会按顺序执行
updateSharedResource();
updateSharedResource();
updateSharedResource();
```

## 类型定义

所有方法都提供完整的TypeScript类型定义，支持类型安全的使用。

## 许可证

MIT

## 贡献

欢迎提交Issue和Pull Request！