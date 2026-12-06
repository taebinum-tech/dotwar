export const CHUNK_SIZE = 16;
export const TILE_SIZE = 32;
export const DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const tileKey = (x, y) => `${x},${y}`;

export function variation(x, y) {
    let value = Math.imul(x ^ 0x58abbd, 0x45d9f3b) ^ Math.imul(y ^ 0x3a0951, 0x27d4eb2d);
    value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
    return (value ^ (value >>> 15)) >>> 0;
}

function makeChunk(cx, cy, atlas, template) {
    const offsetX = cx * CHUNK_SIZE;
    const offsetY = cy * CHUNK_SIZE;
    const roads = new Set();
    const blocked = new Set();
    const objects = [];
    const zones = Object.fromEntries(Object.entries(template.zones).map(([key, [x, y]]) =>
        [key, { x: offsetX + x, y: offsetY + y }]));

    for (const [left, top, right, bottom] of template.roads) {
        for (let y = top; y <= bottom; y++) {
            for (let x = left; x <= right; x++) roads.add(tileKey(offsetX + x, offsetY + y));
        }
    }
    function add(id, x, y, dx = 0, dy = 0) {
        const sprite = atlas.sprites[id];
        const worldX = offsetX + x;
        const worldY = offsetY + y;
        for (const [bx, by] of sprite.blocks || []) blocked.add(tileKey(worldX + bx, worldY + by));
        objects.push({ id, x: (worldX + 0.5) * TILE_SIZE + dx, y: (worldY + 0.5) * TILE_SIZE + dy });
    }
    const occupied = new Set();
    for (const [id, x, y] of template.objects) {
        add(id, x, y);
        for (const [dx, dy] of [[0, 0], ...DIRECTIONS]) occupied.add(tileKey(x + dx, y + dy));
    }
    for (let y = 0; y < CHUNK_SIZE; y++) {
        for (let x = 0; x < CHUNK_SIZE; x++) {
            const key = tileKey(offsetX + x, offsetY + y);
            const roll = variation(offsetX + x, offsetY + y);
            if (occupied.has(tileKey(x, y)) || roads.has(key) || blocked.has(key)) continue;
            if (roll % 100 < 24) {
                const id = roll % 3 === 0 ? "E05" : "E03";
                add(id, x, y, roll % 9 - 4, roll % 11 - 5);
            }
        }
    }
    return { cx, cy, roads, blocked, objects, zones };
}

export function createGrid(atlas, layout) {
    const chunks = new Map();

    function chunkAt(x, y) {
        return chunks.get(tileKey(Math.floor(x / CHUNK_SIZE), Math.floor(y / CHUNK_SIZE)));
    }
    function addChunk(cx, cy) {
        const key = tileKey(cx, cy);
        if (!chunks.has(key)) {
            const template = cx === 0 && cy === 0 ? layout.home : layout.frontier;
            chunks.set(key, makeChunk(cx, cy, atlas, template));
        }
        return chunks.get(key);
    }
    function walkable(x, y) {
        const chunk = chunkAt(x, y);
        return Boolean(chunk && !chunk.blocked.has(tileKey(x, y)));
    }
    function dirt(x, y) {
        return chunkAt(x, y)?.roads.has(tileKey(x, y));
    }
    function ground(x, y) {
        if (!dirt(x, y)) {
            const roll = variation(x, y) % 12;
            return { id: atlas.grass[roll < 5 ? 0 : roll < 10 ? 1 : 2], mask: 0 };
        }
        const mask = DIRECTIONS.reduce((value, [dx, dy], index) =>
            dirt(x + dx, y + dy) ? value : value | (1 << index), 0);
        return { id: mask ? atlas.edges : atlas.dirt, mask };
    }
    addChunk(0, 0);
    return { chunks, addChunk, chunkAt, walkable, ground };
}

export function findPath(grid, start, end, directions = DIRECTIONS) {
    if (!grid.walkable(start.x, start.y) || !grid.walkable(end.x, end.y)) return [];
    const target = tileKey(end.x, end.y);
    const first = { ...start, parent: null };
    const queue = [first];
    const seen = new Set([tileKey(start.x, start.y)]);
    for (let i = 0; i < queue.length; i++) {
        const here = queue[i];
        if (tileKey(here.x, here.y) === target) {
            const path = [];
            for (let node = here; node.parent; node = node.parent) path.push({ x: node.x, y: node.y });
            return path.reverse();
        }
        for (const [dx, dy] of directions) {
            const x = here.x + dx;
            const y = here.y + dy;
            const key = tileKey(x, y);
            if (seen.has(key) || !grid.walkable(x, y)) continue;
            seen.add(key);
            queue.push({ x, y, parent: here });
        }
    }
    return [];
}

export function cameraBounds(grid) {
    let left = 0;
    let top = 0;
    let right = 1;
    let bottom = 1;
    for (const {cx, cy} of grid.chunks.values()) {
        left = Math.min(left, cx);
        top = Math.min(top, cy);
        right = Math.max(right, cx + 1);
        bottom = Math.max(bottom, cy + 1);
    }
    const size = CHUNK_SIZE * TILE_SIZE;
    return { left: left * size, top: top * size, right: right * size, bottom: bottom * size };
}
