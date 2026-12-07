import {
    BoxGeometry, Color, ConeGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4,
    Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, ShaderMaterial
} from "three";
import { CHUNK_SIZE, TILE_SIZE, variation } from "../world/grid.mjs";
import { batch } from "./scene.mjs";

const canopy = new ConeGeometry(1, 1, 5);
const stump = new BoxGeometry();
const forestMaterial = new MeshStandardMaterial({ roughness: 1, flatShading: true });
const floorMaterial = new MeshStandardMaterial({ color: 0x79988b, roughness: 1 });
const forestColors = [0x476c61, 0x54786d, 0x648276, 0x728e7c];
const mistPlane = new PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE);
mistPlane.rotateX(-Math.PI / 2);
const mistVertex = `
    varying vec2 effectUV;
    varying vec2 ground;
    void main() {
        effectUV = uv;
        ground = (modelMatrix * vec4(position, 1.0)).xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

function createMistMaterial(strength = 1) {
    return new ShaderMaterial({
        transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false,
        uniforms: { seconds: { value: 0 }, strength: { value: strength }, mistColor: { value: new Color(0xd6e9e3) } },
        vertexShader: mistVertex,
        fragmentShader: `
            uniform float seconds;
            uniform float strength;
            uniform vec3 mistColor;
            varying vec2 effectUV;
            varying vec2 ground;
            void main() {
                vec2 p = ground * vec2(.24, .40) - seconds * vec2(.13, .065);
                float waves = sin(p.x + sin(p.y * .64)) * .24 + sin(p.y * 1.3 + p.x * .72) * .17
                    + sin(p.x * 1.8 - p.y * .59) * .12;
                vec2 border = min(effectUV, 1.0 - effectUV);
                float edge = smoothstep(.001, .14, min(border.x, border.y));
                float opacity = edge * mix(.14, .63, smoothstep(-.46, .46, waves));
                gl_FragColor = vec4(mistColor, opacity * strength);
                #include <colorspace_fragment>
            }
        `
    });
}

export function createGroundMist(group, patches) {
    const material = createMistMaterial(.62);
    for (const [x, y, z, width, depth] of patches) {
        const mist = new Mesh(mistPlane, material);
        mist.position.set(x, y, z);
        mist.scale.set(width / CHUNK_SIZE, 1, depth / CHUNK_SIZE);
        group.add(mist);
    }
    return seconds => { material.uniforms.seconds.value = seconds; };
}

export function createForestBackdrop(scene) {
    const forest = new Map();
    const mistMaterial = createMistMaterial();
    const limit = 22;

    function build(x, z) {
        const group = new Group();
        const floor = new Mesh(stump, floorMaterial);
        const half = CHUNK_SIZE / 2;
        floor.position.set(x * CHUNK_SIZE + half, -.23, z * CHUNK_SIZE + half);
        floor.scale.set(CHUNK_SIZE, .38, CHUNK_SIZE);
        group.add(floor);

        const trunks = [];
        const crowns = [];
        for (let row = 0; row < CHUNK_SIZE; row += 2) {
            for (let column = 0; column < CHUNK_SIZE; column += 2) {
                const baseX = x * CHUNK_SIZE + column;
                const baseZ = z * CHUNK_SIZE + row;
                const seed = variation(baseX, baseZ);
                if (seed % 100 < 17) continue;
                const treeX = baseX + .44 + (seed % 11) * .10;
                const treeZ = baseZ + .44 + ((seed >>> 8) % 11) * .10;
                const height = 1.82 + ((seed >>> 12) % 23) * .058;
                const color = forestColors[(seed >>> 5) % forestColors.length];
                trunks.push({ x: treeX, y: .35, z: treeZ, sx: .13, sy: 1, sz: .13, color: 0x62786d });
                for (const level of [0, 1]) {
                    const radius = height * (.42 - level * .10);
                    crowns.push({ x: treeX, y: height * (.55 + level * .28), z: treeZ,
                        sx: radius, sy: height * .79, sz: radius, angle: (seed % 12) * .25, color });
                }
            }
        }
        batch(group, stump, trunks, forestMaterial);
        batch(group, canopy, crowns, forestMaterial);
        const mist = new Mesh(mistPlane, mistMaterial);
        mist.position.set(floor.position.x, .94, floor.position.z);
        group.add(mist);
        scene.add(group);
        return group;
    }

    function draw(candidates, seconds) {
        mistMaterial.uniforms.seconds.value = seconds;
        if (!forest.size && !candidates.length) return;
        for (const group of forest.values()) group.visible = false;
        for (const { key, x, z } of candidates.slice(0, limit)) {
            const cell = forest.get(key) ?? build(x, z);
            cell.visible = true;
            forest.delete(key);
            forest.set(key, cell);
        }
        for (const [key, group] of forest) {
            if (forest.size <= limit + 8) break;
            if (group.visible) continue;
            group.traverse(node => { if (node.isInstancedMesh) node.dispose(); });
            scene.remove(group);
            forest.delete(key);
        }
    }

    return { draw };
}

const flameGeometry = new ConeGeometry(1, 1, 5);
const emberGeometry = new OctahedronGeometry(1);
const glowGeometry = new PlaneGeometry(2.5, 2.5);
glowGeometry.rotateX(-Math.PI / 2);

export function createCampfire(group, object) {
    if (!object) return () => {};
    const fire = new Group();
    fire.position.set(object.x / TILE_SIZE, 0, object.y / TILE_SIZE);
    group.add(fire);
    const shapes = [
        { color: 0xd84115, height: .63, width: .29, x: -.075, z: .015 },
        { color: 0xff7618, height: .79, width: .18, x: .055, z: -.035 },
        { color: 0xffcf59, height: .48, width: .125, x: -.02, z: .095 }
    ];
    const flames = shapes.map(({ color }) => {
        const material = new MeshBasicMaterial({ color, toneMapped: false });
        const flame = new Mesh(flameGeometry, material);
        fire.add(flame);
        return flame;
    });
    const glow = new Mesh(glowGeometry, new ShaderMaterial({
        transparent: true, depthWrite: false, toneMapped: false,
        uniforms: { power: { value: .42 } },
        vertexShader: mistVertex,
        fragmentShader: `
            uniform float power;
            varying vec2 effectUV;
            void main() {
                float fade = 1.0 - smoothstep(.02, .5, length(effectUV - .5));
                gl_FragColor = vec4(1.0, .34, .05, fade * fade * power);
                #include <colorspace_fragment>
            }
        `
    }));
    glow.position.y = .018;
    fire.add(glow);
    const emberCount = 7;
    const embers = new InstancedMesh(emberGeometry, new MeshBasicMaterial({ color: 0xffa24e, toneMapped: false }), emberCount);
    embers.frustumCulled = false;
    embers.instanceMatrix.setUsage(DynamicDrawUsage);
    fire.add(embers);
    const transform = new Matrix4();

    return function animate(seconds, still) {
        if (!group.visible) return;
        const t = still ? 0 : seconds;
        flames.forEach((flame, index) => {
            const phase = t * (9 + index) + index * 2.3;
            const shape = shapes[index];
            const height = shape.height + Math.sin(phase) * .07 + Math.sin(phase * 1.77) * .04;
            const width = shape.width + Math.cos(phase) * .024;
            flame.position.set(shape.x + Math.sin(phase * .8) * .044, .095 + height / 2, shape.z);
            flame.scale.set(width, height, width * .9);
            flame.rotation.set(Math.cos(phase * .73) * .16, index * 1.3, Math.sin(phase * .78) * .24);
        });
        glow.material.uniforms.power.value = .43 + Math.sin(t * 7) * .045;
        embers.count = still ? 0 : emberCount;
        for (let i = 0; i < embers.count; i++) {
            const age = (t * (.46 + i * .025) + i * .23) % 1;
            const size = .032 * (1 - age);
            const x = Math.sin(i * 2.4 + age * 2) * (.10 + age * .24);
            const z = Math.cos(i * 2.4 + age * 2) * (.10 + age * .22);
            transform.makeScale(size, size * 1.35, size).setPosition(x, .37 + age * 1.31, z);
            embers.setMatrixAt(i, transform);
        }
        embers.instanceMatrix.needsUpdate = true;
    };
}
