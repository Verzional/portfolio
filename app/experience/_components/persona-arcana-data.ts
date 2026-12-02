export interface ArcanaItem {
  arcana: string;
  name: string;
  french: string;
  image: string;
}

// Persona 5 Major Arcana Mapping
export const arcanaMap: Record<string, ArcanaItem> = {
  I: {
    arcana: "I",
    name: "The Magician",
    french: "LE BATELEUR",
    image: "/images/tarot/I-magician.webp",
  },
  II: {
    arcana: "II",
    name: "The Priestess",
    french: "LA PAPESSE",
    image: "/images/tarot/II-priestess.webp",
  },
  IV: {
    arcana: "IV",
    name: "The Emperor",
    french: "L'EMPEREUR",
    image: "/images/tarot/IV-emperor.webp",
  },
  V: {
    arcana: "V",
    name: "The Hierophant",
    french: "LE PAPE",
    image: "/images/tarot/V-hierophant.webp",
  },
};

// Fallback Default Arcana
export const fallbackArcana: ArcanaItem = {
  arcana: "0",
  name: "The Fool",
  french: "LE MAT",
  image: "/images/tarot/0-fool.webp",
};

export function getArcana(romanNumeral: string): ArcanaItem {
  return arcanaMap[romanNumeral] || {
    ...fallbackArcana,
    arcana: romanNumeral,
  };
}
