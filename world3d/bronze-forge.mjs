import { BoxGeometry, DodecahedronGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { TILE_SIZE } from "../world/grid.mjs";
import { createCampfire } from "./atmosphere.mjs";

const box = new BoxGeometry();
const stone = new DodecahedronGeometry(1);
const clamp = value => Math.min(1, Math.max(0, value));
const smooth = value => value * value * (3 - 2 * value);
export const bronzeReplaySeconds = 7;

export function createBronzeForge(parent, object) {
    const x = object.x / TILE_SIZE;
    const z = object.y / TILE_SIZE;
    const root = new Group();
    root.name = "청동기 대장간";
    root.position.set(x, 0, z);
    parent.add(root);
    const pieces = [];
    const materials = new Map();
    function part(color, position, size, phase, rotation = 0, geometry = box) {
        if (!materials.has(color)) materials.set(color, new MeshStandardMaterial({ color, flatShading: true, roughness: .92 }));
        const mesh = new Mesh(geometry, materials.get(color));
        mesh.position.set(...position);
        mesh.scale.set(...size);
        mesh.rotation.z = rotation;
        root.add(mesh);
        if (phase !== null) pieces.push({ mesh, height: position[1], phase });
        return mesh;
    }
    part(0x9e896f, [0,.08,0], [1.58,.16,1.33], 2.6);
    for (const dx of [-.66,.66]) for (const dz of [-.52,.52]) {
        part(0x62452d, [dx,.68,dz], [.12,1.31,.12], 3.1);
    }
    part(0x735b4a, [-.51,.66,-.36], [.46,1.24,.43], 3.2);
    part(0x584334, [-.51,1.44,-.36], [.31,1.05,.31], 3.5);
    for (const side of [-1,1]) {
        part(0xa9613c, [side*.41,1.44,0], [.95,.13,1.45], 4.0, -side*.39);
    }
    part(0x3d3d3d, [-.31,.30,.27], [.49,.29,.51], 4.35);
    part(0x78553c, [.39,.25,.28], [.24,.29,.23], 4.35);
    part(0x555b5e, [.39,.45,.28], [.49,.15,.24], 4.5);
    const fire = new Group();
    fire.position.set(-.31,.45,.27);
    fire.scale.setScalar(.42);
    root.add(fire);
    const animateFire = createCampfire(fire, { x: 0, y: 0 });
    const dust = Array.from({length: 12}, () => part(0xa18c6e, [0,0,0], [.1,.1,.1], null, 0, stone));
    function update(time, ambient, still) {
        for (const { mesh, height, phase } of pieces) {
            const progress = smooth(clamp((time - phase) / .7));
            mesh.visible = progress > 0;
            mesh.position.y = height - .72 * (1 - progress);
        }
        fire.visible = time >= 5.2;
        animateFire(ambient, still);
        for (const [i, particle] of dust.entries()) {
            const p = clamp((time - .5 - i * .037) / 1.6);
            particle.visible = p > 0 && p < 1;
            const angle = i * 2.4;
            particle.position.set(Math.cos(angle) * p, .12 + Math.sin(p * Math.PI) * (.25 + i % 4 * .1), Math.sin(angle) * p);
            particle.scale.setScalar(.145 * (1 - p));
        }
    }
    update(Infinity, 0, true);
    return { point: [x,.68,z], update };
}
