import type { WithSpringConfig } from 'react-native-reanimated';

export const C = {
  page: '#0A0A0C', card: '#1C1C1F', sheet: '#212125', raised: '#2C2C31', line: '#34343A', yellow: '#FFD426', white: '#FFFFFF', black: '#000000',
  soft: '#EBEBF0', mute: '#C6C6CE', dim: '#A8A8B0', track: '#3A3A40', fill: 'rgba(255,255,255,0.12)', wash: 'rgba(255,255,255,0.08)', below: '#FF8F73', thumb: '#5A5A62',
};

/* Apple's way to describe a spring: damping ratio (1 = no bounce) and response in seconds. */
export function spring(damping = 1, response = 0.35): WithSpringConfig {
  'worklet';
  const w = (2 * Math.PI) / response;
  return { mass: 1, stiffness: w * w, damping: 2 * damping * w };
}
