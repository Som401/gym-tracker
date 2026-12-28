/* Phones have no global crypto, so the app hands over expo-crypto's version at start. */
let make = () => globalThis.crypto.randomUUID() as string;
export const newId = () => make();
export const setIdMaker = (fn: () => string) => { make = fn; };
