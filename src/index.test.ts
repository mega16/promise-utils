import { expect, test, describe, vi, beforeEach } from 'vitest'
import {
  concurrentPromises,
  promiseWithTimeout,
  cancellablePromise,
  sequencePromises,
  retryPromise,
  onceResolvedPromise,
  callbackToPromise,
  promiseChain,
  acquireLock
} from './index'

describe('concurrentPromises', () => {
  test('应该按限制并发执行 Promise', async () => {
    const promises = [
      Promise.resolve(1),
      Promise.resolve(2),
      Promise.resolve(3),
      Promise.resolve(4),
      Promise.resolve(5)
    ]
    
    const result = await concurrentPromises(promises, 2)
    expect(result).toEqual([1, 2, 3, 4, 5])
  })

  test('应该处理空数组', async () => {
    const result = await concurrentPromises([], 2)
    expect(result).toEqual([])
  })

  test('应该处理 Promise 拒绝', async () => {
    const promises = [
      Promise.resolve(1),
      Promise.reject(new Error('test error')),
      Promise.resolve(3)
    ]
    
    await expect(concurrentPromises(promises, 2)).rejects.toThrow('test error')
  })

  test('应该处理限制大于 Promise 数量', async () => {
    const promises = [Promise.resolve(1), Promise.resolve(2)]
    const result = await concurrentPromises(promises, 5)
    expect(result).toEqual([1, 2])
  })
})

describe('promiseWithTimeout', () => {
  test('应该在超时前完成 Promise', async () => {
    const promise = Promise.resolve('success')
    const result = await promiseWithTimeout(promise, 1000)
    expect(result).toBe('success')
  })

  test('应该在超时后拒绝 Promise', async () => {
    const promise = new Promise(resolve => setTimeout(resolve, 2000))
    await expect(promiseWithTimeout(promise, 100)).rejects.toThrow('Timeout after 100ms')
  })

  test('应该处理立即拒绝的 Promise', async () => {
    const promise = Promise.reject(new Error('immediate error'))
    await expect(promiseWithTimeout(promise, 1000)).rejects.toThrow('immediate error')
  })
})

describe('cancellablePromise', () => {
  test('应该在未取消时正常解析', async () => {
    const promise = Promise.resolve('success')
    const { promise: wrappedPromise } = cancellablePromise(promise)
    
    const result = await wrappedPromise
    expect(result).toBe('success')
  })

  test('应该在取消后拒绝', async () => {
    const promise = new Promise(resolve => setTimeout(() => resolve('success'), 100))
    const { promise: wrappedPromise, cancel } = cancellablePromise(promise)
    
    cancel()
    await expect(wrappedPromise).rejects.toMatchObject({ isCanceled: true })
  })

  test('应该处理原始 Promise 的拒绝', async () => {
    const promise = Promise.reject(new Error('original error'))
    const { promise: wrappedPromise } = cancellablePromise(promise)
    
    await expect(wrappedPromise).rejects.toThrow('original error')
  })

  test('应该在取消后处理原始 Promise 的拒绝', async () => {
    const promise = Promise.reject(new Error('original error'))
    const { promise: wrappedPromise, cancel } = cancellablePromise(promise)
    
    cancel()
    await expect(wrappedPromise).rejects.toMatchObject({ isCanceled: true, error: new Error('original error') })
  })
})

describe('sequencePromises', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  test('应该按顺序执行 Promise', async () => {
    const results: number[] = []
    const promiseFactories = [
      () => new Promise(resolve => {
        setTimeout(() => {
          results.push(1)
          resolve(1)
        }, 100)
      }),
      () => new Promise(resolve => {
        setTimeout(() => {
          results.push(2)
          resolve(2)
        }, 50)
      }),
      () => new Promise(resolve => {
        setTimeout(() => {
          results.push(3)
          resolve(3)
        }, 10)
      })
    ]
    
    const resultPromise = sequencePromises(promiseFactories)
    await vi.runAllTimersAsync()
    await resultPromise
    expect(results).toEqual([1, 2, 3])
  })

  test('应该处理空数组', async () => {
    await expect(sequencePromises([])).resolves.toBeUndefined()
  })

  test('应该处理 Promise 拒绝', async () => {
    const promiseFactories = [
      () => Promise.resolve(1),
      () => Promise.reject(new Error('sequence error')),
      () => Promise.resolve(3)
    ]
    
    await expect(sequencePromises(promiseFactories)).rejects.toThrow('sequence error')
  })
})

describe('retryPromise', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  test('应该在第一次尝试成功时立即返回', async () => {
    const promiseFn = vi.fn().mockResolvedValue('success')
    
    const resultPromise = retryPromise(promiseFn, 3, 1000)
    await vi.runAllTimersAsync()
    
    const result = await resultPromise
    expect(result).toBe('success')
    expect(promiseFn).toHaveBeenCalledTimes(1)
  })

  test('应该在重试后成功', async () => {
    const promiseFn = vi.fn()
      .mockRejectedValueOnce(new Error('first attempt'))
      .mockRejectedValueOnce(new Error('second attempt'))
      .mockResolvedValue('success')
    
    const resultPromise = retryPromise(promiseFn, 3, 1000)
    await vi.runAllTimersAsync()
    
    const result = await resultPromise
    expect(result).toBe('success')
    expect(promiseFn).toHaveBeenCalledTimes(3)
  })

  test('应该在达到最大尝试次数后拒绝', async () => {
    const promiseFn = vi.fn().mockRejectedValue(new Error('always fails'))
    
    const resultPromise = retryPromise(promiseFn, 2, 1000)
    await vi.runAllTimersAsync()
    
    await expect(resultPromise).rejects.toThrow('Max attempts reached')
    expect(promiseFn).toHaveBeenCalledTimes(2)
  })

  test('应该使用正确的重试间隔', async () => {
    const promiseFn = vi.fn().mockRejectedValue(new Error('fails'))
    
    const resultPromise = retryPromise(promiseFn, 2, 500)
    
    // 第一次调用
    expect(promiseFn).toHaveBeenCalledTimes(1)
    
    // 等待重试间隔
    await vi.advanceTimersByTimeAsync(500)
    expect(promiseFn).toHaveBeenCalledTimes(2)
    
    await vi.runAllTimersAsync()
    await expect(resultPromise).rejects.toThrow('Max attempts reached')
  })
})

describe('onceResolvedPromise', () => {
  test('应该只解析一次', async () => {
    let resolveCount = 0
    const promise = onceResolvedPromise((resolve) => {
      resolveCount++
      resolve('first')
      resolve('second')
      resolve('third')
    })
    
    const result = await promise
    expect(result).toBe('first')
    expect(resolveCount).toBe(1)
  })

  test('应该处理拒绝', async () => {
    const promise = onceResolvedPromise((resolve, reject) => {
      reject(new Error('rejected'))
    })
    
    await expect(promise).rejects.toThrow('rejected')
  })

  test('应该处理多次拒绝调用', async () => {
    let rejectCount = 0
    const promise = onceResolvedPromise((resolve, reject) => {
      rejectCount++
      reject(new Error('first reject'))
      reject(new Error('second reject'))
    })
    
    await expect(promise).rejects.toThrow('first reject')
    expect(rejectCount).toBe(1)
  })
})

describe('callbackToPromise', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  test('应该将成功回调转换为 Promise', async () => {
    const callbackFn = (arg1: string, arg2: number, callback: (err: any, result: any) => void) => {
      callback(null, `result: ${arg1}-${arg2}`)
    }
    
    const result = await callbackToPromise(callbackFn, 'test', 42)
    expect(result).toBe('result: test-42')
  })

  test('应该将错误回调转换为 Promise 拒绝', async () => {
    const callbackFn = (callback: (err: any, result: any) => void) => {
      callback(new Error('callback error'), null)
    }
    
    await expect(callbackToPromise(callbackFn)).rejects.toThrow('callback error')
  })

  test('应该处理异步回调', async () => {
    const callbackFn = (callback: (err: any, result: any) => void) => {
      setTimeout(() => callback(null, 'async result'), 100)
    }
    
    const resultPromise = callbackToPromise(callbackFn)
    await vi.runAllTimersAsync()
    const result = await resultPromise
    expect(result).toBe('async result')
  })

  test('应该传递多个参数', async () => {
    const callbackFn = (a: number, b: string, c: boolean, callback: (err: any, result: any) => void) => {
      callback(null, { a, b, c })
    }
    
    const result = await callbackToPromise(callbackFn, 1, 'test', true)
    expect(result).toEqual({ a: 1, b: 'test', c: true })
  })
})

describe('promiseChain', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  test('应该按顺序执行 Promise 链', async () => {
    const results: number[] = []
    const taskFactories = [
      () => new Promise(resolve => {
        setTimeout(() => {
          results.push(1)
          resolve(1)
        }, 100)
      }),
      () => new Promise(resolve => {
        setTimeout(() => {
          results.push(2)
          resolve(2)
        }, 50)
      }),
      () => new Promise(resolve => {
        setTimeout(() => {
          results.push(3)
          resolve(3)
        }, 10)
      })
    ]
    
    const resultPromise = promiseChain(taskFactories)
    await vi.runAllTimersAsync()
    await resultPromise
    expect(results).toEqual([1, 2, 3])
  })

  test('应该处理空数组', async () => {
    await expect(promiseChain([])).resolves.toBeUndefined()
  })

  test('应该处理单个 Promise', async () => {
    const taskFactories = [() => Promise.resolve('single')]
    await expect(promiseChain(taskFactories)).resolves.toBe('single')
  })

  test('应该处理 Promise 拒绝', async () => {
    const taskFactories = [
      () => Promise.resolve(1),
      () => Promise.reject(new Error('chain error')),
      () => Promise.resolve(3)
    ]
    
    await expect(promiseChain(taskFactories)).rejects.toThrow('chain error')
  })
})

describe('acquireLock', () => {
  test('应该按顺序获取锁', async () => {
    const lock1 = acquireLock()
    const lock2 = acquireLock()
    const lock3 = acquireLock()
    
    // 第一个锁应该立即可用
    await expect(lock1).resolves.toBeUndefined()
    
    // 第二个锁应该在第一个锁释放后可用
    await expect(lock2).resolves.toBeUndefined()
    
    // 第三个锁应该在第二个锁释放后可用
    await expect(lock3).resolves.toBeUndefined()
  })

  test('应该处理并发锁请求', async () => {
    const locks = Array.from({ length: 5 }, () => acquireLock())
    
    // 所有锁都应该按顺序解析
    for (const lock of locks) {
      await expect(lock).resolves.toBeUndefined()
    }
  })

  test('应该确保锁的互斥性', async () => {
    let currentLock = 0
    const locks = []
    
    // 创建多个锁
    for (let i = 0; i < 3; i++) {
      const lock = acquireLock()
      locks.push(lock.then(() => {
        currentLock++
        return currentLock
      }))
    }
    
    // 等待所有锁完成
    const results = await Promise.all(locks)
    
    // 验证锁是按顺序获取的
    expect(results).toEqual([1, 2, 3])
  })
})

