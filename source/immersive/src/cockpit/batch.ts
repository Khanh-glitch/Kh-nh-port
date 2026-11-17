// @ts-nocheck
import * as THREE from 'three';

// HX-9 fabrication changes visibility/uniforms, not these static transforms.
// Preserve every vertex, UV, normal and triangle. Screens, transparent pieces,
// instancing and special meshes keep their own draw/interaction identity.
export async function batchStaticPart(part, yieldWork, cancelled) {
    part.updateWorldMatrix(true, true);
    const inverse = part.matrixWorld.clone().invert();
    const groups = new Map();
    const center = new THREE.Vector3();
    let before = 0;
    part.traverse(node => {
        if (!node.isMesh) return;
        before++;
        const g = node.geometry, m = node.material;
        if (node.isInstancedMesh || node.isSkinnedMesh || node.children.length ||
            Array.isArray(m) || m.transparent || m.transmission > 0 ||
            node.userData.hx9Screen !== undefined || Object.keys(node.userData).some(k => k !== 'name') ||
            !node.visible || node.matrixWorld.determinant() <= 0 ||
            g.groups.length || Object.keys(g.morphAttributes).length ||
            g.drawRange.start !== 0 || g.drawRange.count !== Infinity ||
            Object.values(g.attributes).some(a => a.isInterleavedBufferAttribute)) return;
        const attributes = Object.keys(g.attributes).sort();
        const signature = attributes.map(k => {
            const a = g.attributes[k];
            return [k,a.itemSize,a.normalized,a.array.constructor.name].join(':');
        }).join('|');
        if (g.boundingSphere) center.copy(g.boundingSphere.center).applyMatrix4(node.matrixWorld);
        else center.setFromMatrixPosition(node.matrixWorld);
        center.applyMatrix4(inverse);
        const key = [m.uuid,Math.floor(center.x),Math.floor(center.y),Math.floor(center.z),
            node.layers.mask,node.renderOrder,node.castShadow,
            node.receiveShadow,node.frustumCulled,signature].join('/');
        let bucket = groups.get(key);
        if (!bucket) groups.set(key, bucket = []);
        bucket.push(node);
    });
    let mergedDraws = 0;
    const discarded = new Set();
    for (const nodes of groups.values()) {
        // Small batches keep culling local and first uploads bounded. Do not
        // collapse the whole ship into one giant, always-visible buffer.
        for (let offset = 0; offset < nodes.length;) {
            if (cancelled()) return;
            const chunk = [], geometries = [];
            let vertices = 0;
            while (offset < nodes.length && chunk.length < 12 && vertices < 24000) {
                const node = nodes[offset++];
                chunk.push(node);
                vertices += node.geometry.attributes.position.count;
            }
            if (chunk.length < 2) continue;
            for (const node of chunk) {
                const local = new THREE.Matrix4().multiplyMatrices(inverse,node.matrixWorld);
                geometries.push(node.geometry.clone().applyMatrix4(local));
                await yieldWork();
                if (cancelled()) { geometries.forEach(g => g.dispose()); return; }
            }
            const geometry = new THREE.BufferGeometry();
            for (const name of Object.keys(geometries[0].attributes)) {
                const source = geometries[0].attributes[name];
                const array = new source.array.constructor(vertices * source.itemSize);
                let cursor = 0;
                for (const g of geometries) {
                    array.set(g.attributes[name].array,cursor);
                    cursor += g.attributes[name].array.length;
                }
                geometry.setAttribute(name,new THREE.BufferAttribute(array,source.itemSize,source.normalized));
            }
            const count = geometries.reduce((n,g) => n + (g.index?.count ?? g.attributes.position.count),0);
            const indices = vertices > 65535 ? new Uint32Array(count) : new Uint16Array(count);
            let cursor = 0, base = 0;
            for (const g of geometries) {
                const n = g.index?.count ?? g.attributes.position.count;
                for (let i=0;i<n;i++) indices[cursor++] = base + (g.index ? g.index.getX(i) : i);
                base += g.attributes.position.count;
            }
            geometry.setIndex(new THREE.BufferAttribute(indices,1));
            geometry.computeBoundingBox();
            geometry.computeBoundingSphere();
            const first = chunk[0], mesh = new THREE.Mesh(geometry,first.material);
            mesh.layers.mask = first.layers.mask;
            mesh.renderOrder = first.renderOrder;
            mesh.castShadow = first.castShadow;
            mesh.receiveShadow = first.receiveShadow;
            mesh.frustumCulled = first.frustumCulled;
            part.add(mesh);
            for (const node of chunk) { discarded.add(node.geometry); node.removeFromParent(); }
            geometries.forEach(g => g.dispose());
            mergedDraws += chunk.length - 1;
            await yieldWork();
        }
    }
    const retained = new Set();
    part.updateWorldMatrix(true,true);
    part.traverse(node => {
        if (node.geometry) retained.add(node.geometry);
        node.matrixAutoUpdate = false;
        node.matrixWorldAutoUpdate = false;
    });
    for (const geometry of discarded) if (!retained.has(geometry)) geometry.dispose();
    return {before,after:before-mergedDraws};
}

