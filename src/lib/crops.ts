import maize from "@/assets/crop-maize.jpg";
import cassava from "@/assets/crop-cassava.svg";
import soybean from "@/assets/crop-soybean.svg";
import tomato from "@/assets/crop-tomato.jpg";
import watermelon from "@/assets/crop-watermelon.jpg";
import groundnut from "@/assets/crop-groundnut.svg";
import {
  MAIZE, CASSAVA, TOMATO, GROUNDNUT, WATERMELON,
  SOYBEAN_INOCULATED, SOYBEAN_NONINOCULATED,
  type CropConfig,
} from "@/lib/crop-model";

export interface Crop {
  slug: string;
  name: string;
  emoji: string;
  description: string;
  image: string;
  baseYield: number;
  unit: string;
  config: CropConfig;
  inoculationVariants?: { inoculated: CropConfig; nonInoculated: CropConfig };
}

export const CROPS: Crop[] = [
  { slug: "maize",      name: "Maize",       emoji: "🌽", description: "Staple cereal grain grown in warm, sunny climates.",           image: maize,       baseYield: MAIZE.maximumYield,             unit: "tonnes/hectare", config: MAIZE },
  { slug: "cassava",    name: "Cassava",     emoji: "🌿", description: "Hardy tuber crop rich in carbohydrates and resilience.",       image: cassava,     baseYield: CASSAVA.maximumYield,           unit: "tonnes/hectare", config: CASSAVA },
  { slug: "soybean",    name: "Soybean",     emoji: "🫘", description: "Protein-rich legume that enriches soil nitrogen.",             image: soybean,     baseYield: SOYBEAN_INOCULATED.maximumYield, unit: "tonnes/hectare", config: SOYBEAN_INOCULATED, inoculationVariants: { inoculated: SOYBEAN_INOCULATED, nonInoculated: SOYBEAN_NONINOCULATED } },
  { slug: "tomato",     name: "Tomato",      emoji: "🍅", description: "High-value fruiting vegetable for greenhouses and fields.",    image: tomato,      baseYield: TOMATO.maximumYield,            unit: "tonnes/hectare", config: TOMATO },
  { slug: "watermelon", name: "Watermelon",  emoji: "🍉", description: "Warm-season fruit crop needing sandy, well-drained soil.",    image: watermelon,  baseYield: WATERMELON.maximumYield,        unit: "tonnes/hectare", config: WATERMELON },
  { slug: "groundnut",  name: "Groundnut",   emoji: "🥜", description: "Nitrogen-fixing legume grown for oil and protein.",           image: groundnut,   baseYield: GROUNDNUT.maximumYield,         unit: "tonnes/hectare", config: GROUNDNUT },
];

export const getCrop = (slug: string) => CROPS.find((c) => c.slug === slug);
