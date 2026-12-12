import * as T from 'three';
const lowIndices=new WeakMap<T.BufferGeometry,T.BufferAttribute>();
/** Extract index-only variants before ordinary kit ownership/bounds processing. */
export function extractStaticLODs(root:T.Object3D):void {
 const groups:T.Object3D[]=[];root.traverse(o=>{if(o.userData.perf13LOD==='low')groups.push(o);});
 for(const group of groups){const full=root.getObjectByName(group.userData.perf13SourceNode);if(!full)continue;const high:T.Mesh[]=[],low:T.Mesh[]=[];full.traverse(o=>{if(o instanceof T.Mesh)high.push(o);});group.traverse(o=>{if(o instanceof T.Mesh)low.push(o);});if(high.length===low.length)for(let i=0;i<high.length;i++){const index=low[i].geometry.index;if(index&&high[i].geometry.attributes.position.count===low[i].geometry.attributes.position.count)lowIndices.set(high[i].geometry,index);}group.removeFromParent();}
}

type BakedIndices = { high?: Uint32Array; low?: Uint32Array };
const sourceIndices = new WeakMap<T.BufferGeometry, BakedIndices>();
const bakedIndices = new WeakMap<T.BufferGeometry, BakedIndices>();

/** Kit construction expands triangles for per-face edits. Remember the first
 * expanded corner of each source vertex, shared across placements. No welding
 * by position: UV, normal and paint seams retain their original vertex IDs. */
export function tagStaticLOD(source: T.BufferGeometry, baked: T.BufferGeometry): void {
  let indices = sourceIndices.get(source);
  if (!indices) {
    const index = source.index, low = lowIndices.get(source);
    if (!index && !low) return;
    const count = index?.count ?? source.attributes.position.count;
    const first = new Int32Array(source.attributes.position.count).fill(-1);
    const high = new Uint32Array(count);
    let shared = false;
    for (let i = 0; i < count; i++) {
      const vertex = index ? index.getX(i) : i;
      if (first[vertex] < 0) first[vertex] = i;
      else shared = true;
      high[i] = first[vertex];
    }
    indices = { high: shared ? high : undefined };
    if (low) {
      const mapped = new Uint32Array(low.count);
      let valid = true;
      for (let i = 0; i < low.count; i++) {
        const target = first[low.getX(i)];
        if (!(target >= 0)) { valid = false; break; }
        mapped[i] = target;
      }
      if (valid) indices.low = mapped;
    }
    sourceIndices.set(source, indices);
  }
  if (indices.high || indices.low) bakedIndices.set(baked, indices);
}

/** Keep all authored triangles in submission order. Only kits with alternate
 * topology need a second index buffer. Low detail otherwise uses drawRange. */
export function mergeStaticLOD(parts: readonly T.BufferGeometry[], lowVertices: number) {
  if (!parts.some(part => bakedIndices.has(part))) return;
  const count = parts.reduce((n, part) => n + part.attributes.position.count, 0);
  const Index = count < 65535 ? Uint16Array : Uint32Array;
  const high = new Index(count);
  const low = parts.some(part => bakedIndices.get(part)?.low) ? [] as number[] : undefined;
  let offset = 0;
  for (const part of parts) {
    const size = part.attributes.position.count, indices = bakedIndices.get(part);
    const color = part.attributes.color;
    for (let i = 0; i < size; i++) {
      const first = indices?.high?.[i] ?? i;
      // Plinth alpha is the only per-triangle edit after tagging. The two
      // sides of a cutaway can share a source index but must stay distinct.
      const split = first !== i && color.getW(first) !== color.getW(i);
      high[offset + i] = offset + (split ? i : first);
    }
    if (low && offset < lowVertices) {
      if (indices?.low) {
        for (const i of indices.low) low.push(offset + i);
      } else {
        for (let i = 0; i < Math.min(size, lowVertices - offset); i++) low.push(high[offset + i]);
      }
    }
    offset += size;
  }
  return {
    highIndex: new T.BufferAttribute(high, 1),
    lowIndex: low && new T.BufferAttribute(new Index(low), 1),
  };
}
