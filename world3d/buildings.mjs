import { BoxGeometry, ConeGeometry, CylinderGeometry, MeshStandardMaterial } from "three";
import { TILE_SIZE } from "../world/grid.mjs";
import { batch } from "./scene.mjs";

const box = new BoxGeometry();
const cone = new ConeGeometry(1, 1, 6);
const gable = new CylinderGeometry(1, 1, 1, 3);
gable.rotateZ(Math.PI / 2);
gable.rotateX(-Math.PI / 2);
const cylinder = new CylinderGeometry(.44, .5, 1, 8);
const matt = new MeshStandardMaterial({ roughness: 1, flatShading: true });

const styles = {
    primitive: { wall: 0x977251, roof: 0xbf8b42, trim: 0x69482b, shape: "hut", height: .54 },
    bronze: { wall: 0xd2a67b, roof: 0xb47752, trim: 0x794832, shape: "gable", height: .71 },
    iron: { wall: 0xa8a89a, roof: 0x697777, trim: 0x514b39, shape: "gable", height: .92 },
    medieval: { wall: 0xc5b4a2, roof: 0x903d39, trim: 0x645444, shape: "keep", height: 1.15 },
    industrial: { wall: 0xa95f4e, roof: 0x606c73, trim: 0x70433a, shape: "factory", height: 1.24 },
    modern: { wall: 0xb1c2bc, roof: 0x587877, trim: 0x4b7177, shape: "tower", height: 1.43 }
};

const scales = { BD01: .82, BD02: 1.1, BD03: 1.38, BD04: .97, BD05: 1.18 };

export function drawVillage(chunk, group, era) {
    const style = styles[era] ?? styles.primitive;
    const pieces = new Map([[box, []], [cone, []], [gable, []], [cylinder, []]]);
    for (const object of chunk.objects) {
        const x = object.x / TILE_SIZE;
        const z = object.y / TILE_SIZE;
        const size = scales[object.id] ?? 1;
        function part(geometry, dx, y, dz, sx, sy, sz, color, angle = 0) {
            pieces.get(geometry).push({
                x: x + dx * size, y: y * size, z: z + dz * size,
                sx: sx * size, sy: sy * size, sz: sz * size, color, angle
            });
        }
        if (scales[object.id]) {
            const { wall, roof, trim, shape, height: h } = style;
            part(box, 0, .045, 0, 1.09, .09, .97, 0xa9906e);
            part(shape === "hut" ? cylinder : box, 0, h / 2 + .05, 0, .94, h, .81, wall);
            part(box, 0, .23, .415, .25, .37, .045, trim);
            if (shape === "hut") {
                part(cone, 0, h + .31, 0, .65, .65, .62, roof, Math.PI / 6);
                part(cylinder, 0, h + .057, 0, 1.21, .13, 1.07, 0xa77b43);
            } else if (shape === "gable" || shape === "keep") {
                part(gable, 0, h + .17, 0, .64, .43, .99, roof);
                for (const side of [-1, 1]) {
                    part(box, side * .31, .48, .41, .15, .20, .034, trim);
                    if (shape === "keep") part(cone, side * .45, h + .45, -.19, .24, .54, .24, roof);
                }
            } else {
                part(box, 0, h + .11, 0, 1.01, .14, .88, roof);
                const floors = shape === "tower" ? 4 : 2;
                for (let floor = 1; floor <= floors; floor++) {
                    part(box, 0, .38 + floor * .19, .414, .77, .083, .026, 0x537e86);
                }
                if (shape === "factory") part(cylinder, -.29, h + .35, -.12, .21, .65, .21, trim);
                else part(box, 0, h + .23, -.09, .59, .19, .48, trim);
            }
        } else if (object.id === "E06") {
            part(cylinder, 0, .065, 0, .69, .13, .69, 0x75685b);
            if (chunk.cx === 0 && chunk.cy === 0) {
                part(box, 0, .135, 0, .47, .07, .10, 0x69472c, .58);
                part(box, 0, .142, 0, .47, .07, .10, 0x69472c, -.65);
            } else {
                part(cone, 0, .28, 0, .23, .44, .22, 0xe96b36);
                part(cone, .025, .23, .045, .13, .36, .15, 0xffc457);
            }
        } else if (object.id === "E07") {
            part(box, -.30, .21, 0, .09, .42, .1, style.trim);
            part(box, .30, .21, 0, .09, .42, .1, style.trim);
            for (const y of [.17, .32]) part(box, 0, y, 0, .69, .055, .07, 0xac8054);
        } else if (object.id === "E08") {
            for (const [dx, y] of [[-.14, .09], [.10, .09], [-.02, .23]]) {
                part(box, dx, y, 0, .19, .14, .5, 0x805933);
                part(box, dx, y, .255, .15, .105, .02, 0xcb9962);
            }
        }
    }
    for (const [shape, items] of pieces) batch(group, shape, items, matt);
}
