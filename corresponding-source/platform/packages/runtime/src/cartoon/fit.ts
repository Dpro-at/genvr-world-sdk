import {Box3, Vector3, type BufferGeometry} from 'three/webgpu';

// Keep all levels in the same footprint and preserve the root pivot.
export function fitLevels(levels: {geometry:BufferGeometry}[][], height:number, water=false) {
  let target: Box3 | undefined
  for (const meshes of levels) {
    const b = new Box3()
    for(const {geometry:g} of meshes){g.computeBoundingBox(); b.union(g.boundingBox!)}
    target ??= b.clone()
    const base=water ? Math.min(.008, height*.04) : 0
    const sy=(height-base)/Math.max(.00001,b.max.y-b.min.y)
    const n=new Vector3()
    for(const {geometry:g} of meshes){
      const p=g.getAttribute('position'), normals=g.getAttribute('normal')
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i)
        const sx=x<0?target.min.x/b.min.x:x>0?target.max.x/b.max.x:1
        const sz=z<0?target.min.z/b.min.z:z>0?target.max.z/b.max.z:1
        p.setXYZ(i,x*sx,base+(p.getY(i)-b.min.y)*sy,z*sz)
        n.set(normals.getX(i)/sx,normals.getY(i)/sy,normals.getZ(i)/sz).normalize()
        normals.setXYZ(i,n.x,n.y,n.z)
      }
      g.computeBoundingBox()
    }
  }
}
