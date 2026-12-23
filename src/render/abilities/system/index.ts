import { OverdrivePayoff } from '../OverdrivePayoff';
import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';

class SystemPresentation implements AbilityPresentation {
  private readonly payoff: OverdrivePayoff;
  constructor(private readonly kit: ElementKit) {
    this.payoff = new OverdrivePayoff(kit);
  }

  event(e: AbilityEvent, x: number, y: number): void {
    if (e.slot === 'overdrive' && (e.phase === 'cast' || e.phase === 'burst')) {
      this.payoff.event(e, x, y);
    }
  }

  update(frame: AbilityFrame): void {
    this.payoff.update(frame.dt);
  }

  clear(): void {
    this.payoff.clear();
  }

  dispose(): void {
    this.payoff.dispose();
  }
}

export function createSystemPresentation(kit: ElementKit): AbilityPresentation {
  return new SystemPresentation(kit);
}
