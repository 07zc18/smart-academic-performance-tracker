export function calculateGpa(subjects) {
  const graded = subjects.filter(s => s.grade_point !== null && s.grade_point !== undefined && Number(s.credit_hours) > 0);
  const credits = graded.reduce((sum, s) => sum + Number(s.credit_hours), 0);
  const points = graded.reduce((sum, s) => sum + Number(s.credit_hours) * Number(s.grade_point), 0);
  return { gpa: credits ? Number((points / credits).toFixed(2)) : null, credits, weightedPoints: Number(points.toFixed(2)) };
}
export function calculateTarget(currentPoints, completedCredits, targetCgpa, remainingCredits) {
  if (remainingCredits <= 0) throw new Error('Remaining credits must be greater than zero.');
  if (completedCredits < 0 || currentPoints < 0 || targetCgpa < 0 || remainingCredits < 0) throw new Error('Values cannot be negative.');
  const required = (targetCgpa * (completedCredits + remainingCredits) - currentPoints) / remainingCredits;
  return { requiredGpa: Number(required.toFixed(2)), achievable: required <= 4 && required >= 0, maximumPossibleCgpa: Number(((currentPoints + 4 * remainingCredits) / (completedCredits + remainingCredits)).toFixed(2)) };
}
