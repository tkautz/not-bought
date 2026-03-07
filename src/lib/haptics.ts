export function vibrate(pattern: number | number[] = 10): void {
  try {
    if (navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Silently ignore — not all devices support vibration
  }
}

export function vibrateSuccess(): void {
  vibrate(10);
}

export function vibrateDelete(): void {
  vibrate([10, 50, 10]);
}

export function vibrateMilestone(): void {
  vibrate([20, 40, 20, 40, 30]);
}
