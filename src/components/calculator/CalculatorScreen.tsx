"use client";

import { useEffect } from "react";

import { ScientificCalculator } from "@/components/calculator/ScientificCalculator";

export function CalculatorScreen() {
  useEffect(() => {
    document.body.classList.add("calculator-screen-active");
    return () => document.body.classList.remove("calculator-screen-active");
  }, []);

  return (
    <div className="calculator-screen">
      <ScientificCalculator />
    </div>
  );
}