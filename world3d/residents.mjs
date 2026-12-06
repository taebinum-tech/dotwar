import { BoxGeometry, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Mesh, MeshStandardMaterial } from "three";
import { soldierToCharacter } from "../engine/character-generator.js";
import { TILE_SIZE } from "../world/grid.mjs";

const box = new BoxGeometry(1, 1, 1);
const round = new CylinderGeometry(.5, .5, 1, 8);
const colors = new Map();
const tops = { T01: 0xc76840, T02: 0x416c8d, T03: 0xc39643, T04: 0x607a55, T05: 0x865578 };
const bottoms = { P01: 0x644637, P02: 0x3b534c, P03: 0x655540, P04: 0x425560, P05: 0x604958 };
const hairstyles = { H01: 0x50362b, H02: 0x805338, H04: 0x323031 };
const skin = 0xd99e70;
const dark = 0x332d2a;

function part(root, geometry, color, x, y, z, sx, sy, sz) {
    if (!colors.has(color)) colors.set(color, new MeshStandardMaterial({ color, roughness: .95 }));
    const mesh = new Mesh(geometry, colors.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    root.add(mesh);
    return mesh;
}

export function createResident(actor) {
    const character = soldierToCharacter(actor.soldier);
    const root = new Group();
    root.name = actor.id;
    const top = tops[character.top];
    const bottom = bottoms[character.bottom];
    const hair = hairstyles[character.hair];
    const arms = [];
    const feet = [];
    part(root, round, top, 0, .39, 0, .34, .32, .24);
    part(root, box, dark, 0, .29, .007, .32, .045, .245);
    part(root, round, skin, 0, .73, .015, .42, .38, .34);
    part(root, round, hair, 0, .905, -.019, .445, .13, .36);
    for (const side of [-1, 1]) {
        part(root, box, dark, side * .082, .77, .175, .037, .043, .025);
        part(root, box, skin, side * .215, .73, .016, .055, .093, .08);

        const arm = new Group();
        arm.position.set(side * .201, .49, 0);
        part(arm, box, top, 0, -.058, 0, .105, .15, .106);
        part(arm, box, skin, 0, -.158, 0, .086, .10, .092);
        root.add(arm);
        arms.push(arm);

        const leg = new Group();
        leg.position.set(side * .09, .263, 0);
        part(leg, box, bottom, 0, -.095, 0, .13, .205, .145);
        part(leg, box, dark, 0, -.21, .027, .141, .094, .206);
        root.add(leg);
        feet.push(leg);
    }
    if (character.accessory !== "A00") part(root, round, 0xe6bb63, 0, .485, .126, .087, .083, .087);
    return { root, arms, feet };
}

export function sampleHeading(actor) {
    if (actor.directionX !== 0 || actor.directionY !== 0) {
        actor.heading = Math.atan2(actor.directionX, actor.directionY);
    }
}

function poseResident(model, actor) {
    model.root.position.set(actor.x / TILE_SIZE, 0, actor.y / TILE_SIZE);
    model.root.rotation.y = actor.heading ?? Math.PI / 4;
    model.root.position.y = actor.activity === "rest" || actor.activity === "camp" ? -.073 : 0;
    const stride = actor.moving ? Math.sin(actor.walkTime * 8.1) * .55 : 0;
    const working = actor.activity === "gather" || actor.activity === "build";
    for (let i = 0; i < 2; i++) {
        const phase = i ? -1 : 1;
        model.feet[i].rotation.x = phase * stride;
        model.arms[i].rotation.x = working ? -.76 + Math.sin(actor.walkTime * 8 + i) * .45 : -phase * stride;
    }
    model.root.updateMatrixWorld(true);
}

const instancedMaterial = new MeshStandardMaterial({ color: 0xffffff, roughness: .95 });

export function createResidentBatch(group, actors) {
    const models = actors.map(actor => {
        const model = createResident(actor);
        const parts = [];
        model.root.traverse(object => { if (object.isMesh) parts.push(object); });
        return { actor, model, parts };
    });
    const batches = new Map([box, round].map(geometry => {
        const capacity = models.reduce((sum, { parts }) => sum + parts.filter(part => part.geometry === geometry).length, 0);
        if (!capacity) return [geometry, null];
        const mesh = new InstancedMesh(geometry, instancedMaterial, capacity);
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.count = 0;
        group.add(mesh);
        return [geometry, { mesh }];
    }));

    let previousHidden = Symbol();
    let previousAway;
    return function draw(hiddenActor, away) {
        const colorsChanged = previousHidden !== hiddenActor || previousAway !== away;
        for (const batch of batches.values()) {
            if (batch) batch.mesh.count = 0;
        }
        for (const { actor, model, parts } of models) {
            if (actor === hiddenActor || away?.has(actor.id)) continue;
            poseResident(model, actor);
            for (const part of parts) {
                const batch = batches.get(part.geometry);
                const { mesh } = batch;
                mesh.setMatrixAt(mesh.count, part.matrixWorld);
                if (colorsChanged) mesh.setColorAt(mesh.count, part.material.color);
                mesh.count++;
            }
        }
        for (const batch of batches.values()) {
            if (!batch) continue;
            batch.mesh.instanceMatrix.needsUpdate = true;
            if (colorsChanged && batch.mesh.instanceColor) batch.mesh.instanceColor.needsUpdate = true;
        }
        previousHidden = hiddenActor;
        previousAway = away;
    };
}
