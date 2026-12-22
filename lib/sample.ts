import { materials, type Product, type Room } from "./types";
const list: [string, number, string, number, number, string, string, number][] =
  [
    ["Travertino Sand", 2, "Beige", 800, 800, "Matt", "Stone", 0],
    ["Calacatta White", 3, "White", 600, 1200, "Polished", "Marble", 1],
    ["Urban Ash", 1, "Grey", 600, 600, "Matt", "Concrete", 2],
    ["Nero Marquina", 3, "Black", 800, 1600, "Polished", "Marble", 3],
    ["Nordic Oak", 6, "Oak", 200, 1200, "Satin", "Wood", 4],
    ["Terrazzo Ivory", 0, "Cream", 600, 600, "Matt", "Terrazzo", 5],
    ["Verde Alpi", 3, "Green", 1200, 1800, "Polished", "Marble", 6],
    ["Tuscan Clay", 0, "Red", 300, 300, "Matt", "Earth", 7],
    ["Walnut Smoke", 12, "Brown", 180, 1200, "Satin", "Wood", 8],
    ["Roman Vein", 5, "Beige", 600, 1200, "Honed", "Stone", 9],
    ["Basalt Grey", 4, "Grey", 300, 600, "Honed", "Stone", 10],
    ["Jade Mist", 2, "Green", 600, 1200, "Polished", "Marble", 11],
    ["Oiled Oak", 11, "Brown", 200, 1200, "Matt", "Wood", 12],
    ["Confetti", 8, "Cream", 520, 2400, "Matt", "Terrazzo", 13],
    ["Olive Grove", 10, "Green", 2800, 2800, "Matt", "Earth", 14],
    ["Apricot Wash", 10, "Pink", 2800, 2800, "Matt", "Earth", 15],
    ["Dove Weave", 13, "Grey", 500, 500, "Matt", "Textile", 16],
    ["Limestone Pearl", 5, "Cream", 600, 600, "Honed", "Stone", 17],
    ["Smoked Walnut", 7, "Brown", 600, 2400, "Satin", "Wood", 8],
    ["Honey Oak", 9, "Oak", 300, 2400, "Matt", "Wood", 4],
  ];
export const products: Product[] = list.map(
  ([name, n, color, width, height, finish, collection, index], i) => ({
    name,
    sku: "FM-" + (1001 + i),
    brand: i % 4 === 3 ? "Linea" : "Forma",
    category: materials[n],
    collection,
    material: materials[n],
    width,
    height,
    finish,
    color,
    thickness: n === 10 ? 0.2 : 9,
    thumbnail: "/tiles/" + index + "-small.webp",
    textures: ["/tiles/" + index + ".webp"],
    application: [6, 11, 12, 13].includes(n)
      ? ["Floor"]
      : [8, 9, 10].includes(n)
        ? ["Wall", "Ceiling"]
        : n === 7
          ? ["Cabinet", "Wardrobe", "Wall"]
          : ["Floor", "Wall", "Kitchen Backsplash", "Countertop"],
    description:
      name +
      " pairs a " +
      finish.toLowerCase() +
      " finish with the " +
      collection.toLowerCase() +
      " collection’s " +
      color.toLowerCase() +
      " tones.",
    published: true,
  }),
);
export const loft: Room = {
  id: "living-room",
  name: "Siena Loft",
  category: "Living Room",
  image: "/rooms/loft.webp",
  thumbnail: "/rooms/loft-small.webp",
  published: true,
  surfaces: [
    {
      id: "floor",
      name: "Floor",
      polygon: [
        [0, 0.505],
        [1, 0.505],
        [1, 1],
        [0, 1],
      ],
      quad: [
        [0.17, 0.508],
        [0.83, 0.508],
        [1.29, 1],
        [-0.29, 1],
      ],
      width: 4800,
      height: 3100,
      light: 0.69,
      angle: 0,
      pin: [0.5, 0.73],
      mask: "/rooms/floor.webp",
    },
    {
      id: "left",
      name: "Left Wall",
      polygon: [
        [0, 0],
        [0.173, 0],
        [0.173, 0.51],
        [0, 0.51],
      ],
      quad: [
        [0, -0.07],
        [0.173, 0],
        [0.173, 0.508],
        [0, 0.7],
      ],
      width: 1800,
      height: 2510,
      angle: 0,
      light: 0.77,
      pin: [0.111, 0.143],
      mask: "/rooms/left.webp",
    },
    {
      id: "back",
      name: "Back Wall",
      polygon: [
        [0.172, 0],
        [0.827, 0],
        [0.827, 0.51],
        [0.172, 0.51],
      ],
      quad: [
        [0.172, 0],
        [0.827, 0],
        [0.827, 0.51],
        [0.172, 0.51],
      ],
      width: 4800,
      height: 2510,
      angle: 0,
      light: 0.7,
      pin: [0.241, 0.29],
      mask: "/rooms/back.webp",
    },
  ],
};
