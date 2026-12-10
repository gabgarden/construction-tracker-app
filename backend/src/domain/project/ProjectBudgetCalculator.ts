import { Money } from '../shared/Money.js';
import { Stage } from './Stage.js';

export interface BudgetGroupSummary {
  groupId: string;
  estimatedTotal: Money;
  actualTotal: Money;
  stageCount: number;
  completedCount: number;
}

export interface ProjectBudgetSnapshot {
  totalEstimated: Money;
  totalActualCompleted: Money;
  totalEffective: Money;
  stageCount: number;
  completedCount: number;
  byPhaseCategory: BudgetGroupSummary[];
  byRoom: BudgetGroupSummary[];
}

/**
 * Pure domain service computing aggregated project budgets dynamically on read
 * (Law 7: Dynamic Snapshot Computation over Contended Counters).
 */
export class ProjectBudgetCalculator {
  static calculate(stages: readonly Stage[]): ProjectBudgetSnapshot {
    let totalEstimated = Money.zero();
    let totalActualCompleted = Money.zero();
    let totalEffective = Money.zero();
    let completedCount = 0;

    const phaseMap = new Map<string, BudgetGroupSummary>();
    const roomMap = new Map<string, BudgetGroupSummary>();

    for (const stage of stages) {
      const est = stage.estimatedTotal();
      const eff = stage.effectiveCost();
      const isCompleted = stage.status === 'COMPLETED';
      const act = isCompleted && stage.actualCost ? stage.actualCost : Money.zero();

      totalEstimated = totalEstimated.add(est);
      totalActualCompleted = totalActualCompleted.add(act);
      totalEffective = totalEffective.add(eff);
      if (isCompleted) completedCount++;

      ProjectBudgetCalculator.accumulate(phaseMap, stage.phaseCategoryId, est, act, isCompleted);
      ProjectBudgetCalculator.accumulate(roomMap, stage.roomId, est, act, isCompleted);
    }

    return {
      totalEstimated,
      totalActualCompleted,
      totalEffective,
      stageCount: stages.length,
      completedCount,
      byPhaseCategory: Array.from(phaseMap.values()),
      byRoom: Array.from(roomMap.values()),
    };
  }

  private static accumulate(
    map: Map<string, BudgetGroupSummary>,
    groupId: string,
    estimated: Money,
    actual: Money,
    isCompleted: boolean
  ): void {
    const existing = map.get(groupId);
    if (existing) {
      existing.estimatedTotal = existing.estimatedTotal.add(estimated);
      existing.actualTotal = existing.actualTotal.add(actual);
      existing.stageCount += 1;
      if (isCompleted) existing.completedCount += 1;
    } else {
      map.set(groupId, {
        groupId,
        estimatedTotal: estimated,
        actualTotal: actual,
        stageCount: 1,
        completedCount: isCompleted ? 1 : 0,
      });
    }
  }
}
