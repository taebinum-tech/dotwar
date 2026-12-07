import {
    BoxGeometry, BufferGeometry, ConeGeometry, DodecahedronGeometry, DoubleSide, Float32BufferAttribute,
    Group, Mesh, MeshStandardMaterial
} from "three";
import { CHUNK_SIZE, tileKey, variation } from "../world/grid.mjs";
import { createCampfire, createGroundMist } from "./atmosphere.mjs";
import { batch } from "./scene.mjs";

export const scoutFieldKey = tileKey(0, 1);
export const scoutLocations = {
    "안개 숲 입구": { target: [8.1, 1.22, 18.8], offset: [.8, 1.55, -6.8] },
    "숲 앞 큰 바위": { target: [11.15, 1.22, 25.7], offset: [-4.1, 1.85, -5.5] }
};

export function scoutPose(label, aspect, { close = false, high = false } = {}) {
    const site = scoutLocations[label];
    if (!site) return null;
    const scale = Math.min(2.02, Math.max(1, .91 / aspect)) * (close && !high ? .77 : 1);
    const offset = high ? [-4, 8.4, -4.5] : site.offset;
    return { target: site.target, position: site.target.map((value, i) => value + offset[i] * scale) };
}

const trail = [[8, 16, 1], [8.05, 18, 1.05], [8, 19.5, .84], [8.6, 22, .9],
    [10.1, 24, 1.5], [10.8, 25.6, 2.6], [11.6, 27.3, 1.75], [10.9, 29, .64], [10.6, 30.9, .13]];
const wood = 0x5b4436;
const grey = 0x656e72;

function drawTrail(group) {
    const points = [];
    const colors = [];
    for (let i = 0; i < trail.length; i++) {
        const [x, z, radius] = trail[i];
        for (const [side, brightness] of [[-1, .84], [0, 1], [1, .9]]) {
            const dirt = brightness * (.91 + (variation(i, i + 2) % 7) / 80);
            points.push(x + side * radius, .014 + (side ? 0 : .016), z);
            colors.push(.49 * dirt, .35 * dirt, .23 * dirt);
        }
    }
    const indexes = [];
    for (let row = 0; row < trail.length - 1; row++) {
        for (let column = 0; column < 2; column++) {
            const start = row * 3 + column;
            indexes.push(start, start + 3, start + 1, start + 1, start + 3, start + 4);
        }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    geometry.setIndex(indexes);
    geometry.computeVertexNormals();
    group.add(new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 1, side: DoubleSide })));
}

function trailClearance(x, z) {
    let i = 1;
    while (i < trail.length - 1 && z > trail[i][1]) i++;
    const [ax, az, aw] = trail[i - 1];
    const [bx, bz, bw] = trail[i];
    const t = Math.min(1, Math.max(0, (z - az) / (bz - az)));
    return Math.abs(x - (ax + (bx - ax) * t)) - (aw + (bw - aw) * t);
}

export function createScoutField(scene) {
    const group = new Group();
    group.name = "안개 숲 정찰지";
    scene.add(group);

    const box = new BoxGeometry();
    const stone = new DodecahedronGeometry(1);
    const shrubs = new ConeGeometry(1, 1, 5);
    const material = new MeshStandardMaterial({ roughness: 1, flatShading: true });
    const floor = [];
    const trunks = [];
    const crowns = [];
    const rocks = [];
    const plants = [];
    for (let z = CHUNK_SIZE; z < 2 * CHUNK_SIZE; z++) {
        for (let x = 0; x < CHUNK_SIZE; x++) {
            const seed = variation(x, z);
            floor.push({ x: x + .5, z: z + .5, y: -.09, sy: .18,
                color: [0x789166, 0x7e986c, 0x82956d, 0x70876c][seed % 4] });
            const px = x + .23 + ((seed >>> 7) % 67) / 100;
            const pz = z + .18 + ((seed >>> 14) % 65) / 100;
            const clearance = trailClearance(px, pz);
            const nearRock = Math.hypot(px - 11.15, pz - 25.7);
            if ((x + z) % 2 === 0 && clearance > 1.65 && nearRock > 3.1 && seed % 5 !== 0) {
                const height = 2.1 + (seed % 17) * .08;
                trunks.push({ x: px, y: height * .28, z: pz, sx: .16, sy: height * .57, sz: .16, color: wood });
                for (let i = 0; i < 3; i++) {
                    const width = height * (.32 - i * .063);
                    crowns.push({ x: px, y: height * (.47 + i * .21), z: pz, sx: width, sy: height * .57,
                        sz: width, angle: seed % 9, color: [0x315749, 0x456d54, 0x597e60][(seed + i) % 3] });
                }
            }
            if (clearance > -.06 && clearance < 2.5 && seed % 3 !== 0) {
                const height = .1 + (seed % 9) * .039;
                plants.push({ x: px, y: height / 2, z: pz, sx: height * .41, sy: height, sz: height * .45,
                    angle: seed % 11, color: [0x49693e, 0x728b48, 0xa6a15d][seed % 3] });
            }
            if (clearance > -.35 && seed % 8 === 0) {
                const radius = .06 + (seed % 7) * .027;
                rocks.push({ x: px, y: radius * .32, z: pz, sx: radius, sy: radius * .72, sz: radius,
                    angle: seed % 12, color: 0x83857a });
            }
        }
    }
    floor.push({ x: 8, y: -.40, z: 24, sx: 16, sy: .46, sz: 16, color: 0x6a6d53 });
    batch(group, box, floor, material);
    drawTrail(group);

    const markers = [];
    for (const [x, rotate] of [[6.62, .12], [9.44, -.10]]) {
        markers.push(
            { x, y: .93, z: 18.28, sx: .22, sy: 1.86, sz: .24, angle: rotate, color: wood },
            { x, y: 1.48, z: 18.28, sx: .25, sy: .12, sz: .27, angle: rotate, color: 0x978772 },
            { x, y: .18, z: 18.28, sx: .52, sy: .34, sz: .52, angle: rotate, color: grey }
        );
    }
    markers.push(
        { x: 8.03, y: 1.95, z: 18.28, sx: 3.06, sy: .19, sz: .23, angle: .025, color: wood },
        { x: 8.92, y: 1.66, z: 18.15, sx: .32, sy: .48, sz: .04, color: 0xb77349 },
        { x: 8.92, y: 1.55, z: 18.122, sx: .32, sy: .037, sz: .012, color: 0xe2ac70 },
        { x: 6.1, y: .87, z: 17.09, sx: .11, sy: 1.65, sz: .11, color: 0x584638 },
        { x: 6.1, y: 1.51, z: 17.03, sx: .50, sy: .22, sz: .10, angle: -.28, color: 0xaf774f },
        { x: 9.8, y: .87, z: 17.13, sx: .11, sy: 1.65, sz: .11, color: 0x584638 },
        { x: 9.8, y: 1.51, z: 17.07, sx: .50, sy: .22, sz: .10, angle: .28, color: 0xaf774f }
    );
    batch(group, box, markers, material);

    rocks.push(
        { x: 11.45, y: 1.05, z: 25.74, sx: 1.96, sy: 1.65, sz: 1.38, angle: .38, color: 0x5d6669 },
        { x: 10.22, y: .63, z: 25.85, sx: 1.04, sy: .94, sz: 1.06, angle: 1.18, color: 0x7d8178 },
        { x: 12.63, y: .46, z: 25.66, sx: .91, sy: .58, sz: .8, angle: 2.2, color: 0x727b75 },
        { x: 11.22, y: 2.22, z: 25.55, sx: .82, sy: .18, sz: .58, angle: .63, color: 0x718256 },
        { x: 11.91, y: 2.14, z: 25.97, sx: .42, sy: .13, sz: .37, angle: .8, color: 0x6b805e },
        { x: 10.73, y: 2.22, z: 25.2, sx: .36, sy: .09, sz: .23, angle: 1.4, color: 0x889573 },
        { x: 10.28, y: 1.39, z: 25.74, sx: .51, sy: .12, sz: .45, angle: .9, color: 0x839276 },
        { x: 11.58, y: .21, z: 24.2, sx: .52, sy: .24, sz: .42, angle: 1.5, color: grey },
        { x: 9.28, y: .15, z: 26.56, sx: .39, sy: .19, sz: .34, angle: .35, color: grey },
        { x: 9.49, y: .14, z: 24.73, sx: .35, sy: .19, sz: .30, angle: .85, color: 0x7e867a },
        { x: 9.51, y: .40, z: 24.73, sx: .25, sy: .15, sz: .23, angle: 1.2, color: 0x9ba097 },
        { x: 9.47, y: .61, z: 24.73, sx: .16, sy: .12, sz: .14, angle: .35, color: 0xa2a496 }
    );
    batch(group, stone, rocks, material);
    batch(group, box, trunks, material);
    batch(group, shrubs, crowns, material);
    batch(group, shrubs, plants, material);

    const fires = [6.1, 9.8].map((x, index) => {
        const fixture = new Group();
        fixture.position.set(x, 1.59, index ? 17.07 : 17.03);
        fixture.scale.setScalar(.43);
        group.add(fixture);
        return createCampfire(fixture, { x: 0, y: 0 });
    });
    const mist = createGroundMist(group, [
        [7.7, .19, 19.7, 13, 7],
        [11.1, .31, 26.3, 13, 8],
        [7.6, .67, 29.3, 12, 5]
    ]);
    return (seconds, still) => {
        for (const fire of fires) fire(seconds, still);
        mist(still ? 0 : seconds);
    };
}
