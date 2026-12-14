export type SpatialItem = { readonly id: string; x: number; y: number };

type Entry<T> = {
  item: T;
  cellKey: number;
  x: number;
  y: number;
  order: number;
};

// Keep nearby cells in the small-integer range. The 16-bit stride still
// separates rows, without boxing every lookup around the world origin.
const cellNum=(cx:number,cy:number)=>cx*65536+cy;
const MUTATED_ID_ERROR =
  'SpatialHash invariant violation: an indexed item id was mutated';

export class SpatialHash<T extends SpatialItem> {
  readonly #cellSize: number;
  readonly #entries = new Map<string, Entry<T>>();
  readonly #cells = new Map<number, Entry<T>[]>();
  #identityIds = new WeakMap<T, string>();
  #nextOrder = 0;

  constructor(cellSize = 128) {
    if (!Number.isFinite(cellSize) || cellSize <= 0) {
      throw new RangeError('cellSize must be a positive finite number');
    }
    this.#cellSize = cellSize;
  }

  get size(): number {
    return this.#entries.size;
  }

  /** Coordinate mutations are not indexed until this method or update() is called. */
  insert(item: T): void {
    this.#assertValidItem(item);
    const stableId = this.#identityIds.get(item);
    if (stableId !== undefined && stableId !== item.id) {
      throw new Error(MUTATED_ID_ERROR);
    }

    const existing = this.#entries.get(item.id);
    const cellKey = this.#cellKey(item.x, item.y);
    if (existing) {
      if (existing.item !== item) {
        this.#identityIds.delete(existing.item);
        existing.item = item;
        this.#identityIds.set(item, item.id);
      }
      if (existing.cellKey !== cellKey) {
        this.#removeFromCell(existing);
        existing.cellKey = cellKey;
        this.#addToCell(existing);
      }
      existing.x = item.x;
      existing.y = item.y;
      return;
    }

    const entry = {
      item,
      cellKey,
      x: item.x,
      y: item.y,
      order: this.#nextOrder++,
    };
    this.#entries.set(item.id, entry);
    this.#identityIds.set(item, item.id);
    this.#addToCell(entry);
  }

  /** Re-indexes the item's current finite coordinates. */
  update(item: T): void {
    this.insert(item);
  }

  remove(idOrItem: string | T): void {
    const id =
      typeof idOrItem === 'string'
        ? idOrItem
        : (this.#identityIds.get(idOrItem) ?? idOrItem.id);
    const entry = this.#entries.get(id);
    if (!entry) return;

    this.#removeFromCell(entry);
    this.#entries.delete(id);
    this.#identityIds.delete(entry.item);
  }

  queryRadius(x: number, y: number, radius: number): T[] {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(radius) ||
      radius < 0
    ) {
      return [];
    }

    const minCellX = Math.floor((x - radius) / this.#cellSize);
    const maxCellX = Math.floor((x + radius) / this.#cellSize);
    const minCellY = Math.floor((y - radius) / this.#cellSize);
    const maxCellY = Math.floor((y + radius) / this.#cellSize);
    const cellCount = (maxCellX - minCellX + 1) * (maxCellY - minCellY + 1);
    // Each entry occupies exactly one cell. Preserve the public query's
    // insertion ordering even when a replacement reuses the same id.
    const candidates: Entry<T>[] = [];

    if (!Number.isSafeInteger(cellCount) || cellCount > this.#cells.size * 4 + 16) {
      for (const entry of this.#entries.values()) candidates.push(entry);
    } else {
      for (let cellX = minCellX; cellX <= maxCellX; cellX += 1) {
        for (let cellY = minCellY; cellY <= maxCellY; cellY += 1) {
          const cell = this.#cells.get(cellNum(cellX,cellY));
          if (!cell) continue;
          for (const entry of cell) candidates.push(entry);
        }
      }
    }

    return candidates
      .filter(entry => Math.hypot(entry.x - x, entry.y - y) <= radius)
      .sort((left, right) => left.order - right.order)
      .map(({ item }) => item);
  }

  /** Reusable local query in deterministic cell/insertion order, without sorting. */
  queryRadiusInto(x:number,y:number,radius:number,out:T[]):T[] {
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(radius)||radius<0){out.length=0;return out;}
    let count=0;
    const rr=radius*radius;
    const minX=Math.floor((x-radius)/this.#cellSize),maxX=Math.floor((x+radius)/this.#cellSize);
    const minY=Math.floor((y-radius)/this.#cellSize),maxY=Math.floor((y+radius)/this.#cellSize);
    const cells=(maxX-minX+1)*(maxY-minY+1);
    if(!Number.isSafeInteger(cells)||cells>this.#cells.size*4+16){
      for(const entry of this.#entries.values())if((entry.x-x)**2+(entry.y-y)**2<=rr)out[count++]=entry.item;
      out.length=count;
      return out;
    }
    for(let cx=minX;cx<=maxX;cx++){
      for(let cy=minY;cy<=maxY;cy++){
        const cell=this.#cells.get(cellNum(cx,cy));if(!cell)continue;
        for(let i=0;i<cell.length;i++){
          const entry=cell[i];
          if((entry.x-x)**2+(entry.y-y)**2<=rr)out[count++]=entry.item;
        }
      }
    }
    out.length=count;
    return out;
  }

  clear(): void {
    this.#entries.clear();
    this.#cells.clear();
    this.#identityIds = new WeakMap<T, string>();
    this.#nextOrder = 0;
  }

  #assertValidItem(item: T): void {
    if (typeof item.id !== 'string' || item.id.trim().length === 0) {
      throw new RangeError('SpatialHash item id must be a nonempty, non-whitespace string');
    }
    if (!Number.isFinite(item.x) || !Number.isFinite(item.y)) {
      throw new RangeError('SpatialHash item coordinates must be finite numbers');
    }
  }

  #cellKey(x: number, y: number): number {
    return cellNum(Math.floor(x / this.#cellSize),Math.floor(y / this.#cellSize));
  }

  #addToCell(entry: Entry<T>): void {
    const cellKey = entry.cellKey;
    let cell = this.#cells.get(cellKey);
    if (!cell) {
      cell = [];
      this.#cells.set(cellKey, cell);
    }
    cell.push(entry);
  }

  #removeFromCell(entry: Entry<T>): void {
    const cellKey = entry.cellKey;
    const cell = this.#cells.get(cellKey);
    if (!cell) return;
    // Swapping the tail into this slot would change the order of contacts.
    const index = cell.indexOf(entry);
    if (index >= 0) cell.splice(index, 1);
    if (cell.length === 0) this.#cells.delete(cellKey);
  }
}
