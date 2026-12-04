import * as THREE from "three";
import { CHUNK_SIZE, TILE_SIZE, tileKey, variation } from "../world/grid.mjs";

const grass = [0x8caf63, 0x95b66a, 0x86aa61];
const path = [0xd1ac76, 0xd6b881, 0xcba473];
const dummy = new THREE.Object3D();
const tint = new THREE.Color();

export function batch(group, geometry, items, material = new THREE.MeshStandardMaterial({ roughness: 1 })) {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach(({ x, y, z, sx = 1, sy = 1, sz = 1, angle = 0, color }, index) => {
        dummy.position.set(x, y, z);
        dummy.scale.set(sx, sy, sz);
        dummy.rotation.set(0, angle, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
        mesh.setColorAt(index, tint.set(color));
    });
    group.add(mesh);
}

const tileGeometry = new THREE.BoxGeometry(1, 1, 1);
const foliageGeometry = new THREE.ConeGeometry(1, 1, 6);
const stoneGeometry = new THREE.DodecahedronGeometry(1, 0);
const groundMaterial = new THREE.MeshStandardMaterial({ roughness: 1 });
const natureMaterial = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });

export function drawTerrain(chunk, group) {
    const ground = [];
    const trunks = [];
    const crowns = [];
    const stones = [];
    const startX = chunk.cx * CHUNK_SIZE;
    const startZ = chunk.cy * CHUNK_SIZE;
    for (let z = startZ; z < startZ + CHUNK_SIZE; z++) {
        for (let x = startX; x < startX + CHUNK_SIZE; x++) {
            const palette = chunk.roads.has(tileKey(x, z)) ? path : grass;
            const color = palette[variation(x, z) % palette.length];
            ground.push({ x: x + .5, y: -.07, z: z + .5, sy: .14, color });
        }
    }
    ground.push(
        { x: startX + 8, y: -.36, z: startZ + 8, sx: 16, sy: .44, sz: 16, color: 0x987957 },
        { x: startX + 8, y: -.74, z: startZ + 8, sx: 15.8, sy: .32, sz: 15.8, color: 0x705b48 }
    );
    for (const object of chunk.objects) {
        const x = object.x / TILE_SIZE;
        const z = object.y / TILE_SIZE;
        const roll = variation(Math.floor(x), Math.floor(z));
        if (object.id === "E01" || object.id === "E02" || object.id === "E03") {
            const height = (object.id === "E03" ? .85 : 1.45) + (roll % 11) / 22;
            trunks.push({ x, z, y: height * .28, sx: .14, sy: height * .56, sz: .14, color: 0x725439 });
            for (let layer = 0; layer < 2; layer++) {
                const radius = height * (.40 - layer * .12);
                crowns.push({
                    x, z, y: height * (.62 + layer * .26), sx: radius, sy: height * .67, sz: radius,
                    angle: roll % 6, color: [0x3c7954, 0x517f47, 0x638e4e][(roll + layer) % 3]
                });
            }
        } else if (object.id === "E04" || object.id === "E05") {
            stones.push({ x, z, y: .13, sx: .22, sy: .19, sz: .24, angle: roll % 7, color: 0x92968a });
        }
    }
    batch(group, tileGeometry, ground, groundMaterial);
    batch(group, tileGeometry, trunks, natureMaterial);
    batch(group, foliageGeometry, crowns, natureMaterial);
    batch(group, stoneGeometry, stones, natureMaterial);
}

export function createScene(stage) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.setAttribute("aria-label", "드래그로 회전하고 휠이나 핀치로 확대하는 3D 월드");
    stage.append(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd7e9e2);
    scene.fog = new THREE.FogExp2(0xd7e9e2, .0075);
    scene.add(new THREE.HemisphereLight(0xfff3da, 0x749a91, 1.95));
    const sun = new THREE.DirectionalLight(0xffe5c1, 2.2);
    sun.position.set(-7, 15, 11);
    scene.add(sun);

    const sea = new THREE.Mesh(
        new THREE.PlaneGeometry(3000, 3000),
        new THREE.MeshStandardMaterial({ color: 0x9dcac0, roughness: .82 })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -.91;
    scene.add(sea);
    const camera = new THREE.PerspectiveCamera(36, 1, .07, 150);
    return { renderer, scene, camera };
}

export function createConstruction(zone) {
    const root = new THREE.Group();
    root.position.set(zone.x + 1.18, 0, zone.y + .5);
    batch(root, tileGeometry, [
        { x: 0, y: .04, z: 0, sx: .96, sy: .08, sz: .82, color: 0x9a7957 }
    ], groundMaterial);
    const walls = new THREE.Group();
    batch(walls, tileGeometry, [
        { x: -.43, y: .32, z: 0, sx: .09, sy: .64, sz: .76, color: 0xa57648 },
        { x: .43, y: .32, z: 0, sx: .09, sy: .64, sz: .76, color: 0xa57648 },
        { x: 0, y: .32, z: -.34, sx: .82, sy: .64, sz: .09, color: 0x9a6740 }
    ], groundMaterial);
    const roof = new THREE.Group();
    batch(roof, foliageGeometry, [
        { x: 0, y: .74, z: 0, sx: .68, sy: .34, sz: .59, angle: Math.PI / 6, color: 0xbf9751 }
    ], natureMaterial);
    root.add(walls, roof);
    return { root, walls, roof };
}
