/**
 * 并发控制
 * @param promises
 * @param limit
 * @returns
 */
export const concurrentPromises = (promises: Promise<any>[], limit: number) => {
  return new Promise((resolve, reject) => {
    let i = 0;
    let result: any[] = [];
    let completedCount = 0;
    let hasRejected = false;

    const executor = () => {
      if (i >= promises.length || hasRejected) {
        return;
      }

      const promise = promises[i++];
      Promise.resolve(promise)
        .then((value) => {
          if (hasRejected) return;
          result.push(value);
          completedCount++;

          if (completedCount === promises.length) {
            resolve(result);
          } else if (i < promises.length) {
            executor();
          }
        })
        .catch((error) => {
          if (hasRejected) return;
          hasRejected = true;
          reject(error);
        });
    };

    if (promises.length === 0) {
      resolve([]);
      return;
    }

    for (let j = 0; j < limit && j < promises.length; j++) {
      executor();
    }
  });
};

/**
 * Promise Timeout
 * @param promise
 * @param ms
 * @returns
 */
export const promiseWithTimeout = (promise: Promise<any>, ms: number) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Timeout after " + ms + "ms")), ms)
    ),
  ]);

/**
 * 可取消的Promise
 * @param promise
 * @returns
 */
export const cancellablePromise = (promise: Promise<any>) => {
  let isCanceled = false;

  const wrappedPromise = new Promise((resolve, reject) => {
    promise.then(
      (value) => (isCanceled ? reject({ isCanceled, value }) : resolve(value)),
      (error) => (isCanceled ? reject({ isCanceled, error }) : reject(error))
    );
  });

  return {
    promise: wrappedPromise,
    cancel() {
      isCanceled = true;
    },
  };
};

/**
 * 按顺序执行 Promise 数组
 * @param promiseFactories 返回 Promise 的函数数组
 * @returns
 */
export const sequencePromises = (promiseFactories: (() => Promise<any>)[]) => {
  return promiseFactories.reduce(
    (chain, promiseFactory) => chain.then(() => promiseFactory()),
    Promise.resolve()
  );
};

/**
 * Promises 重试
 * @param promiseFn
 * @param maxAttempts
 * @param interval
 * @returns
 */
export const retryPromise = (
  promiseFn: () => Promise<any>,
  maxAttempts: number,
  interval: number
) => {
  return new Promise((resolve, reject) => {
    let isSettled = false;
    
    const attempt = (attemptNumber: number) => {
      if (isSettled) return;
      
      if (attemptNumber >= maxAttempts) {
        isSettled = true;
        reject(new Error("Max attempts reached"));
        return;
      }
      
      promiseFn()
        .then((value) => {
          if (!isSettled) {
            isSettled = true;
            resolve(value);
          }
        })
        .catch((error) => {
          if (isSettled) return;
          
          if (attemptNumber + 1 >= maxAttempts) {
            isSettled = true;
            reject(new Error("Max attempts reached"));
          } else {
            setTimeout(() => {
              if (!isSettled) {
                attempt(attemptNumber + 1);
              }
            }, interval);
          }
        });
    };
    
    attempt(0);
  });
};

/**
 * 确保 Promise 仅 Resolve 一次
 * @param executor
 * @returns
 */
export const onceResolvedPromise = (
  executor: (
    resolve: (value: any) => void,
    reject: (reason?: any) => void
  ) => void
) => {
  let isResolved = false;

  return new Promise((resolve, reject) => {
    executor((value) => {
      if (!isResolved) {
        isResolved = true;
        resolve(value);
      }
    }, reject);
  });
};

/**
 * 使用 Promises 代替回调
 * @param fn
 * @param args
 * @returns
 */
export const callbackToPromise = (
  fn: (...args: any[]) => void,
  ...args: any[]
) => {
  return new Promise((resolve, reject) => {
    let callbackCalled = false;

    const callback = (err: any, result: any) => {
      if (callbackCalled) return;
      callbackCalled = true;
      if (err) reject(err);
      else resolve(result);
    };

    try {
      fn(...args, callback);
    } catch (err) {
      if (!callbackCalled) {
        callbackCalled = true;
        reject(err);
      }
    }
  });
};

/**
 * 动态生成 Promise 链
 * @param taskFactories 返回 Promise 的函数数组
 * @returns
 */
export const promiseChain = (taskFactories: (() => Promise<any>)[]) => {
  return taskFactories.reduce((chain, taskFactory) => {
    return chain.then(() => taskFactory());
  }, Promise.resolve());
};

/**
 * 使用 Promises 实现简单的异步锁
 * @returns
 */
let lockQueue: Promise<void> = Promise.resolve();

export const acquireLock = (): Promise<void> => {
  const currentLock = lockQueue;

  lockQueue = lockQueue.then(() => {
    // 返回一个立即解析的 Promise，这样下一个锁就可以获取了
    return Promise.resolve();
  });

  return currentLock;
};
