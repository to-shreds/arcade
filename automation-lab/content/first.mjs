import { sequenceChallenges } from './first-sequence.mjs';
import { timingChallenges } from './first-timing.mjs';
import { variableChallenges } from './first-variables.mjs';
import { conditionChallenges } from './first-conditions.mjs';
import { gateChallenges } from './first-gates.mjs';

export const firstChallenges = [
  ...sequenceChallenges, ...timingChallenges, ...variableChallenges, ...conditionChallenges, ...gateChallenges
];
