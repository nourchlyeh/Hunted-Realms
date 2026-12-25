/** Binary min-heap priority queue used by Dijkstra and A*. */
export class MinHeap<T> {
  private items: { value: T; priority: number }[] = [];

  get size(): number {
    return this.items.length;
  }

  isEmpty(): boolean {
    return this.items.length === 0;
  }

  push(value: T, priority: number): void {
    this.items.push({ value, priority });
    this.bubbleUp(this.items.length - 1);
  }

  pop(): { value: T; priority: number } | undefined {
    const length = this.items.length;
    if (length === 0) return undefined;
    const top = this.items[0];
    const last = this.items.pop()!;
    if (length > 1) {
      this.items[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  private bubbleUp(index: number): void {
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.items[index].priority >= this.items[parent].priority) break;
      const tmp = this.items[index];
      this.items[index] = this.items[parent];
      this.items[parent] = tmp;
      index = parent;
    }
  }

  private sinkDown(index: number): void {
    const length = this.items.length;
    while (true) {
      const left = (index << 1) + 1;
      const right = left + 1;
      let smallest = index;

      if (left < length && this.items[left].priority < this.items[smallest].priority) {
        smallest = left;
      }
      if (right < length && this.items[right].priority < this.items[smallest].priority) {
        smallest = right;
      }
      if (smallest === index) break;

      const tmp = this.items[index];
      this.items[index] = this.items[smallest];
      this.items[smallest] = tmp;
      index = smallest;
    }
  }
}

/** O(1) amortized FIFO queue used by BFS. */
export class FifoQueue<T> {
  private storage: T[] = [];
  private head = 0;

  get size(): number {
    return this.storage.length - this.head;
  }

  isEmpty(): boolean {
    return this.head >= this.storage.length;
  }

  enqueue(value: T): void {
    this.storage.push(value);
  }

  dequeue(): T | undefined {
    if (this.head >= this.storage.length) return undefined;
    const value = this.storage[this.head++];
    if (this.head > 64 && this.head * 2 >= this.storage.length) {
      this.storage = this.storage.slice(this.head);
      this.head = 0;
    }
    return value;
  }
}
