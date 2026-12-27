export const LANDING_STOCKS = [
  { id: "TSLAB", symbol: "mTSLAB", name: "Tesla", price: 381.84, qty: 2, spark: [62, 58, 64, 61, 70, 68, 74, 72, 79] },
  { id: "NVDAB", symbol: "mNVDAB", name: "NVIDIA", price: 150.65, qty: 4, spark: [40, 44, 42, 49, 47, 55, 52, 60, 58] },
  { id: "QQQB", symbol: "mQQQB", name: "Invesco QQQ", price: 636.47, qty: 1, spark: [50, 52, 51, 54, 53, 57, 56, 59, 61] },
  { id: "SPCXB", symbol: "mSPCXB", name: "SpaceX", price: 129.32, qty: 5, spark: [48, 46, 51, 49, 53, 50, 56, 54, 57] },
  { id: "GOOGLB", symbol: "mGOOGLB", name: "Alphabet", price: 275.45, qty: 2, spark: [55, 57, 54, 58, 60, 59, 63, 62, 66] },
] as const;

export type LandingStockId = (typeof LANDING_STOCKS)[number]["id"];

export const SESSION_LTV = {
  open: 0.5,
  extended: 0.46,
  closed: 0.4,
  weekend: 0.35,
} as const;

export const SESSION_NOTE = {
  open: "Regular US session. Borrow up to 50% of collateral.",
  extended: "Pre-market or after-hours. Borrow up to 46%.",
  closed: "Weekday overnight. Borrow up to 40%.",
  weekend: "Weekend window. Borrow up to 35%.",
} as const;

export const LIQUIDATION_LTV = 0.625;
