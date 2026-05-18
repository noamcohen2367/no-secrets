export function generateRequestNumber(): string {
  const year = new Date().getFullYear();
  const seq = Math.floor(Math.random() * 900 + 100).toString();
  return `BQ-${year}-${seq}`;
}
