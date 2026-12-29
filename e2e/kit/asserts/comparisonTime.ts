import colors from "colors/safe";

const durations: number[] = [];

const measureComparison = <T>(compare: () => T): T => {
  const startedAt = performance.now();
  const result = compare();
  const duration = performance.now() - startedAt;

  durations.push(duration);
  console.debug(
    colors.magenta(`Screenshot comparison took ${duration.toFixed(2)}ms`),
  );

  return result;
};

const printComparisonTotal = () => {
  const total = durations.reduce((sum, duration) => sum + duration, 0);

  console.debug(
    colors.magenta(
      `Screenshot comparison total: ${total.toFixed(2)}ms for ${
        durations.length
      } comparisons`,
    ),
  );
};

export { measureComparison, printComparisonTotal };
