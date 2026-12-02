
// Dot War Simulation
// Character Rendering Engine v1.0

export const SPRITE_SIZE = 64;

const ASSET_PATH = new URL(
    "../assets/characters/primitive/",
    import.meta.url
);

const imageCache = new Map();

export const LAYER_ORDER = [
    "body",
    "bottom",
    "top",
    "beard",
    "hair",
    "accessory",
    "shield",
    "weapon"
];

export const DEFAULT_CHARACTER = {
    body: "C01",
    face: "F01",
    hair: "H01",
    beard: "B01",
    top: "T01",
    bottom: "P01",
    accessory: "A00",
    weapon: "W01",
    shield: "S01"
};

export function loadSprite(id) {
    if (!id) return Promise.resolve(null);

    if (imageCache.has(id)) {
        return imageCache.get(id);
    }

    const promise = new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => {
            if (
                image.naturalWidth !== SPRITE_SIZE ||
                image.naturalHeight !== SPRITE_SIZE
            ) {
                reject(
                    new Error(`Invalid sprite size: ${id}`)
                );
                return;
            }

            resolve(image);
        };

        image.onerror = () => {
            reject(
                new Error(`Sprite load failed: ${id}`)
            );
        };

        image.src = new URL(
            `${id}.png`,
            ASSET_PATH
        ).href;
    }).catch(error => {
        imageCache.delete(id);
        throw error;
    });

    imageCache.set(id, promise);

    return promise;
}

const renderVersions = new WeakMap();

export async function renderCharacter(
    canvas,
    character = {},
    options = {}
) {
    const data = {
        ...DEFAULT_CHARACTER,
        ...character
    };

    const hiddenLayers = new Set(
        options.hiddenLayers || []
    );

    const version =
        (renderVersions.get(canvas) || 0) + 1;

    renderVersions.set(canvas, version);

    const layers = LAYER_ORDER.filter(
        layer => !hiddenLayers.has(layer)
    );

    const images = await Promise.all(
        layers.map(layer => loadSprite(data[layer]))
    );

    if (renderVersions.get(canvas) !== version) {
        return;
    }

    canvas.width = SPRITE_SIZE;
    canvas.height = SPRITE_SIZE;

    const ctx = canvas.getContext("2d");

    ctx.imageSmoothingEnabled = false;

    ctx.clearRect(
        0, 0,
        SPRITE_SIZE,
        SPRITE_SIZE
    );

    for (const image of images) {
        if (image) {
            ctx.drawImage(image, 0, 0);
        }
    }

    canvas.style.imageRendering = "pixelated";

    return canvas;
}

export async function preloadSprites(ids) {
    return Promise.all(
        [...new Set(ids)].map(loadSprite)
    );
}

export function downloadCharacter(
    canvas,
    filename = "DWS_character.png"
) {
    const link = document.createElement("a");

    link.download = filename;
    link.href = canvas.toDataURL("image/png");
    link.click();
}
