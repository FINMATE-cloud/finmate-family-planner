/* ==========================================================================
   FINMATE – Reusable Calculation Engine
   Single source of truth for all financial and progress calculations
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});

  function toNumber(value) {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : 0;
    }
    if (typeof value === 'string') {
      let str = value.trim();
      if (!str) return 0;
      // Handle Indonesian thousand-separated Rupiah strings like "Rp 25.000.000"
      if (/^(?:Rp\.?\s*)?-?\d{1,3}(\.\d{3})+(,\d+)?$/i.test(str)) {
        str = str.replace(/Rp\.?\s*/gi, '').replace(/\./g, '').replace(',', '.');
      }
      const cleaned = str.replace(/[^\d.-]/g, '');
      const parsed = Number(cleaned);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  }

  function parseIDR(value) {
    const num = toNumber(value);
    return Math.max(0, Math.round(num));
  }

  function formatIDR(amount) {
    const rounded = Math.round(toNumber(amount));
    const sign = rounded < 0 ? '-' : '';
    const abs = Math.abs(rounded);
    return sign + 'Rp ' + abs.toLocaleString('id-ID');
  }

  function calcRemaining(target, current) {
    const t = parseIDR(target);
    const c = parseIDR(current);
    return Math.max(0, Math.round(t - c));
  }

  function calcProgress(current, target) {
    const t = parseIDR(target);
    const c = parseIDR(current);
    if (t <= 0) return 0;
    const pct = (c / t) * 100;
    const clamped = Math.min(100, Math.max(0, pct));
    return Math.round(clamped * 10) / 10;
  }

  function calcRemainingMonths(deadlineDate, fromDate) {
    if (!deadlineDate) return 0;
    const end = new Date(deadlineDate);
    const start = fromDate ? new Date(fromDate) : new Date();
    if (Number.isNaN(end.getTime()) || Number.isNaN(start.getTime())) return 0;

    const yearDiff = end.getFullYear() - start.getFullYear();
    const monthDiff = end.getMonth() - start.getMonth();
    const dayAdjust = end.getDate() >= start.getDate() ? 0 : -1;
    const totalMonths = yearDiff * 12 + monthDiff + dayAdjust;
    return Math.max(0, totalMonths);
  }

  function calcMonthlySavings(target, current, remainingMonths) {
    const remaining = calcRemaining(target, current);
    if (remaining <= 0) return 0;
    const months = Math.max(0, Math.floor(toNumber(remainingMonths)));
    if (months <= 0) return remaining;
    return Math.round(remaining / months);
  }

  function calcGoalMetrics(item) {
    const target = parseIDR(item && item.targetAmount);
    const current = parseIDR(item && item.currentAmount);
    const remaining = calcRemaining(target, current);
    const months = item && item.deadline ? calcRemainingMonths(item.deadline) : 0;
    const monthlySavings = calcMonthlySavings(target, current, months);
    const progress = calcProgress(current, target);

    return {
      target,
      current,
      remaining,
      remainingMonths: months,
      monthlySavings,
      progress
    };
  }

  function calcInstallment(loanPrincipal, tenorYears, annualInterestRate) {
    const principal = parseIDR(loanPrincipal);
    const months = Math.max(0, Math.round(toNumber(tenorYears) * 12));
    if (principal <= 0 || months <= 0) return 0;

    const rate = Math.max(0, toNumber(annualInterestRate));
    if (rate <= 0) {
      return Math.round(principal / months);
    }

    const monthlyRate = rate / 100 / 12;
    const factor = Math.pow(1 + monthlyRate, months);
    return Math.round((principal * monthlyRate * factor) / (factor - 1));
  }

  function calcAssetMetrics(item) {
    const assetPrice = parseIDR(item && item.assetPrice);
    const dpAmount = parseIDR(item && item.dpAmount);
    const additionalCost = item && item.type === 'house' ? parseIDR(item.additionalCost) : parseIDR(item && item.additionalCost);
    const upfrontNeeded = dpAmount + additionalCost;
    const currentSavings = parseIDR(item && item.currentSavings);
    const loanPrincipal = Math.max(0, assetPrice - dpAmount);
    const remaining = calcRemaining(upfrontNeeded, currentSavings);
    const remainingMonths = item && item.targetDate ? calcRemainingMonths(item.targetDate) : 0;
    const monthlySavings = calcMonthlySavings(upfrontNeeded, currentSavings, remainingMonths);
    const progress = calcProgress(currentSavings, upfrontNeeded);
    const tenorYears = Math.max(0, toNumber(item && item.tenorYears));
    const manualInstallment = parseIDR(item && item.estimatedInstallment);
    const estimatedInstallment = manualInstallment > 0
      ? manualInstallment
      : calcInstallment(loanPrincipal, tenorYears, item && item.interestRate);

    return {
      assetPrice,
      dpAmount,
      additionalCost,
      upfrontNeeded,
      loanPrincipal,
      currentSavings,
      remaining,
      remainingMonths,
      monthlySavings,
      progress,
      tenorYears,
      estimatedInstallment
    };
  }

  function calcEducationMetrics(item) {
    const baseCost = parseIDR(item && item.estimatedCost);
    const currentSavings = parseIDR(item && item.currentSavings);
    const inflationRate = Math.max(0, toNumber(item && item.inflationRate));
    const targetDate = (item && item.targetDate) || (item && item.entryYear ? `${item.entryYear}-07-01` : '');
    const remainingMonths = targetDate ? calcRemainingMonths(targetDate) : 0;
    const yearsLeft = remainingMonths / 12;
    const adjustedCost = inflationRate > 0 && yearsLeft > 0
      ? Math.round(baseCost * Math.pow(1 + inflationRate / 100, yearsLeft))
      : baseCost;
    const remaining = calcRemaining(adjustedCost, currentSavings);
    const monthlySavings = calcMonthlySavings(adjustedCost, currentSavings, remainingMonths);
    const progress = calcProgress(currentSavings, adjustedCost);

    return {
      baseCost,
      inflationRate,
      adjustedCost,
      currentSavings,
      remaining,
      remainingMonths,
      monthlySavings,
      progress
    };
  }

  function summarizeWorkspace(data) {
    const goals = Array.isArray(data && data.goals) ? data.goals : [];
    const financialItems = Array.isArray(data && data.financial && data.financial.items)
      ? data.financial.items
      : [];
    const assets = Array.isArray(data && data.assets) ? data.assets : [];
    const educationFund = Array.isArray(data && data.educationFund) ? data.educationFund : [];
    const worshipTravel = Array.isArray(data && data.worshipTravel) ? data.worshipTravel : [];

    const totalGoals = goals.length;
    const completedGoals = goals.filter(function (g) {
      return g.status === 'completed' || calcProgress(g.currentAmount, g.targetAmount) >= 100;
    }).length;
    const inProgressGoals = Math.max(0, totalGoals - completedGoals);

    const existingGoalIds = new Set(goals.map(function (g) { return g.id; }));
    const usingGoalsBase = financialItems.length === 0;

    let financialTarget = 0;
    let totalSavings = 0;

    if (!usingGoalsBase) {
      financialItems.forEach(function (item) {
        financialTarget += parseIDR(item.targetAmount);
        totalSavings += parseIDR(item.currentAmount);
      });
    } else {
      goals.forEach(function (g) {
        financialTarget += parseIDR(g.targetAmount);
        totalSavings += parseIDR(g.currentAmount);
      });
    }

    // Include Phase 3 targets without double-counting items already linked to Family Goals
    assets.forEach(function (a) {
      if (usingGoalsBase && a.linkedGoalId && existingGoalIds.has(a.linkedGoalId)) return;
      const m = calcAssetMetrics(a);
      financialTarget += m.upfrontNeeded;
      totalSavings += m.currentSavings;
    });

    educationFund.forEach(function (edu) {
      if (usingGoalsBase && edu.linkedGoalId && existingGoalIds.has(edu.linkedGoalId)) return;
      const m = calcEducationMetrics(edu);
      financialTarget += m.adjustedCost;
      totalSavings += m.currentSavings;
    });

    worshipTravel.forEach(function (wt) {
      if (usingGoalsBase && wt.linkedGoalId && existingGoalIds.has(wt.linkedGoalId)) return;
      financialTarget += parseIDR(wt.estimatedCost);
      totalSavings += parseIDR(wt.currentSavings);
    });

    const savingsProgress = calcProgress(totalSavings, financialTarget);
    const savingsRemaining = calcRemaining(financialTarget, totalSavings);

    return {
      totalGoals,
      completedGoals,
      inProgressGoals,
      financialTarget,
      totalSavings,
      savingsProgress,
      savingsRemaining
    };
  }

  Finmate.Calc = {
    parseIDR,
    formatIDR,
    calcRemaining,
    calcProgress,
    calcRemainingMonths,
    calcMonthlySavings,
    calcGoalMetrics,
    calcInstallment,
    calcAssetMetrics,
    calcEducationMetrics,
    summarizeWorkspace
  };

  // Support Node.js test runner without bundler
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Finmate.Calc;
  }
})(typeof window !== 'undefined' ? window : globalThis);
