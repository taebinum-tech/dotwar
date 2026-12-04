import { createDefaultCharacter } from "../../engine/character-generator.js";
import { BASE_STATS } from "../../engine/soldier-manager.js";

export const testSoldiers = ["마루", "나래", "솔", "여울", "다온"].map((name, index) => {
    const { weapon, shield, ...appearance } = createDefaultCharacter();
    return {
        soldierId: `DWS-${String(index + 1).padStart(6, "0")}`,
        username: `demo_${index + 1}`,
        name,
        platform: "instagram",
        civilization: "primitive",
        status: "alive",
        rank: "commander",
        level: 1,
        stats: { ...BASE_STATS },
        appearance: {
            ...appearance,
            top: `T0${index + 1}`,
            bottom: `P0${index + 1}`,
            hair: ["H01", "H02", "H04"][index % 3]
        },
        equipment: { weapon, shield }
    };
});
