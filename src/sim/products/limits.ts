export const MAX_CHIP_PRICE = 1_000_000;

export function validPrice(price: number): boolean {
  return Number.isFinite(price) && price >= 0.01 && price <= MAX_CHIP_PRICE;
}
