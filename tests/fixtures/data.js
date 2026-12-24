/** Token flag data as Build 0.1.1 writes it, plus variants. */
export const m1Profile = (extra = {}) => ({
  id: "p1", inherit: "OVERRIDE", name: "Token appearance", artwork: null, frame: "frames/a.webp",
  overlay: null, layerOrder: 0, opacity: 1, animationProfileId: null, ...extra
});
export const m1Config = (extra = {}) => ({
  schemaVersion: 1, permission: "GM_ONLY", presetRef: "actor",
  appearanceProfiles: [m1Profile()], rules: [], quarantine: [], ...extra
});
export const TRANSFORM = {
  frame: { scale: 1.25, x: 0.1, y: -0.1, opacity: 0.8, futureKey: { nested: [1, 2] } },
  overlay: { scale: 1, x: 0, y: 0, opacity: 1 }
};
export const withTransform = () => m1Config({
  appearanceProfiles: [m1Profile({ transform: structuredClone(TRANSFORM), futureField: "keep" })]
});
