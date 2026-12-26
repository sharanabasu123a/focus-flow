export class AccountSessionGuard {
  constructor() {
    this.generation = 0;
    this.userId = null;
    this.controllers = new Set();
  }

  transition(userId) {
    this.generation += 1;
    for (const controller of this.controllers) controller.abort();
    this.controllers.clear();
    this.userId = userId;
    return this.generation;
  }

  invalidate() {
    return this.transition(null);
  }

  capture(userId = this.userId) {
    if (!userId || userId !== this.userId) return null;
    const controller = new AbortController();
    this.controllers.add(controller);
    return { generation: this.generation, userId, controller, signal: controller.signal };
  }

  isCurrent(token) {
    return Boolean(
      token
      && token.generation === this.generation
      && token.userId === this.userId
      && !token.signal.aborted,
    );
  }

  cancel(token) {
    if (!token) return;
    token.controller.abort();
    this.controllers.delete(token.controller);
  }

  async execute(token, operation) {
    if (!this.isCurrent(token)) return { current: false, value: undefined };
    try {
      const value = await operation(token.signal);
      if (!this.isCurrent(token)) return { current: false, value: undefined };
      return { current: true, value };
    } catch (error) {
      if (!this.isCurrent(token)) return { current: false, value: undefined };
      throw error;
    }
  }

  async run(token, operation, commit = () => {}) {
    const result = await this.execute(token, operation);
    if (!result.current || !this.isCurrent(token)) return false;
    commit(result.value);
    return true;
  }
}

export function enqueueAccountSnapshot(queue, guard, token, snapshot, write, validate = () => true) {
  const previous = queue.get(token.userId) || Promise.resolve(false);
  const pendingWrite = previous.catch(() => false).then(() => {
    if (!guard.isCurrent(token) || !validate()) return false;
    return write(snapshot, token.signal);
  });
  queue.set(token.userId, pendingWrite);
  return pendingWrite.finally(() => {
    if (queue.get(token.userId) === pendingWrite) queue.delete(token.userId);
  });
}
