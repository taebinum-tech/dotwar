import { cameraBounds, CHUNK_SIZE, TILE_SIZE } from "./grid.mjs";

const ZOOM_MIN = 0.75;
const ZOOM_MAX = 3;

export function makeView(canvas, grid, atlas, atlasURL) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const images = new Map();
    const camera = { x: 256, y: 252, zoom: 1 };

    function clampCamera() {
        const bounds = cameraBounds(grid);
        const clampAxis = (value, min, max, size) => {
            const margin = Math.min(size / camera.zoom / 2, (max - min) / 2);
            return Math.max(min + margin, Math.min(max - margin, value));
        };
        camera.x = clampAxis(camera.x, bounds.left, bounds.right, canvas.width);
        camera.y = clampAxis(camera.y, bounds.top, bounds.bottom, canvas.height);
    }

    const ready = Promise.all([...atlas.grass, atlas.dirt, atlas.edges, ...Object.keys(atlas.sprites)].map(
        async id => {
            const img = new Image();
            img.src = new URL(`${id}.png`, atlasURL).href;
            await img.decode();
            const [width, height] = atlas.sprites[id]?.size || (id === atlas.edges ? [128, 128] : [32, 32]);
            if (img.naturalWidth !== width || img.naturalHeight !== height) {
                throw new Error(`월드 PNG 크기 오류: ${id}`);
            }
            images.set(id, img);
        }
    ));

    function onCanvas(clientX, clientY) {
        const bounds = canvas.getBoundingClientRect();
        return { x: (clientX - bounds.left) * canvas.width / bounds.width,
            y: (clientY - bounds.top) * canvas.height / bounds.height };
    }

    function toWorld(point) {
        return { x: camera.x + (point.x - canvas.width / 2) / camera.zoom,
            y: camera.y + (point.y - canvas.height / 2) / camera.zoom };
    }

    function center(x, y) {
        camera.x = x;
        camera.y = y;
        clampCamera();
    }

    function move(dx, dy) {
        center(camera.x - dx / camera.zoom, camera.y - dy / camera.zoom);
    }

    function zoomAt(point, factor) {
        const before = toWorld(point);
        camera.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, camera.zoom * factor));
        const after = toWorld(point);
        center(camera.x + before.x - after.x, camera.y + before.y - after.y);
    }

    function resize() {
        canvas.width = Math.max(1, Math.round(canvas.clientWidth));
        canvas.height = Math.max(1, Math.round(canvas.clientHeight));
        clampCamera();
    }

    function draw(actors = [], selectedId = null) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = "#223d35";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const scale = camera.zoom;
        const left = Math.round(canvas.width / 2 - camera.x * scale);
        const top = Math.round(canvas.height / 2 - camera.y * scale);
        ctx.setTransform(scale, 0, 0, scale, left, top);
        const minX = -left / scale;
        const minY = -top / scale;
        const maxX = (canvas.width - left) / scale;
        const maxY = (canvas.height - top) / scale;
        const drawables = [];
        const size = TILE_SIZE * CHUNK_SIZE;

        for (let cy = Math.floor((minY - 80) / size); cy <= Math.floor((maxY + 80) / size); cy++) {
            for (let cx = Math.floor((minX - 80) / size); cx <= Math.floor((maxX + 80) / size); cx++) {
                const chunk = grid.chunkAt(cx * CHUNK_SIZE, cy * CHUNK_SIZE);
                if (!chunk) continue;
                const startX = Math.max(cx * CHUNK_SIZE, Math.floor(minX / TILE_SIZE));
                const endX = Math.min((cx + 1) * CHUNK_SIZE - 1, Math.floor(maxX / TILE_SIZE));
                const startY = Math.max(cy * CHUNK_SIZE, Math.floor(minY / TILE_SIZE));
                const endY = Math.min((cy + 1) * CHUNK_SIZE - 1, Math.floor(maxY / TILE_SIZE));
                for (let y = startY; y <= endY; y++) {
                    for (let x = startX; x <= endX; x++) {
                        const tile = grid.ground(x, y);
                        ctx.drawImage(images.get(tile.id), tile.mask % 4 * TILE_SIZE,
                            Math.floor(tile.mask / 4) * TILE_SIZE, TILE_SIZE, TILE_SIZE,
                            x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
                    }
                }
                drawables.push(...chunk.objects);
            }
        }
        drawables.push(...actors.filter(actor => actor.x >= minX - 32 && actor.x <= maxX + 32 &&
            actor.y >= minY - 32 && actor.y <= maxY + 32));
        drawables.sort((a, b) => a.y - b.y || a.x - b.x);
        for (const thing of drawables) {
            const x = Math.round(thing.x);
            const y = Math.round(thing.y);
            if (thing.sprite) {
                const bob = thing.moving ? Math.floor(thing.walkTime * 7) % 2 : 0;
                if (selectedId === thing.id) {
                    ctx.strokeStyle = "#ffd587";
                    ctx.strokeRect(x - 7, y - 3, 14, 6);
                }
                ctx.drawImage(thing.sprite, x - 16, y - 26 - bob, 32, 32);
            } else if (atlas.sprites[thing.id]) {
                const [dx, dy] = atlas.sprites[thing.id].pivot;
                ctx.drawImage(images.get(thing.id), x - dx, y - dy);
            }
        }
    }
    return { ready, camera, onCanvas, toWorld, center, move, zoomAt, resize, draw };
}
